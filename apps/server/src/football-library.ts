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
import { createWorld, loadRow, parseWorld } from "./football.js";
import { GROUND_PICTURE_MAX, PICTURE_MAX, keepPicture, rosterPictures, storePictures, sweepPictures, type PictureKind } from "./football-pictures.js";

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

/** A copy of an item for the asker to change: same roster, same pictures. */
export function copyItem(db: Db, asker: Asker, id: string) {
  const row = itemRow(db, id);
  const count = (db.prepare("SELECT COUNT(*) AS n FROM football_library WHERE owner_id = ?").get(asker.id) as { n: number }).n;
  if (count >= LIBRARY_ITEMS_MAX) throw new MatchError(409, `You can keep ${LIBRARY_ITEMS_MAX} rosters in the library`);
  const copy = nanoid(12);
  db.transaction(() => {
    db.prepare("INSERT INTO football_library (id, owner_id, name, roster, clubs, players) VALUES (?, ?, ?, ?, ?, ?)")
      .run(copy, asker.id, `${row.name} (copy)`.slice(0, 80), row.roster, row.clubs, row.players);
    db.prepare("INSERT INTO football_library_pictures (item_id, name, hash) SELECT ?, name, hash FROM football_library_pictures WHERE item_id = ?").run(copy, id);
  })();
  return { id: copy };
}

// ── One picture at a time, from inside a career ──────────────────────────
//
// The career's owner sets or clears a club's logo, its ground's photo or a
// player's photo. In a career started from a library item, when the asker may
// change the item, the picture goes to the item too: its roster names it, and
// every career started from it gets it (clubs found by name, players by first
// and last name). Otherwise it is the career's own.

export type PictureTarget = { kind: "logo" | "ground"; club: number } | { kind: "player"; player: number };

const slug = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "x";
const clubName = (club: Football.Club) => club.name.en;
const rosterClubName = (name: Football.RosterName) => (typeof name === "string" ? name : name.en);

interface Found { kind: PictureKind; name: string | null; club: Football.Club; player: Football.Player | null }

function find(world: Football.World, target: PictureTarget): Found {
  if (target.kind === "player") {
    const player = world.players[target.player];
    if (!player) throw new MatchError(404, "No such player");
    const club = world.clubs.find((c) => c.id === player.club) ?? world.clubs[0];
    return { kind: "player", name: player.photo ?? null, club, player };
  }
  const club = world.clubs.find((c) => c.id === target.club);
  if (!club) throw new MatchError(404, "No such club");
  return { kind: target.kind, name: (target.kind === "logo" ? club.crest.logo : club.ground.photo) ?? null, club, player: null };
}

/** Gives the found club or player the picture name, in a world's state. */
function nameIn(world: Football.World, found: Found, name: string): boolean {
  if (found.kind === "player") {
    const { first, last } = found.player!;
    const matches = Object.values(world.players).filter((p) => p.first === first && p.last === last);
    if (matches.length !== 1) return false;
    matches[0].photo = name;
    return true;
  }
  const club = world.clubs.find((c) => clubName(c) === clubName(found.club));
  if (!club) return false;
  if (found.kind === "logo") club.crest = { ...club.crest, logo: name };
  else club.ground.photo = name;
  return true;
}

/** Gives the item's roster the picture name, when it has the club or player. */
function nameInRoster(roster: Football.Roster, found: Found, name: string): boolean {
  if (found.kind === "player") {
    const { first, last } = found.player!;
    const entries = roster.clubs.flatMap((c) => c.players ?? []).filter((p) => p.last.trim() === last && (p.first?.trim() ?? "") === first);
    if (entries.length !== 1) return false;
    entries[0].photo = name;
    return true;
  }
  const entry = roster.clubs.find((c) => rosterClubName(c.name) === clubName(found.club));
  if (!entry) return false;
  if (found.kind === "logo") entry.crest = name;
  else entry.stadium = { ...entry.stadium, image: name };
  return true;
}

