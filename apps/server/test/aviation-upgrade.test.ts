import Database from "better-sqlite3";
import { expect, it } from "vitest";
import { overview, openAirline } from "../src/aviation.js";
import { upgradeDatabase } from "../src/db.js";
import { begin } from "@isputnik/games-engine/aviation/airline/game";
import { STANDARD } from "@isputnik/games-engine/aviation/airline/market";
import { writeAircraft } from "@isputnik/games-engine/aviation/airline/lists";

it("keeps the airline and its lists from when a member had only one", () => {
  const db = new Database(":memory:");
  // As it was: no `playing`, no `lists`, and one airline a member.
  db.exec(`CREATE TABLE aviation_airlines (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, choice TEXT NOT NULL, paint TEXT NOT NULL, state TEXT, revision INTEGER NOT NULL DEFAULT 0,
    month INTEGER NOT NULL DEFAULT 0, worth REAL NOT NULL DEFAULT 0, fleet INTEGER NOT NULL DEFAULT 0, places INTEGER NOT NULL DEFAULT 0, own_lists INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '', ended_at TEXT);
    CREATE UNIQUE INDEX aviation_airlines_one ON aviation_airlines (owner_id) WHERE ended_at IS NULL;
    CREATE TABLE aviation_lists (owner_id TEXT PRIMARY KEY, aircraft TEXT, airlines TEXT, old TEXT);
    CREATE TABLE aviation_library (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('aircraft', 'airlines')), name TEXT NOT NULL, list TEXT NOT NULL,
      count INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT '', UNIQUE (owner_id, kind, name));
    INSERT INTO aviation_library VALUES ('l', 'mum', 'airlines', 'Ours', 'name', 1, 'then');`);
  const choice = { country: "pl", city: "waw", backer: "fund", extras: [] } as const;
  const { state } = begin({ ...choice, extras: [] }, 7)!;
  const put = db.prepare("INSERT INTO aviation_airlines (id, owner_id, name, choice, paint, state, revision) VALUES (?, ?, 'Blue Heron', ?, '{}', ?, 4)");
  put.run("a", "mum", JSON.stringify(choice), JSON.stringify(state));
  put.run("b", "dad", JSON.stringify(choice), JSON.stringify(state));
  const old = writeAircraft([{ ...STANDARD[0]!, id: "mine", name: "Mine", maker: "Me" }]);
  db.prepare("INSERT INTO aviation_lists VALUES ('mum', NULL, NULL, ?)").run(old);
  upgradeDatabase(db);
  upgradeDatabase(db);
  const mum = overview(db, "mum");
  expect([mum.airline?.id, mum.airline?.revision, mum.airline?.state.cash, mum.lists.old]).toEqual(["a", 4, state.cash, old]);
  expect(overview(db, "dad")).toMatchObject({ airline: { id: "b" }, lists: { aircraft: null, airlines: null, old: null } });
  expect(openAirline(db, "mum", null)).toMatchObject({ airline: null, airlines: [{ id: "a", playing: false }] });
  // The library takes names of engines too, and keeps what it had.
  db.prepare("INSERT INTO aviation_library (id, owner_id, kind, name, list, count) VALUES ('e', 'mum', 'engines', 'Ours', 'id', 1)").run();
  expect(db.prepare("SELECT id, kind, updated_at FROM aviation_library ORDER BY id DESC").all()).toMatchObject([{ id: "l", kind: "airlines", updated_at: "then" }, { id: "e", kind: "engines" }]);
  expect(() => db.prepare("INSERT INTO aviation_library (id, owner_id, kind, name, list, count) VALUES ('e2', 'mum', 'engines', 'Ours', 'id', 1)").run()).toThrow();
  db.close();
});
