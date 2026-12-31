import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

// The server's SQLite file: DB_PATH, else data/games.sqlite under the repo root
// (the image sets /config/games.sqlite). ":memory:" for the tests. The schema is
// idempotent (CREATE IF NOT EXISTS), applied on every open; a column added later
// goes in as an ALTER guarded by a lookup, here, in order.
const here = path.dirname(fileURLToPath(import.meta.url));

export function openDatabase(file: string): Database.Database {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  upgradeDatabase(db);
  return db;
}

/** This version's schema on a database of any older one: what opening does, and
 *  what a backup goes through before it is restored (restore.ts). */
export function upgradeDatabase(db: Database.Database): void {
  db.exec(fs.readFileSync(path.join(here, "schema.sql"), "utf8"));
  // 0.5.0: Sea Battle became Star Battle; matches recorded under the old game
  // id replay through the same rules under the new one. Idempotent.
  db.prepare("UPDATE matches SET game = 'starbattle' WHERE game = 'seabattle'").run();
  // 0.27.0: chess on the clock. A table made before has neither column; the
  // CREATE above leaves an existing table as it was.
  const columns = new Set((db.prepare("PRAGMA table_info(matches)").all() as { name: string }[]).map((c) => c.name));
  if (!columns.has("move_times")) db.exec("ALTER TABLE matches ADD COLUMN move_times TEXT NOT NULL DEFAULT '[]'");
  if (!columns.has("turn_started_at")) db.exec("ALTER TABLE matches ADD COLUMN turn_started_at TEXT");
  // 0.28.0: chess against the computer at a strength of 0-100.
  const results = new Set((db.prepare("PRAGMA table_info(computer_results)").all() as { name: string }[]).map((c) => c.name));
  if (!results.has("strength")) db.exec("ALTER TABLE computer_results ADD COLUMN strength INTEGER");
  // 0.28.0: draw offers in online chess.
  if (!columns.has("draw_offer")) db.exec("ALTER TABLE matches ADD COLUMN draw_offer INTEGER");
  if (!columns.has("draw_offers")) db.exec("ALTER TABLE matches ADD COLUMN draw_offers TEXT NOT NULL DEFAULT '[null,null]'");
  // 0.29.0: takebacks in online chess.
  if (!columns.has("takeback_offer")) db.exec("ALTER TABLE matches ADD COLUMN takeback_offer INTEGER");
  if (!columns.has("takeback_offers")) db.exec("ALTER TABLE matches ADD COLUMN takeback_offers TEXT NOT NULL DEFAULT '[null,null]'");
  if (!columns.has("takebacks")) db.exec("ALTER TABLE matches ADD COLUMN takebacks TEXT NOT NULL DEFAULT '[]'");
  // 0.31.0: games of every board game kept from one device, with their options and deal.
  const records = new Set((db.prepare("PRAGMA table_info(game_records)").all() as { name: string }[]).map((c) => c.name));
  if (!records.has("options")) db.exec("ALTER TABLE game_records ADD COLUMN options TEXT");
  if (!records.has("seed")) db.exec("ALTER TABLE game_records ADD COLUMN seed INTEGER");
  // Several airlines a member: each has its own lists, and one is being played.
  const airlines = new Set((db.prepare("PRAGMA table_info(aviation_airlines)").all() as { name: string }[]).map((c) => c.name));
  if (!airlines.has("playing")) db.exec("ALTER TABLE aviation_airlines ADD COLUMN playing INTEGER NOT NULL DEFAULT 1");
  if (!airlines.has("lists")) {
    db.exec("ALTER TABLE aviation_airlines ADD COLUMN lists TEXT");
    db.exec(`UPDATE aviation_airlines SET lists = (SELECT json_object('aircraft', l.aircraft, 'airlines', l.airlines, 'old', l.old) FROM aviation_lists l WHERE l.owner_id = aviation_airlines.owner_id)
      WHERE ended_at IS NULL`);
  }
  // Engines have names of the player's own: a third kind of list. A CHECK can't be changed in place.
  const lists = new Set((db.prepare("PRAGMA table_info(aviation_lists)").all() as { name: string }[]).map((c) => c.name));
  if (!lists.has("engines")) db.exec("ALTER TABLE aviation_lists ADD COLUMN engines TEXT");
  const library = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'aviation_library'").get() as { sql: string };
  if (!library.sql.includes("'engines'")) db.transaction(() => {
    db.exec("ALTER TABLE aviation_library RENAME TO aviation_library_before");
    db.exec(library.sql.replace("'airlines')", "'airlines', 'engines')"));
    db.exec("INSERT INTO aviation_library SELECT * FROM aviation_library_before");
    db.exec("DROP TABLE aviation_library_before");
  })();
  db.exec("DROP INDEX IF EXISTS aviation_airlines_one");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS aviation_airlines_playing ON aviation_airlines (owner_id) WHERE ended_at IS NULL AND playing = 1");
}

export type Db = Database.Database;
