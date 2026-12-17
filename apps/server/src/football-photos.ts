// Player photos for a world made from an imported roster (docs/football-plan.md
// › Roster import). The roster names each player's picture; the member's
// browser uploads the pictures it picked beside the roster, and they are kept
// here with the world. The server never fetches a picture from anywhere.
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";
import { loadRow, parseWorld } from "./football.js";
import { focusOn } from "./football-shared.js";

/** One picture, after decoding. A head-and-shoulders photo is far smaller. */
export const PHOTO_MAX = 256 * 1024;
/** Pictures in one upload. */
export const PHOTOS_PER_UPLOAD = 40;

/** What a picture is, by its first bytes; null for anything else. */
function typeOf(data: Buffer): string | null {
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 12 && data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** The photo names the world's players carry. */
function wanted(world: Football.World): Set<string> {
  const names = new Set<string>();
  for (const key in world.players) {
    const photo = world.players[key].photo;
    if (photo) names.add(photo);
  }
  return names;
}

/** Keeps the pictures the world's players name; the rest are skipped. Only
 *  the world's owner uploads (the one who imported the roster). */
export function uploadPhotos(db: Db, member: string, id: string, photos: { name: string; data: string }[]) {
  const row = loadRow(db, member, id);
  if (row.owner_id !== member) throw new MatchError(403, "Only the world's owner can add photos");
  const names = wanted(parseWorld(row.state));
  const insert = db.prepare(`
    INSERT INTO football_photos (world_id, name, type, data) VALUES (?, ?, ?, ?)
    ON CONFLICT (world_id, name) DO UPDATE SET type = excluded.type, data = excluded.data
  `);
  let stored = 0;
  const skipped: { name: string; reason: "unused" | "notAPicture" | "tooBig" }[] = [];
  db.transaction(() => {
    for (const photo of photos) {
      const name = Football.photoName(photo.name);
      if (!name || !names.has(name)) {
        skipped.push({ name: photo.name, reason: "unused" });
        continue;
      }
      const data = Buffer.from(photo.data, "base64");
      if (data.length > PHOTO_MAX) {
        skipped.push({ name: photo.name, reason: "tooBig" });
        continue;
      }
      const type = typeOf(data);
      if (!type) {
        skipped.push({ name: photo.name, reason: "notAPicture" });
        continue;
      }
      insert.run(id, name, type, data);
      stored++;
    }
  })();
  return { stored, skipped };
}

/** A player's picture, for any member who can see the world. */
export function playerPhoto(db: Db, member: string, id: string, playerId: number): { type: string; data: Buffer } {
  const world = focusOn(parseWorld(loadRow(db, member, id).state), member);
  const name = world.players[playerId]?.photo;
  const row = name ? (db.prepare("SELECT type, data FROM football_photos WHERE world_id = ? AND name = ?").get(id, name) as { type: string; data: Buffer } | undefined) : undefined;
  if (!row) throw new MatchError(404, "No photo");
  return row;
}

/** How many of the world's players have a picture kept, of those that name one. */
export function photoCount(db: Db, world: Football.World, id: string) {
  const names = wanted(world);
  if (!names.size) return null;
  const kept = (db.prepare("SELECT name FROM football_photos WHERE world_id = ?").all(id) as { name: string }[]).filter((r) => names.has(r.name)).length;
  return { named: names.size, kept };
}
