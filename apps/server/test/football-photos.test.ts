import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Football } from "@isputnik/games-engine";
import { buildApp } from "../src/app.js";
import { openDatabase } from "../src/db.js";
import * as football from "../src/football.js";
import { uploadPhotos } from "../src/football-photos.js";

const SECRET = "s3cret-s3cret-s3cret";
const as = (id: string) => ({
  "x-isputnik-gateway": SECRET,
  "x-isputnik-user-id": id,
  "x-isputnik-user-name": encodeURIComponent(id),
  "x-isputnik-user-role": "member"
});
const mum = as("mum");
const dad = as("dad");
const API = "/games/api/football";

let app: FastifyInstance;
const open = async () => {
  app = await buildApp({ gatewaySecret: SECRET, devUser: null, staticPath: "", dbPath: ":memory:", version: "0.0.0-test", stage: null });
};
afterEach(async () => {
  await app?.close();
});
const call = (method: "GET" | "POST" | "DELETE", url: string, headers = mum, payload?: unknown) =>
  app.inject({ method, url: `${API}${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) });

const SHAPE: Football.Position[] = ["GK", "GK", "CB", "CB", "CB", "FB", "FB", "DM", "CM", "CM", "WM", "WM", "AM", "W", "W", "ST", "ST", "ST"];
const roster: Football.Roster = {
  format: Football.ROSTER_FORMAT,
  version: 2,
  clubs: [{ name: "Photo Town", tier: 1, players: SHAPE.map((position, i) => ({ last: `P${i}`, position, ...(i < 2 ? { photo: `https://cdn.example/players/${i}/Face_${i}.PNG?x=1` } : {}) })) }]
};
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 7)]);

describe("football roster photos", () => {
  it("keeps the pictures a roster names, serves them to members, and goes with the world", async () => {
    await open();
    const made = await call("POST", "/worlds", mum, { roster });
    expect(made.statusCode).toBe(201);
    const { id, offers } = made.json() as { id: string; offers: { id: number }[] };
    await call("POST", `/worlds/${id}/club`, mum, { club: offers[0].id });
    // Only the names the roster gave, only pictures, only the owner.
    const upload = (await call("POST", `/worlds/${id}/photos`, mum, {
      photos: [
        { name: "face_0.png", data: PNG.toString("base64") },
        { name: "C:\\pics\\Face_1.png", data: Buffer.from("not a picture").toString("base64") },
        { name: "someone-else.png", data: PNG.toString("base64") }
      ]
    })).json() as { stored: number; skipped: { reason: string }[] };
    expect(upload.stored).toBe(1);
    expect(upload.skipped.map((s) => s.reason).sort()).toEqual(["notAPicture", "unused"]);
    expect((await call("POST", `/worlds/${id}/photos`, dad, { photos: [{ name: "face_0.png", data: PNG.toString("base64") }] })).statusCode).toBe(404);
    const overview = (await call("GET", `/worlds/${id}`)).json() as { world: { photos: { named: number; kept: number } } };
    expect(overview.world.photos).toEqual({ named: 2, kept: 1 });
    // The imported players are the last made: the first two of them have pictures.
    const ids: number[] = [];
    for (let pid = 3000; pid > 0 && ids.length < 18; pid--) {
      const res = await call("GET", `/worlds/${id}/players/${pid}`);
      if (res.statusCode === 200 && /^P\d+$/.test((res.json() as { player: { last: string } }).player.last)) ids.push(pid);
      else if (ids.length) break;
    }
    const withPhoto = await Promise.all(ids.map(async (pid) => [pid, (( await call("GET", `/worlds/${id}/players/${pid}`)).json() as { player: { photo: string | null } }).player.photo] as const));
    const face0 = withPhoto.find(([, photo]) => photo === "face_0.png")![0];
    const face1 = withPhoto.find(([, photo]) => photo === "face_1.png")![0];
    const photo = await call("GET", `/worlds/${id}/players/${face0}/photo`);
    expect(photo.statusCode).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");
    expect(photo.rawPayload.equals(PNG)).toBe(true);
    // Named but never uploaded; and not someone else's world.
    expect((await call("GET", `/worlds/${id}/players/${face1}/photo`)).statusCode).toBe(404);
    expect((await call("GET", `/worlds/${id}/players/${face0}/photo`, dad)).statusCode).toBe(404);
    // Deleting the world deletes its pictures.
    await call("DELETE", `/worlds/${id}`);
    const left = await app.inject({ method: "GET", url: `${API}/worlds/${id}/players/${face0}/photo`, headers: mum });
    expect(left.statusCode).toBe(404);
  }, 60_000);

  it("deletes a world's pictures with it", () => {
    const db = openDatabase(":memory:");
    const { id } = football.createWorld(db, "mum", 5, roster);
    expect(uploadPhotos(db, "mum", id, [{ name: "face_0.png", data: PNG.toString("base64") }]).stored).toBe(1);
    const count = () => (db.prepare("SELECT COUNT(*) AS n FROM football_photos").get() as { n: number }).n;
    expect(count()).toBe(1);
    football.deleteWorld(db, "mum", id);
    expect(count()).toBe(0);
    db.close();
  });
});
