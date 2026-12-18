// Pictures for a world made from an imported roster (docs/football-plan.md ›
// Roster import, › The library): player photos, club logos and stadium photos.
// The roster names each picture; the member's browser uploads the pictures it
// picked beside the roster. A picture is stored once, by its content's hash
// (football_pictures), and a world links names to hashes
// (football_world_pictures), so the library can share them later. The server
// never fetches a picture from anywhere.
import { createHash } from "node:crypto";
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";
import { loadRow, parseWorld } from "./football.js";

/** A player's photo or a club's logo, after decoding. */
export const PICTURE_MAX = 256 * 1024;
/** A photo of a ground, which is shown big. */
export const GROUND_PICTURE_MAX = 1024 * 1024;
/** Pictures in one upload. */
export const PICTURES_PER_UPLOAD = 40;
/** One upload's body: the browser sends batches of up to about 8 MB. */
export const PICTURES_BODY_LIMIT = 16 * 1024 * 1024;

export type PictureKind = "player" | "logo" | "ground";

/** What a picture is, by its first bytes; null for anything else. */
function typeOf(data: Buffer): string | null {
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 12 && data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** The picture names a world uses, each with what it shows. A name used for a
 *  ground and something else counts as a ground (the larger limit). */
export function wantedPictures(world: Football.World): Map<string, PictureKind> {
  const names = new Map<string, PictureKind>();
  for (const key in world.players) {
    const photo = world.players[key].photo;
    if (photo && !names.has(photo)) names.set(photo, "player");
  }
  for (const club of world.clubs) {
    if (club.crest.logo && names.get(club.crest.logo) !== "ground") names.set(club.crest.logo, "logo");
    if (club.ground.photo) names.set(club.ground.photo, "ground");
  }
  return names;
}

/** The picture names a roster file gives, as wantedPictures reads them from a
 *  world made from it. */
export function rosterPictures(roster: Football.Roster): Map<string, PictureKind> {
  const names = new Map<string, PictureKind>();
  const add = (value: string | undefined, kind: PictureKind) => {
    const name = value === undefined ? null : Football.photoName(value);
    if (name && names.get(name) !== "ground") names.set(name, kind);
  };
  for (const club of roster.clubs) {
    for (const player of club.players ?? []) add(player.photo, "player");
    add(club.crest, "logo");
    add(club.stadium?.image, "ground");
  }
  return names;
}

const limitOf = (kind: PictureKind) => (kind === "ground" ? GROUND_PICTURE_MAX : PICTURE_MAX);

/** Keeps the pictures the world names; the rest are skipped. Only the world's
 *  owner uploads (the one who imported the roster). */
export function uploadPictures(db: Db, member: string, id: string, pictures: { name: string; data: string }[]) {
  const row = loadRow(db, member, id);
  if (row.owner_id !== member) throw new MatchError(403, "Only the world's owner can add pictures");
  const link = db.prepare(`
    INSERT INTO football_world_pictures (world_id, name, hash) VALUES (?, ?, ?)
    ON CONFLICT (world_id, name) DO UPDATE SET hash = excluded.hash
  `);
  return storePictures(db, wantedPictures(parseWorld(row.state)), pictures, (name, hash) => link.run(id, name, hash));
}

/** Checks pictures against the names wanted, keeps each once by its hash and
 *  hands it to link; says what was stored and what was skipped, and why. */
export function storePictures(db: Db, wanted: Map<string, PictureKind>, pictures: { name: string; data: string }[], link: (name: string, hash: string) => void) {
  const keep = db.prepare("INSERT OR IGNORE INTO football_pictures (hash, type, data) VALUES (?, ?, ?)");
  let stored = 0;
  const skipped: { name: string; reason: "unused" | "notAPicture" | "tooBig" }[] = [];
  db.transaction(() => {
    for (const picture of pictures) {
      const name = Football.photoName(picture.name);
      const kind = name ? wanted.get(name) : undefined;
      if (!name || !kind) {
        skipped.push({ name: picture.name, reason: "unused" });
        continue;
      }
      const data = Buffer.from(picture.data, "base64");
      if (data.length > limitOf(kind)) {
        skipped.push({ name: picture.name, reason: "tooBig" });
        continue;
      }
      const type = typeOf(data);
      if (!type) {
        skipped.push({ name: picture.name, reason: "notAPicture" });
        continue;
      }
      const hash = createHash("sha256").update(data).digest("hex");
      keep.run(hash, type, data);
      link(name, hash);
      stored++;
    }
  })();
  sweepPictures(db);
  return { stored, skipped };
}

/** Checks one picture for what it shows and keeps it; answers its hash. */
export function keepPicture(db: Db, kind: PictureKind, base64: string): string {
  const data = Buffer.from(base64, "base64");
  if (data.length > limitOf(kind)) throw new MatchError(413, "That picture is too big");
  const type = typeOf(data);
  if (!type) throw new MatchError(400, "That is not a PNG, JPEG or WebP picture");
  const hash = createHash("sha256").update(data).digest("hex");
  db.prepare("INSERT OR IGNORE INTO football_pictures (hash, type, data) VALUES (?, ?, ?)").run(hash, type, data);
  return hash;
}

/** A picture by its name in a world, for any member who can see the world. */
export function worldPicture(db: Db, member: string, id: string, name: string): { type: string; data: Buffer; hash: string } {
  loadRow(db, member, id);
  const row = db.prepare(`
    SELECT p.type, p.data, p.hash FROM football_world_pictures w JOIN football_pictures p ON p.hash = w.hash
    WHERE w.world_id = ? AND w.name = ?
  `).get(id, name.toLowerCase()) as { type: string; data: Buffer; hash: string } | undefined;
  if (!row) throw new MatchError(404, "No picture");
  return row;
}

/** How many of the pictures the world names are kept; null when it names none. */
export function pictureCount(db: Db, world: Football.World, id: string) {
  const wanted = wantedPictures(world);
  if (!wanted.size) return null;
  const kept = (db.prepare("SELECT name FROM football_world_pictures WHERE world_id = ?").all(id) as { name: string }[]).filter((r) => wanted.has(r.name)).length;
  return { named: wanted.size, kept };
}

/** Drops pictures no world and no library item links to any more. */
export function sweepPictures(db: Db) {
  db.prepare(`
    DELETE FROM football_pictures
    WHERE hash NOT IN (SELECT hash FROM football_world_pictures) AND hash NOT IN (SELECT hash FROM football_library_pictures)
  `).run();
}
