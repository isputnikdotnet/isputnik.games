// Aviation Dynasty on the server (docs/aviation-plan.md › On the server). The
// server keeps every airline and plays the member's decisions on it with the same
// engine the screen uses; it never stores a figure the browser sent. Scores and
// the family's comparison are worked out here too.
import { randomInt } from "node:crypto";
import { nanoid } from "nanoid";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { decide, type Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import type { Choice } from "@isputnik/games-engine/aviation/airline/founding";
import { begin, sizeOf, soundState, worth, type State } from "@isputnik/games-engine/aviation/airline/game";
import { readAircraft, readAirlines, readEngines, writeAircraft, writeAirlines, writeEngines } from "@isputnik/games-engine/aviation/airline/lists";
import { NO_LISTS, keepLists, putInUse, type KeptLists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { TODAY } from "@isputnik/games-engine/aviation/airline/years";
import { BRIEFS, BRIEF_RULES, markOf } from "@isputnik/games-engine/aviation/design/briefs";
import { soundDesign } from "@isputnik/games-engine/aviation/design/sound";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";

/** Lists one member may keep in the family's library. */
export const LIBRARY_MAX = 20;
/** Airlines a member may keep at once. */
export const AIRLINES_MAX = 6;
/** Designs a member may keep. */
export const DESIGNS_MAX = 100;

interface AirlineRow {
  id: string;
  owner_id: string;
  name: string;
  choice: string;
  paint: string;
  state: string | null;
  revision: number;
  month: number;
  worth: number;
  fleet: number;
  places: number;
  own_lists: number;
  updated_at: string;
  ended_at: string | null;
  playing: number;
  lists: string | null;
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

/** What a member's next airline starts with: the lists they chose last. */
const nextLists = (db: Db, member: string): KeptLists => {
  const kept = db.prepare("SELECT aircraft, airlines, engines FROM aviation_lists WHERE owner_id = ?").get(member) as Omit<KeptLists, "old"> | undefined;
  return kept ? { ...kept, old: null } : NO_LISTS;
};
/** The lists an airline is played with. */
const listsOf = (row: AirlineRow): KeptLists => (row.lists === null ? NO_LISTS : (JSON.parse(row.lists) as KeptLists));
const listsNow = (db: Db, member: string): KeptLists => { const row = rowOf(db, member); return row ? listsOf(row) : nextLists(db, member); };

/** The airline the member has open. */
const rowOf = (db: Db, member: string): AirlineRow | undefined =>
  db.prepare("SELECT * FROM aviation_airlines WHERE owner_id = ? AND ended_at IS NULL AND playing = 1").get(member) as AirlineRow | undefined;
/** One of the member's airlines, open or put aside. */
function oneOf(db: Db, member: string, id: string): AirlineRow {
  const row = db.prepare("SELECT * FROM aviation_airlines WHERE id = ? AND owner_id = ? AND ended_at IS NULL").get(id, member) as AirlineRow | undefined;
  if (!row) throw new MatchError(404, "No such airline");
  return row;
}
const putAside = (db: Db, member: string): void => { db.prepare("UPDATE aviation_airlines SET playing = 0 WHERE owner_id = ? AND ended_at IS NULL").run(member); };

/** An airline ready to be played on: its owner's lists come first, since what is
 *  on sale is one list for the whole engine. Nothing here waits, so no other
 *  request can come between. */
function read(row: AirlineRow, lists: KeptLists) {
  putInUse(lists);
  const first = begin(JSON.parse(row.choice) as Choice);
  const state = first && soundState(first.home, JSON.parse(row.state ?? "null"));
  return first && state ? { ...first, state } : null;
}
function open(row: AirlineRow, lists: KeptLists) {
  const opened = read(row, lists);
  if (!opened) throw new MatchError(409, "This airline can no longer be read");
  return opened;
}

function view(row: AirlineRow, state: State): Airline & { id: string; revision: number } {
  return { id: row.id, revision: row.revision, name: row.name, choice: JSON.parse(row.choice) as Choice, paint: JSON.parse(row.paint) as Airline["paint"], state };
}

function save(db: Db, row: AirlineRow, country: string, state: State, ownLists: boolean): void {
  db.prepare(`
    UPDATE aviation_airlines SET state = ?, revision = ?, month = ?, worth = ?, fleet = ?, places = ?, own_lists = MAX(own_lists, ?), updated_at = ${NOW}
    WHERE id = ?
  `).run(JSON.stringify(state), row.revision, state.month, worth(state, country), sizeOf(state), state.routes.length, ownLists ? 1 : 0, row.id);
}

const own = (lists: KeptLists): boolean => lists.aircraft !== null || lists.airlines !== null;

/** The member's airlines that are still flying, the last played first. */
function airlinesOf(db: Db, member: string) {
  return (db.prepare("SELECT * FROM aviation_airlines WHERE owner_id = ? AND ended_at IS NULL ORDER BY playing DESC, updated_at DESC, id").all(member) as AirlineRow[]).map((row) => {
    const { country, city, year = TODAY } = JSON.parse(row.choice) as Choice;
    const { tail, accent } = JSON.parse(row.paint) as Airline["paint"];
    return { id: row.id, name: row.name, country, city, tail, accent, began: year, month: row.month, worth: row.worth, fleet: row.fleet, places: row.places, playing: row.playing === 1, ownLists: own(listsOf(row)) };
  });
}

/** All a member's own: their airlines and the open one, the lists, the drawings and the briefs. */
export function overview(db: Db, member: string) {
  const row = rowOf(db, member);
  const lists = row ? listsOf(row) : nextLists(db, member);
  const opened = row && read(row, lists);
  return {
    airline: row && opened ? view(row, opened.state) : null,
    airlines: airlinesOf(db, member),
    lists,
    designs: (db.prepare("SELECT id, design, updated_at FROM aviation_designs WHERE owner_id = ? ORDER BY updated_at DESC, id").all(member) as { id: string; design: string; updated_at: string }[])
      .map(({ id, design, updated_at }) => ({ id, savedAt: updated_at, design: JSON.parse(design) as Design })),
    answers: Object.fromEntries((db.prepare("SELECT brief, design FROM aviation_briefs WHERE owner_id = ?").all(member) as { brief: string; design: string }[])
      .map(({ brief, design }) => [brief, JSON.parse(design) as Design]))
  };
}

export interface Founded { choice: Choice; name: string; paint: Airline["paint"] }

export function found(db: Db, member: string, { choice, name, paint }: Founded) {
  if (airlinesOf(db, member).length >= AIRLINES_MAX) throw new MatchError(409, "Too many airlines: delete one first");
  return db.transaction(() => fresh(db, member, { choice, name, paint }, nextLists(db, member)))();
}

/** A new airline, opened at once; the one that was open is put aside. */
function fresh(db: Db, member: string, { choice, name, paint }: Founded, lists: KeptLists) {
  putInUse(lists);
  const first = begin(choice, randomInt(2 ** 32 - 1));
  if (!first) throw new MatchError(400, "No such airline can be started");
  putAside(db, member);
  const id = nanoid(12);
  db.prepare("INSERT INTO aviation_airlines (id, owner_id, name, choice, paint, lists) VALUES (?, ?, ?, ?, ?, ?)").run(id, member, name, JSON.stringify(choice), JSON.stringify(paint), JSON.stringify(lists));
  const row = rowOf(db, member)!;
  save(db, row, first.home.country, first.state, own(lists));
  return view(row, first.state);
}

/** Opens another of the member's airlines; none, to start a new one. */
export function openAirline(db: Db, member: string, id: string | null) {
  const row = id === null ? null : oneOf(db, member, id);
  db.transaction(() => {
    putAside(db, member);
    if (row) db.prepare("UPDATE aviation_airlines SET playing = 1 WHERE id = ?").run(row.id);
  })();
  return overview(db, member);
}

/** Another name or other colours: nothing in the game changes. */
export function repaint(db: Db, member: string, id: string, { name, paint }: Pick<Founded, "name" | "paint">) {
  const row = oneOf(db, member, id);
  db.prepare("UPDATE aviation_airlines SET name = ?, paint = ? WHERE id = ?").run(name, JSON.stringify(paint), row.id);
  return { name, paint };
}

/** The same airline from its first day: same city, money, name, colours and lists. */
export function restart(db: Db, member: string, id: string) {
  const row = oneOf(db, member, id);
  const again = { choice: JSON.parse(row.choice) as Choice, name: row.name, paint: JSON.parse(row.paint) as Airline["paint"] };
  db.transaction(() => {
    end(db, member, id);
    fresh(db, member, again, { ...listsOf(row), old: null });
  })();
  return overview(db, member);
}

/** Plays decisions in order: all of them, or none when one is refused. */
export function play(db: Db, member: string, id: string, revision: number, decisions: Decision[]) {
  const row = oneOf(db, member, id);
  if (row.revision !== revision) throw new MatchError(409, "The airline has moved on in another window");
  const lists = listsOf(row);
  const { founding, home, state: before } = open(row, lists);
  let state = before;
  const years: [number, number][] = [];
  for (const decision of decisions) {
    const { state: next, refused } = decide(founding, home, state, decision, (now) => {
      if (now.month % 12 === 0) years.push([now.month / 12, worth(now, home.country)]);
    });
    if (!next) throw new MatchError(409, `Refused: ${refused}`);
    state = next;
  }
  const next = { ...row, revision: row.revision + 1 };
  db.transaction(() => {
    save(db, next, home.country, state, own(lists));
    const keep = db.prepare("INSERT OR REPLACE INTO aviation_years (airline_id, year, worth) VALUES (?, ?, ?)");
    for (const [year, value] of years) keep.run(id, year, value);
  })();
  // Enough for the screen to see that it stands where the server does.
  return { revision: next.revision, month: state.month, cash: state.cash };
}

/** Closes the airline for good. One that never finished a year leaves no trace. */
export function end(db: Db, member: string, id: string): { ok: true } {
  const row = oneOf(db, member, id);
  if (row.month < 12) db.prepare("DELETE FROM aviation_airlines WHERE id = ?").run(id);
  else db.prepare(`UPDATE aviation_airlines SET state = NULL, lists = NULL, playing = 0, ended_at = ${NOW} WHERE id = ?`).run(id);
  return { ok: true };
}

/** Takes on new lists, null for the game's own: for the open airline, and for the next ones. The table is read here again: a
 *  list with anything wrong in it is refused whole. */
export function setLists(db: Db, member: string, given: { aircraft: string | null; airlines: string | null; engines?: string | null }) {
  const row = rowOf(db, member);
  const before = listsNow(db, member);
  const opened = row ? open(row, before) : (putInUse(before), null);
  const aircraft = given.aircraft === null ? null : readAircraft(given.aircraft).items;
  const airlines = given.airlines === null ? null : readAirlines(given.airlines).items;
  // A page from before engines had names says nothing of them.
  const written = given.engines === undefined ? before.engines ?? null : given.engines;
  const engines = written === null ? null : readEngines(written).items;
  if (aircraft === undefined || airlines === undefined || engines === undefined) throw new MatchError(400, "This list can't be used");
  const kept = keepLists({ aircraft, airlines, engines }, opened?.state ?? null);
  db.transaction(() => {
    db.prepare("INSERT OR REPLACE INTO aviation_lists (owner_id, aircraft, airlines, engines, old) VALUES (?, ?, ?, ?, NULL)").run(member, kept.aircraft, kept.airlines, kept.engines);
    if (!row || !opened) return;
    db.prepare("UPDATE aviation_airlines SET lists = ? WHERE id = ?").run(JSON.stringify(kept), row.id);
    putInUse(kept);
    // Rivals who are not on the list any more leave their routes.
    const state = soundState(opened.home, opened.state) ?? opened.state;
    save(db, { ...row, revision: row.revision + 1 }, opened.home.country, state, own(kept));
  })();
  return overview(db, member);
}

export type ListKind = "aircraft" | "airlines" | "engines";
/** Who is asking, as the library needs it. */
export interface Asker { id: string; admin: boolean }
interface ListRow { id: string; owner_id: string; kind: ListKind; name: string; list: string; count: number }

/** Every list in the family's library, without the tables themselves. */
export function library(db: Db, asker: Asker) {
  const kept = listsNow(db, asker.id);
  const rows = db.prepare(`
    SELECT l.*, m.name AS owner_name FROM aviation_library l LEFT JOIN members m ON m.id = l.owner_id
    ORDER BY l.name COLLATE NOCASE, l.id
  `).all() as (ListRow & { owner_name: string | null })[];
  return rows.map(({ id, owner_id, owner_name, kind, name, list, count }) => ({
    id, kind, name, count, owner: { id: owner_id, name: owner_name ?? owner_id },
    using: kept[kind] === list, mayDelete: owner_id === asker.id || asker.admin
  }));
}

/** Adds a list for everyone; the member's own of the same name is replaced. Read
 *  here again: one with anything wrong in it is refused whole. */
export function addList(db: Db, member: string, { kind, name, list }: { kind: ListKind; name: string; list: string }): { id: string } {
  const aircraft = kind === "aircraft" ? readAircraft(list).items : undefined;
  const airlines = kind === "airlines" ? readAirlines(list).items : undefined;
  const engines = kind === "engines" ? readEngines(list).items : undefined;
  const table = aircraft ? writeAircraft(aircraft) : airlines ? writeAirlines(airlines) : engines && writeEngines(engines);
  if (table === undefined) throw new MatchError(400, "This list can't be used");
  const same = db.prepare("SELECT id FROM aviation_library WHERE owner_id = ? AND kind = ? AND name = ?").get(member, kind, name) as { id: string } | undefined;
  const { had } = db.prepare("SELECT COUNT(*) AS had FROM aviation_library WHERE owner_id = ?").get(member) as { had: number };
  if (!same && had >= LIBRARY_MAX) throw new MatchError(409, "Too many lists: delete one first");
  const id = same?.id ?? nanoid(12);
  db.prepare("INSERT OR REPLACE INTO aviation_library (id, owner_id, kind, name, list, count) VALUES (?, ?, ?, ?, ?, ?)").run(id, member, kind, name, table, (aircraft ?? airlines ?? engines)!.length);
  return { id };
}

function listRow(db: Db, id: string): ListRow {
  const row = db.prepare("SELECT * FROM aviation_library WHERE id = ?").get(id) as ListRow | undefined;
  if (!row) throw new MatchError(404, "No such list");
  return row;
}
export const readList = (db: Db, id: string): { list: string } => ({ list: listRow(db, id).list });

/** Gone from the library; whoever plays with it has a copy. */
export function deleteList(db: Db, asker: Asker, id: string): { ok: true } {
  if (listRow(db, id).owner_id !== asker.id && !asker.admin) throw new MatchError(403, "Only who added it, or an admin, can delete it");
  db.prepare("DELETE FROM aviation_library WHERE id = ?").run(id);
  return { ok: true };
}

export function designFrom(given: unknown): Design {
  const design = soundDesign(given);
  if (!design) throw new MatchError(400, "This isn't an aircraft");
  return design;
}

/** Saves a drawing; one of the same name takes the old one's place. One drawn for an earlier
 *  year never takes the place of today's. */
export function saveDesign(db: Db, member: string, given: unknown) {
  const design = designFrom(given);
  const all = db.prepare("SELECT id, design FROM aviation_designs WHERE owner_id = ?").all(member) as { id: string; design: string }[];
  const same = all.find((each) => { const had = JSON.parse(each.design) as Design; return had.name === design.name && !had.year === !design.year; });
  if (!same && all.length >= DESIGNS_MAX) throw new MatchError(409, "Too many designs: delete one first");
  const id = same?.id ?? nanoid(12);
  db.prepare("INSERT OR REPLACE INTO aviation_designs (id, owner_id, design) VALUES (?, ?, ?)").run(id, member, JSON.stringify(design));
  return { id, again: same !== undefined, savedAt: new Date().toISOString(), design };
}

export function deleteDesign(db: Db, member: string, id: string): { ok: true } {
  const { changes } = db.prepare("DELETE FROM aviation_designs WHERE id = ? AND owner_id = ?").run(id, member);
  if (!changes) throw new MatchError(404, "No such design");
  return { ok: true };
}

interface BriefRow { owner_id: string; brief: string; design: string; score: number | null; rules: number }

/** Scores made by older formulas, worked out again. */
function refresh(db: Db): void {
  const stale = db.prepare("SELECT * FROM aviation_briefs WHERE rules <> ?").all(BRIEF_RULES) as BriefRow[];
  const put = db.prepare("UPDATE aviation_briefs SET score = ?, rules = ? WHERE owner_id = ? AND brief = ?");
  for (const row of stale) {
    const brief = BRIEFS.find(({ id }) => id === row.brief);
    const design = soundDesign(JSON.parse(row.design));
    put.run(brief && design ? markOf(brief, design).score : null, BRIEF_RULES, row.owner_id, row.brief);
  }
}

/** Hands an aircraft in for a brief. The best one stays. */
export function handIn(db: Db, member: string, id: string, given: unknown) {
  const brief = BRIEFS.find((each) => each.id === id);
  if (!brief) throw new MatchError(404, "No such brief");
  const design = designFrom(given);
  const { score } = markOf(brief, design);
  if (score === null) throw new MatchError(409, "It doesn't meet the brief");
  refresh(db);
  const had = db.prepare("SELECT score FROM aviation_briefs WHERE owner_id = ? AND brief = ?").get(member, id) as { score: number | null } | undefined;
  const before = had?.score ?? null;
  if (before === null || score > before) {
    db.prepare("INSERT OR REPLACE INTO aviation_briefs (owner_id, brief, design, score, rules) VALUES (?, ?, ?, ?, ?)").run(member, id, JSON.stringify(design), score, BRIEF_RULES);
  }
  return { score, before };
}

/** Everyone's airlines, past ones too, and the best scores for each brief. */
export function family(db: Db) {
  refresh(db);
  const names = new Map((db.prepare("SELECT id, name FROM members").all() as { id: string; name: string }[]).map(({ id, name }) => [id, name]));
  const years = db.prepare("SELECT airline_id, year, worth FROM aviation_years ORDER BY year").all() as { airline_id: string; year: number; worth: number }[];
  const airlines = (db.prepare("SELECT * FROM aviation_airlines ORDER BY worth DESC").all() as AirlineRow[]).map((row) => {
    const { country, city, year = TODAY } = JSON.parse(row.choice) as Choice;
    const { tail, accent } = JSON.parse(row.paint) as Airline["paint"];
    return {
      id: row.id, owner: { id: row.owner_id, name: names.get(row.owner_id) ?? row.owner_id }, name: row.name, country, city, tail, accent,
      began: year, month: row.month, worth: row.worth, fleet: row.fleet, places: row.places, ownLists: row.own_lists === 1, ended: row.ended_at !== null,
      years: Object.fromEntries(years.filter(({ airline_id }) => airline_id === row.id).map(({ year, worth: value }) => [year, value]))
    };
  });
  const briefs = (db.prepare("SELECT owner_id, brief, score FROM aviation_briefs WHERE score IS NOT NULL ORDER BY score DESC, updated_at").all() as BriefRow[])
    .map(({ owner_id, brief, score }) => ({ brief, score: score!, owner: { id: owner_id, name: names.get(owner_id) ?? owner_id } }));
  return { airlines, briefs };
}
