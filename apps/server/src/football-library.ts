// The library (docs/football-plan.md › The library): rosters any member adds,
// with their pictures, for the whole family to start careers from. Who added
// an item, or an admin, changes or deletes it; everyone sees and uses it. A
// career copies the roster when it starts, so editing an item never changes a
// running career; pictures are the exception, reaching every career made from
// the item (football_library_worlds).
import { nanoid } from "nanoid";
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";
import { createWorld } from "./football.js";
import { GROUND_PICTURE_MAX, PICTURE_MAX, rosterPictures, storePictures, sweepPictures } from "./football-pictures.js";

/** Items one member may keep in the library. */
export const LIBRARY_ITEMS_MAX = 20;

interface ItemRow {
  id: string;
  owner_id: string;
  name: string;
  roster: string;
  clubs: number;
  players: number;
  updated_at: string;
}

/** Who is asking, as the library needs it. */
export interface Asker {
  id: string;
  admin: boolean;
}

function check(roster: unknown): Football.Roster {
  const problems = Football.checkRoster(roster);
  if (problems.length) throw new MatchError(400, `The roster can't be used: ${problems.slice(0, 5).map((p) => `${p.path} (${p.problem})`).join(", ")}`);
  return roster as Football.Roster;
}

function summary(roster: Football.Roster) {
  return {
    name: (roster.name ?? "").trim().slice(0, 80) || "Roster",
    clubs: roster.clubs.length,
    players: roster.clubs.reduce((sum, club) => sum + (club.players?.length ?? 0), 0)
  };
}

function itemRow(db: Db, id: string): ItemRow {
  const row = db.prepare("SELECT * FROM football_library WHERE id = ?").get(id) as ItemRow | undefined;
  if (!row) throw new MatchError(404, "No such library item");
  return row;
}

function editable(db: Db, asker: Asker, id: string): ItemRow {
  const row = itemRow(db, id);
  if (row.owner_id !== asker.id && !asker.admin) throw new MatchError(403, "Only who added it, or an admin, can change it");
  return row;
}

const nameOf = (db: Db, id: string) => (db.prepare("SELECT name FROM members WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? id;

/** Every item, newest change first, with what the asker may do with it. */
export function listLibrary(db: Db, asker: Asker) {
  const rows = db.prepare("SELECT * FROM football_library ORDER BY updated_at DESC, name").all() as ItemRow[];
  const kept = db.prepare("SELECT name FROM football_library_pictures WHERE item_id = ?");
  const careers = db.prepare("SELECT COUNT(*) AS n FROM football_library_worlds WHERE item_id = ?");
  return {
    items: rows.map((row) => {
      const wanted = rosterPictures(JSON.parse(row.roster) as Football.Roster);
      const have = (kept.all(row.id) as { name: string }[]).filter((r) => wanted.has(r.name)).length;
      return {
        id: row.id,
        name: row.name,
        owner: { id: row.owner_id, name: nameOf(db, row.owner_id) },
        clubs: row.clubs,
        players: row.players,
        pictures: { named: wanted.size, kept: have },
        careers: (careers.get(row.id) as { n: number }).n,
        updatedAt: row.updated_at,
        canEdit: row.owner_id === asker.id || asker.admin
      };
    }),
    max: LIBRARY_ITEMS_MAX
  };
}

export function addItem(db: Db, asker: Asker, value: unknown) {
  const roster = check(value);
  const count = (db.prepare("SELECT COUNT(*) AS n FROM football_library WHERE owner_id = ?").get(asker.id) as { n: number }).n;
  if (count >= LIBRARY_ITEMS_MAX) throw new MatchError(409, `You can keep ${LIBRARY_ITEMS_MAX} rosters in the library`);
  const id = nanoid(12);
  const { name, clubs, players } = summary(roster);
  db.prepare("INSERT INTO football_library (id, owner_id, name, roster, clubs, players) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, asker.id, name, JSON.stringify(roster), clubs, players);
  return { id };
}

/** A new roster file over the item. Careers already started keep theirs. */
export function replaceItem(db: Db, asker: Asker, id: string, value: unknown) {
  editable(db, asker, id);
  const roster = check(value);
  const { name, clubs, players } = summary(roster);
  db.prepare("UPDATE football_library SET name = ?, roster = ?, clubs = ?, players = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name, JSON.stringify(roster), clubs, players, id);
  return { ok: true };
}

/** Gone from the library; careers started from it keep their pictures. */
export function deleteItem(db: Db, asker: Asker, id: string) {
  editable(db, asker, id);
  db.prepare("DELETE FROM football_library WHERE id = ?").run(id);
  sweepPictures(db);
  return { ok: true };
}

/** Pictures for the item, which reach every career made from it. */
export function uploadItemPictures(db: Db, asker: Asker, id: string, pictures: { name: string; data: string }[]) {
  const row = editable(db, asker, id);
  const keep = db.prepare(`
    INSERT INTO football_library_pictures (item_id, name, hash) VALUES (?, ?, ?)
    ON CONFLICT (item_id, name) DO UPDATE SET hash = excluded.hash
  `);
  const worlds = (db.prepare("SELECT world_id FROM football_library_worlds WHERE item_id = ?").all(id) as { world_id: string }[]).map((r) => r.world_id);
  const toWorld = db.prepare(`
    INSERT INTO football_world_pictures (world_id, name, hash) VALUES (?, ?, ?)
    ON CONFLICT (world_id, name) DO UPDATE SET hash = excluded.hash
  `);
  const result = storePictures(db, rosterPictures(JSON.parse(row.roster) as Football.Roster), pictures, (name, hash) => {
    keep.run(id, name, hash);
    for (const world of worlds) toWorld.run(world, name, hash);
  });
  sweepPictures(db);
  db.prepare("UPDATE football_library SET updated_at = datetime('now') WHERE id = ?").run(id);
  return result;
}

/** The picture names the item's roster gives, each with its largest size,
 *  so the browser sends only those. */
export function itemPictureNames(db: Db, id: string) {
  const wanted = rosterPictures(JSON.parse(itemRow(db, id).roster) as Football.Roster);
  return { names: Object.fromEntries([...wanted].map(([name, kind]) => [name, kind === "ground" ? GROUND_PICTURE_MAX : PICTURE_MAX])) };
}

/** A new career from the item: its roster copied, its pictures linked. */
export function worldFromItem(db: Db, member: string, id: string) {
  const row = itemRow(db, id);
  const made = createWorld(db, member, undefined, JSON.parse(row.roster));
  db.transaction(() => {
    db.prepare("INSERT INTO football_library_worlds (world_id, item_id) VALUES (?, ?)").run(made.id, id);
    db.prepare("INSERT INTO football_world_pictures (world_id, name, hash) SELECT ?, name, hash FROM football_library_pictures WHERE item_id = ?").run(made.id, id);
  })();
  return made;
}
