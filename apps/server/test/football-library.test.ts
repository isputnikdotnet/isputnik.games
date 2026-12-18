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

  it("copies an item for someone else to change", async () => {
    await open();
    const { id } = (await call("POST", "/library", mum, { roster: rosterNamed("Mum's league") })).json() as { id: string };
    await call("POST", `/library/${id}/pictures`, mum, { pictures: [{ name: "town.png", data: png(1) }] });
    const copy = await call("POST", `/library/${id}/copy`, dad);
    expect(copy.statusCode).toBe(201);
    const mine = (await items(dad)).find((i) => i.id === (copy.json() as { id: string }).id)!;
    expect(mine).toMatchObject({ name: "Mum's league (copy)", canEdit: true, pictures: { named: 2, kept: 1 } });
    // Deleting the original leaves the copy whole.
    await call("DELETE", `/library/${id}`, mum);
    const kept = await call("POST", "/worlds", dad, { library: mine.id });
    expect((await call("GET", `/worlds/${(kept.json() as { id: string }).id}/pictures/town.png`, dad)).statusCode).toBe(200);
  }, 60_000);

  it("sets and clears one picture from a career: to the item for its owner, to the career alone for others", async () => {
    await open();
    const { id } = (await call("POST", "/library", mum, { roster: rosterNamed("Family league") })).json() as { id: string };
    const mine = ((await call("POST", "/worlds", mum, { library: id })).json() as { id: string }).id;
    const his = ((await call("POST", "/worlds", dad, { library: id })).json() as { id: string }).id;
    const clubOf = async (world: string, who: typeof mum) =>
      ((await call("GET", `/worlds/${world}/competitions`, who)).json() as { clubs: { id: number; name: { en: string } }[] }).clubs.find((c) => c.name.en === "Library Town")!.id;
    const town = await clubOf(mine, mum);
    type Board = { club: { logo: string | null }; players: { id: number; last: string; photo: string | null }[]; item: { id: string } | null };
    const board = async (world: string, who: typeof mum, club: number) => (await call("GET", `/worlds/${world}/picture-board?club=${club}`, who)).json() as Board;
    const before = await board(mine, mum, town);
    expect(before.item?.id).toBe(id);
    expect(before.club.logo).toBeNull();
    // Mum's logo goes to the item, and so to Dad's career.
    const set = await call("PUT", `/worlds/${mine}/picture`, mum, { target: { kind: "logo", club: town }, data: png(3) });
    expect(set.json()).toEqual({ name: "town.png", shared: true });
    expect((await call("GET", `/worlds/${his}/pictures/town.png`, dad)).statusCode).toBe(200);
    // A player without a photo gets one by a new name, in both careers.
    const l5 = before.players.find((p) => p.last === "L5")!;
    const named = (await call("PUT", `/worlds/${mine}/picture`, mum, { target: { kind: "player", player: l5.id }, data: png(4) })).json() as { name: string };
    expect(named.name).toBe("player-l5");
    const hisTown = await clubOf(his, dad);
    expect((await board(his, dad, hisTown)).players.find((p) => p.last === "L5")!.photo).toBe("player-l5");
    expect(((await call("GET", `/library/${id}/names`, mum)).json() as { names: Record<string, number> }).names).toHaveProperty("player-l5");
    // Dad's own change stays in his career.
    const dadSet = (await call("PUT", `/worlds/${his}/picture`, dad, { target: { kind: "ground", club: hisTown }, data: png(5) })).json() as { name: string; shared: boolean };
    expect(dadSet.shared).toBe(false);
    // A club the roster doesn't have stays in the career, even for the item's owner.
    const other = ((await call("GET", `/worlds/${mine}/competitions`, mum)).json() as { clubs: { id: number; name: { en: string } }[] }).clubs.find((c) => c.name.en !== "Library Town")!;
    const own = (await call("PUT", `/worlds/${mine}/picture`, mum, { target: { kind: "logo", club: other.id }, data: png(7) })).json() as { name: string; shared: boolean };
    expect(own.shared).toBe(false);
    expect(((await call("GET", `/library/${id}/names`, mum)).json() as { names: Record<string, number> }).names).not.toHaveProperty(own.name);
    expect((await call("GET", `/worlds/${mine}/pictures/${dadSet.name}`, mum)).statusCode).toBe(404);
    // Not someone else's career; and nothing that isn't a picture.
    expect((await call("PUT", `/worlds/${mine}/picture`, dad, { target: { kind: "logo", club: town }, data: png(6) })).statusCode).toBe(404);
    expect((await call("PUT", `/worlds/${mine}/picture`, mum, { target: { kind: "logo", club: town }, data: Buffer.from("nope").toString("base64") })).statusCode).toBe(400);
    // Clearing the logo takes it from the item and both careers.
    expect((await call("DELETE", `/worlds/${mine}/picture?kind=logo&club=${town}`, mum)).statusCode).toBe(200);
    expect((await call("GET", `/worlds/${mine}/pictures/town.png`, mum)).statusCode).toBe(404);
    expect((await call("GET", `/worlds/${his}/pictures/town.png`, dad)).statusCode).toBe(404);
  }, 60_000);
});
