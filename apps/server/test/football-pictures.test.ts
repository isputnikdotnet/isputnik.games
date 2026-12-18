import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Football } from "@isputnik/games-engine";
import { buildApp } from "../src/app.js";
import { openDatabase } from "../src/db.js";
import * as football from "../src/football.js";
import { uploadPictures } from "../src/football-pictures.js";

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
  clubs: [{
    name: "Photo Town",
    tier: 1,
    crest: "logos/Photo-Town.png",
    stadium: { capacity: 9000, image: "town_ground.jpg" },
    players: SHAPE.map((position, i) => ({ last: `P${i}`, position, ...(i < 2 ? { photo: `https://cdn.example/players/${i}/Face_${i}.PNG?x=1` } : {}) }))
  }]
};
const png = (fill: number, size = 40) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(size, fill)]);
const jpeg = (size: number) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(size, 1)]);
const b64 = (b: Buffer) => b.toString("base64");

describe("football roster pictures", () => {
  it("keeps the photos, logo and ground photo a roster names, and serves them to members", async () => {
    await open();
    const made = await call("POST", "/worlds", mum, { roster });
    expect(made.statusCode).toBe(201);
    const { id } = made.json() as { id: string };
    const upload = (await call("POST", `/worlds/${id}/pictures`, mum, {
      pictures: [
        { name: "face_0.png", data: b64(png(7)) },
        { name: "C:\\pics\\Face_1.png", data: b64(Buffer.from("not a picture")) },
        { name: "someone-else.png", data: b64(png(7)) },
        { name: "photo-town.png", data: b64(png(9)) },
        // A ground photo may be bigger than a face.
        { name: "town_ground.jpg", data: b64(jpeg(600 * 1024)) }
      ]
    })).json() as { stored: number; skipped: { reason: string }[] };
    expect(upload.stored).toBe(3);
    expect(upload.skipped.map((s) => s.reason).sort()).toEqual(["notAPicture", "unused"]);
    // A face that size is refused.
    const big = (await call("POST", `/worlds/${id}/pictures`, mum, { pictures: [{ name: "face_1.png", data: b64(png(3, 300 * 1024)) }] })).json() as { skipped: { reason: string }[] };
    expect(big.skipped[0].reason).toBe("tooBig");
    expect((await call("POST", `/worlds/${id}/pictures`, dad, { pictures: [{ name: "face_0.png", data: b64(png(7)) }] })).statusCode).toBe(404);
    const overview = (await call("GET", `/worlds/${id}`)).json() as { world: { pictures: { named: number; kept: number } } };
    expect(overview.world.pictures).toEqual({ named: 4, kept: 3 });
    const face = await call("GET", `/worlds/${id}/pictures/face_0.png`);
    expect(face.statusCode).toBe(200);
    expect(face.headers["content-type"]).toBe("image/png");
    expect(face.rawPayload.equals(png(7))).toBe(true);
    expect((await call("GET", `/worlds/${id}/pictures/town_ground.jpg`)).headers["content-type"]).toBe("image/jpeg");
    expect((await call("GET", `/worlds/${id}/pictures/face_1.png`)).statusCode).toBe(404);
    expect((await call("GET", `/worlds/${id}/pictures/face_0.png`, dad)).statusCode).toBe(404);
  }, 60_000);

  it("stores a picture once for every world that uses it, and drops it with the last", () => {
    const db = openDatabase(":memory:");
    const count = () => (db.prepare("SELECT COUNT(*) AS n FROM football_pictures").get() as { n: number }).n;
    const a = football.createWorld(db, "mum", 5, roster).id;
    const b = football.createWorld(db, "mum", 6, roster).id;
    expect(uploadPictures(db, "mum", a, [{ name: "face_0.png", data: b64(png(7)) }, { name: "photo-town.png", data: b64(png(7)) }]).stored).toBe(2);
    expect(uploadPictures(db, "mum", b, [{ name: "face_0.png", data: b64(png(7)) }]).stored).toBe(1);
    expect(count()).toBe(1);
    football.deleteWorld(db, "mum", a);
    expect(count()).toBe(1);
    football.deleteWorld(db, "mum", b);
    expect(count()).toBe(0);
    db.close();
  });
});