const saveState = (db: Db, id: string, world: Football.World) =>
  db.prepare("UPDATE football_worlds SET state = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(JSON.stringify(world), id);

/** The item a career was started from, if the asker may change it. */
function editableItemOf(db: Db, asker: Asker, worldId: string): ItemRow | null {
  const link = db.prepare("SELECT item_id FROM football_library_worlds WHERE world_id = ?").get(worldId) as { item_id: string } | undefined;
  if (!link) return null;
  const row = db.prepare("SELECT * FROM football_library WHERE id = ?").get(link.item_id) as ItemRow | undefined;
  return row && (row.owner_id === asker.id || asker.admin) ? row : null;
}

function ownWorld(db: Db, asker: Asker, id: string) {
  const row = loadRow(db, asker.id, id);
  if (row.owner_id !== asker.id) throw new MatchError(403, "Only the career's owner can change its pictures");
  return row;
}

/** What the Pictures window shows for one club: its logo, ground and squad. */
export function picturesOf(db: Db, asker: Asker, id: string, clubId: number) {
  const row = ownWorld(db, asker, id);
  const world = parseWorld(row.state);
  const club = world.clubs.find((c) => c.id === clubId);
  if (!club) throw new MatchError(404, "No such club");
  const kept = new Set((db.prepare("SELECT name FROM football_world_pictures WHERE world_id = ?").all(id) as { name: string }[]).map((r) => r.name));
  const has = (name: string | undefined) => (name && kept.has(name) ? name : null);
  const item = editableItemOf(db, asker, id);
  return {
    club: { id: club.id, name: club.name, crest: club.crest, logo: has(club.crest.logo), ground: has(club.ground.photo), groundName: club.ground.name },
    players: Object.values(world.players)
      .filter((p) => p.club === clubId)
      .map((p) => ({ id: p.id, first: p.first, last: p.last, age: p.age, number: p.number ?? null, photo: has(p.photo) })),
    /** Where a change goes: the library item every career from it shares, or this career only. */
    item: item ? { id: item.id, name: item.name } : null
  };
}

/** Sets one picture; answers where it went. */
export function setPicture(db: Db, asker: Asker, id: string, target: PictureTarget, data: string) {
  const row = ownWorld(db, asker, id);
  const world = parseWorld(row.state);
  const found = find(world, target);
  const hash = keepPicture(db, found.kind, data);
  const base = found.kind === "player" ? `player-${[found.player!.first, found.player!.last].filter(Boolean).map(slug).join("-")}` : `${found.kind}-${slug(clubName(found.club))}`;
  let name = found.name;
  if (!name) {
    const used = new Set((db.prepare("SELECT name FROM football_world_pictures WHERE world_id = ?").all(id) as { name: string }[]).map((r) => r.name));
    name = base;
    for (let n = 2; used.has(name); n++) name = `${base}-${n}`;
  }
  const item = editableItemOf(db, asker, id);
  const link = db.prepare(`
    INSERT INTO football_world_pictures (world_id, name, hash) VALUES (?, ?, ?)
    ON CONFLICT (world_id, name) DO UPDATE SET hash = excluded.hash
  `);
  let shared = false;
  db.transaction(() => {
    // A club or player without a picture yet gets its name in this career.
    if (!found.name) {
      if (found.kind === "player") found.player!.photo = name!;
      else if (found.kind === "logo") found.club.crest = { ...found.club.crest, logo: name! };
      else found.club.ground.photo = name!;
      saveState(db, id, world);
    }
    link.run(id, name, hash);
    if (!item) return;
    const roster = JSON.parse(item.roster) as Football.Roster;
    if (!nameInRoster(roster, found, name!)) return;
    shared = true;
    db.prepare("UPDATE football_library SET roster = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(roster), item.id);
    db.prepare(`
      INSERT INTO football_library_pictures (item_id, name, hash) VALUES (?, ?, ?)
      ON CONFLICT (item_id, name) DO UPDATE SET hash = excluded.hash
    `).run(item.id, name, hash);
    // Every other career from the item: the name where its club or player is, and the picture.
    const others = db.prepare("SELECT w.id, w.state FROM football_library_worlds l JOIN football_worlds w ON w.id = l.world_id WHERE l.item_id = ? AND w.id != ?").all(item.id, id) as { id: string; state: string }[];
    for (const other of others) {
      const state = parseWorld(other.state);
      if (nameIn(state, found, name!)) saveState(db, other.id, state);
      link.run(other.id, name, hash);
    }
  })();
  sweepPictures(db);
  return { name, shared };
}

/** Clears one picture back to the drawing; from the item too, when it went there. */
export function clearPicture(db: Db, asker: Asker, id: string, target: PictureTarget) {
  const row = ownWorld(db, asker, id);
  const found = find(parseWorld(row.state), target);
  if (!found.name) return { ok: true };
  const item = editableItemOf(db, asker, id);
  db.transaction(() => {
    db.prepare("DELETE FROM football_world_pictures WHERE world_id = ? AND name = ?").run(id, found.name);
    // Wider only for a picture the item has: other careers' own pictures may share the name.
    if (!item || !db.prepare("SELECT 1 FROM football_library_pictures WHERE item_id = ? AND name = ?").get(item.id, found.name)) return;
    db.prepare("DELETE FROM football_library_pictures WHERE item_id = ? AND name = ?").run(item.id, found.name);
    db.prepare("DELETE FROM football_world_pictures WHERE name = ? AND world_id IN (SELECT world_id FROM football_library_worlds WHERE item_id = ?)").run(found.name, item.id);
  })();
  sweepPictures(db);
  return { ok: true };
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
