import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Football } from "@isputnik/games-engine";
import { buildApp } from "../src/app.js";

const SECRET = "s3cret-s3cret-s3cret";
const as = (id: string, role = "member") => ({
  "x-isputnik-gateway": SECRET,
  "x-isputnik-user-id": id,
  "x-isputnik-user-name": encodeURIComponent(id),
  "x-isputnik-user-role": role
});
const mum = as("mum");
const dad = as("dad");
const gran = as("gran", "admin");
const API = "/games/api/football";

let app: FastifyInstance;
afterEach(async () => {
  await app?.close();
});
const open = async () => {
  app = await buildApp({ gatewaySecret: SECRET, devUser: null, staticPath: "", dbPath: ":memory:", version: "0.0.0-test", stage: null });
};
const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, headers = mum, payload?: unknown) =>
  app.inject({ method, url: `${API}${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) });

const SHAPE: Football.Position[] = ["GK", "GK", "CB", "CB", "CB", "FB", "FB", "DM", "CM", "CM", "WM", "WM", "AM", "W", "W", "ST", "ST", "ST"];
const rosterNamed = (name: string, club = "Library Town"): Football.Roster => ({
  format: Football.ROSTER_FORMAT,
  version: 2,
  name,
  clubs: [{ name: club, tier: 1, crest: "town.png", players: SHAPE.map((position, i) => ({ last: `L${i}`, position, ...(i === 0 ? { photo: "keeper.png" } : {}) })) }]
});
const png = (fill: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, fill)]).toString("base64");

interface Item { id: string; name: string; owner: { id: string }; clubs: number; players: number; pictures: { named: number; kept: number }; careers: number; canEdit: boolean }
const items = async (who = mum) => ((await call("GET", "/library", who)).json() as { items: Item[] }).items;

describe("football library", () => {
  it("lets anyone add a roster that everyone sees, and only its owner or an admin change it", async () => {
    await open();
    const added = await call("POST", "/library", mum, { roster: rosterNamed("Mum's league") });
    expect(added.statusCode).toBe(201);
    const { id } = added.json() as { id: string };
    expect((await call("POST", "/library", mum, { roster: { format: "nope" } })).statusCode).toBe(400);
    const seen = await items(dad);
    expect(seen.map((i) => [i.name, i.clubs, i.players, i.canEdit])).toEqual([["Mum's league", 1, 18, false]]);
    expect(seen[0].pictures).toEqual({ named: 2, kept: 0 });
    expect((await items(mum))[0].canEdit).toBe(true);
    expect((await items(gran))[0].canEdit).toBe(true);
    // Dad may not change it; the admin may.
    expect((await call("PUT", `/library/${id}`, dad, { roster: rosterNamed("Dad's") })).statusCode).toBe(403);
    expect((await call("POST", `/library/${id}/pictures`, dad, { pictures: [{ name: "town.png", data: png(1) }] })).statusCode).toBe(403);
    expect((await call("DELETE", `/library/${id}`, dad)).statusCode).toBe(403);
    expect((await call("PUT", `/library/${id}`, gran, { roster: rosterNamed("Renamed") })).statusCode).toBe(200);
    expect((await items(dad))[0].name).toBe("Renamed");
    expect((await call("DELETE", `/library/${id}`, mum)).statusCode).toBe(200);
    expect(await items(dad)).toEqual([]);
  }, 60_000);

  it("starts careers from an item: the roster copied, pictures shared, later pictures reaching them", async () => {
    await open();
    const { id } = (await call("POST", "/library", mum, { roster: rosterNamed("Family league") })).json() as { id: string };
    expect((await call("POST", `/library/${id}/pictures`, mum, { pictures: [{ name: "town.png", data: png(1) }] })).json()).toMatchObject({ stored: 1 });
    // Dad starts a career from mum's item.
    const made = await call("POST", "/worlds", dad, { library: id });
    expect(made.statusCode).toBe(201);
    const world = (made.json() as { id: string }).id;
    expect((await call("GET", `/worlds/${world}/pictures/town.png`, dad)).statusCode).toBe(200);
    expect((await call("GET", `/worlds/${world}/pictures/keeper.png`, dad)).statusCode).toBe(404);
    // A picture added to the item later reaches his career…
    await call("POST", `/library/${id}/pictures`, mum, { pictures: [{ name: "keeper.png", data: png(2) }] });
    expect((await call("GET", `/worlds/${world}/pictures/keeper.png`, dad)).statusCode).toBe(200);
    expect((await items(dad))[0]).toMatchObject({ careers: 1, pictures: { named: 2, kept: 2 } });
    // …but a new roster over the item doesn't change it.
    await call("PUT", `/library/${id}`, mum, { roster: rosterNamed("Family league", "Other Town") });
    const clubs = ((await call("GET", `/worlds/${world}/competitions`, dad)).json() as { clubs: { name: { en: string } | string }[] }).clubs.map((c) => (typeof c.name === "string" ? c.name : c.name.en));
    expect(clubs).toContain("Library Town");
    expect(clubs).not.toContain("Other Town");
    // Deleting the item keeps his pictures.
    await call("DELETE", `/library/${id}`, mum);
    expect((await call("GET", `/worlds/${world}/pictures/town.png`, dad)).statusCode).toBe(200);
    expect((await call("POST", "/worlds", dad, { library: id })).statusCode).toBe(404);
  }, 60_000);
});
