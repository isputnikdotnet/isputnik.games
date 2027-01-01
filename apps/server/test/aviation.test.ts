import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { STANDARD } from "@isputnik/games-engine/aviation/airline/market";
import { usedNow } from "@isputnik/games-engine/aviation/airline/ageing";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { standardEngines, writeAircraft, writeEngines } from "@isputnik/games-engine/aviation/airline/lists";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import { BRIEFS, forBrief } from "@isputnik/games-engine/aviation/design/briefs";
import answers from "../../../packages/engine/test/aviation/brief-answers.json" with { type: "json" };
import { buildApp } from "../src/app.js";

const SECRET = "s3cret-s3cret-s3cret";
const as = (id: string, role = "member") => ({
  "x-isputnik-gateway": SECRET, "x-isputnik-user-id": id, "x-isputnik-user-name": encodeURIComponent(id), "x-isputnik-user-role": role,
  ...(role === "guest" ? { "x-isputnik-guest-match": "m1" } : {})
});
const mum = as("mum");
const dad = as("dad");
const paint = { base: "#ffffff", accent: "#f2a33a", tail: "#1b4f8f", belly: "#e0d8ca" };
const WARSAW = { choice: { country: "pl", city: "waw", backer: "fund", extras: [] }, name: "Blue Heron", paint };

let app: FastifyInstance;
const open = async () => { app = await buildApp({ gatewaySecret: SECRET, devUser: null, staticPath: "", dbPath: ":memory:", version: "0.0.0-test", stage: null }); };
afterEach(async () => { await app?.close(); });
const call = async (method: "GET" | "POST" | "PUT" | "DELETE", url: string, headers: Record<string, string> = mum, payload?: unknown) => {
  const answer = await app.inject({ method, url: `/games/api/aviation${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) });
  return { status: answer.statusCode, body: answer.json() };
};
const start = async (headers = mum) => (await call("POST", "/airline", headers, WARSAW)).body as { id: string; revision: number; state: { cash: number } };
const play = (id: string, revision: number, decisions: unknown[], headers = mum) => call("POST", `/airline/${id}/decisions`, headers, { revision, decisions });
const months = (count: number) => Array.from({ length: count }, () => ({ do: "pass", months: 1 }));

describe("aviation on the server", () => {
  it("keeps an airline, plays decisions on it and keeps it the owner's", async () => {
    await open();
    expect((await call("GET", "")).body).toEqual({ airline: null, airlines: [], lists: { aircraft: null, airlines: null, engines: null, old: null }, designs: [], answers: {} });
    const { id, revision, state } = await start();
    const done = await play(id, revision, [{ do: "rent", model: "sb106" }, { do: "plan", to: "lhr", model: "sb106", flights: 7, price: 1 }, { do: "pass", months: 1 }]);
    expect(done.status).toBe(200);
    expect(done.body.month).toBe(1);
    expect(done.body.cash).not.toBe(state.cash);
    const { airline } = (await call("GET", "")).body;
    expect(airline.state.routes).toHaveLength(1);
    expect(airline.state.cash).toBe(done.body.cash);
    expect(airline.revision).toBe(done.body.revision);
    expect((await call("GET", "", dad)).body.airline).toBeNull();
    expect((await play(id, 1, [{ do: "pass", months: 1 }], dad)).status).toBe(404);
  });

  it("keeps the name of a cabin that is rented or changed", async () => {
    await open();
    const { id, revision } = await start();
    const done = await play(id, revision, [{ do: "rent", model: "ax180~32-10r-110", name: "Best: London" }, { do: "refit", model: "ax180~32-10r-110", cabin: "32-15r-111", count: 1, name: "Best: Rome" }]);
    expect(done.status).toBe(200);
    expect((await call("GET", "")).body.airline.state.cabins).toEqual([{ name: "Best: London", code: "32-10r-110" }, { name: "Best: Rome", code: "32-15r-111" }]);
  });

  it("opens the routes that suit an idle aircraft", async () => {
    await open();
    const { id, revision } = await start();
    expect((await play(id, revision, [{ do: "rent", model: "ax180" }, { do: "fillIdle", model: "ax180" }])).status).toBe(200);
    expect((await call("GET", "")).body.airline.state.routes.length).toBeGreaterThan(0);
  });

  it("opens a second base, flies from it and keeps it", async () => {
    await open();
    const { id, revision } = await start();
    const routes = ["lhr", "par", "ber", "fco", "mad"].map((to) => ({ do: "plan", to, model: "ax180", flights: 2, price: 1 }));
    const done = await play(id, revision, [...months(12), { do: "rent", model: "ax180" }, ...routes, { do: "base", city: "bcn" }, { do: "plan", to: "lhr", from: "bcn", model: "ax180", flights: 2, price: 1 }]);
    expect(done.status).toBe(200);
    const { airline } = (await call("GET", "")).body;
    expect(airline.state.base).toBe("bcn");
    expect(airline.state.routes.map(({ to, from }: { to: string; from?: string }) => [to, from ?? null])).toContainEqual(["lhr", "bcn"]);
    const closed = await play(id, airline.revision, [{ do: "drop", to: "lhr", from: "bcn" }, { do: "leaveBase", city: "bcn" }]);
    expect(closed.status).toBe(200);
    expect((await call("GET", "")).body.airline.state).toMatchObject({ base: null });
  });

  it("knows schools and shares for crews, and which of them exist", async () => {
    await open();
    const { id, revision } = (await call("POST", "/airline", mum, WARSAW)).body;
    for (const decision of [{ do: "school", kind: "magic", open: true }, { do: "owners", level: 3 }]) expect((await play(id, revision, [decision])).status).toBe(400);
    for (const decision of [{ do: "school", kind: "pilots", open: true }, { do: "owners", level: 2 }]) expect((await play(id, revision, [decision])).status).toBe(409);
  });

  it("starts an airline in 1960 with the aircraft of 1960, and in no other year", async () => {
    await open();
    expect((await call("POST", "/airline", mum, { ...WARSAW, choice: { ...WARSAW.choice, year: 1961 } })).status).toBe(400);
    const { id, revision, state } = (await call("POST", "/airline", mum, { ...WARSAW, choice: { ...WARSAW.choice, year: 1960 } })).body;
    expect(state.began).toBe(1960);
    expect((await play(id, revision, [{ do: "rent", model: "ax180" }])).status).toBe(409);
    expect((await play(id, revision, [{ do: "rent", model: "pr98t" }, ...months(12)])).status).toBe(200);
    expect((await call("GET", "")).body.airline.state).toMatchObject({ began: 1960, month: 12 });
    await start(dad);
    expect((await call("GET", "/family")).body.airlines.map(({ began }: { began: number }) => began).sort()).toEqual([1960, 2026]);
  });

  it("sells used aircraft once each, and plays a whole year", async () => {
    await open();
    const { id, revision, state } = (await call("POST", "/airline", mum, WARSAW)).body;
    const offer = usedNow(state, placeOf("waw")!.runway).sort((one, two) => one.price - two.price)[0]!;
    const bought = await play(id, revision, Array.from({ length: offer.count }, () => ({ do: "used", key: offer.key })));
    expect(bought.status).toBe(200);
    expect((await play(id, bought.body.revision, [{ do: "used", key: offer.key }])).status).toBe(409);
    expect((await play(id, bought.body.revision, [{ do: "used", key: "nonsense" }])).status).toBe(400);
    expect((await play(id, bought.body.revision, [{ do: "pass", months: 12 }])).status).toBe(409);
    expect((await play(id, bought.body.revision, [{ do: "pass", months: 12, through: true }])).body.month).toBeGreaterThan(3);
    const { airline } = (await call("GET", "")).body;
    expect(airline.state.fleet).toMatchObject([{ model: offer.model, owned: offer.count }]);
  });

  it("rents aircraft with a cabin, changes it and keeps cabins by name", async () => {
    await open();
    const { id, revision } = await start();
    const done = await play(id, revision, [{ do: "saveCabin", name: "Sun", code: "28-0r-000" }, { do: "rent", model: "ax180~28-0r-000", count: 2 }, { do: "refit", model: "ax180~28-0r-000", cabin: null, count: 1 }]);
    expect(done.status).toBe(200);
    const { airline } = (await call("GET", "")).body;
    expect(airline.state.cabins).toEqual([{ name: "Sun", code: "28-0r-000" }]);
    expect(airline.state.fleet.map(({ model, rented }: { model: string; rented: number }) => [model, rented]).sort()).toEqual([["ax180", 1], ["ax180~28-0r-000", 1]]);
    expect((await play(id, airline.revision, [{ do: "rent", model: "ax180~nonsense" }])).status).not.toBe(200);
  });

  it("keeps the colours of the seats", async () => {
    await open();
    const { id, revision } = await start();
    const look = { own: false, fabric: "#6b1730", accent: "#d4af37", shell: "sand", logo: false };
    expect((await play(id, revision, [{ do: "seatLook", of: ["economy"], look }])).status).toBe(200);
    expect((await call("GET", "")).body.airline.state.seats).toEqual({ economy: look });
    expect((await play(id, revision + 1, [{ do: "seatLook", of: ["economy"], look: { ...look, fabric: "url(x)" } }])).status).toBe(400);
  });

  it("refuses an old revision, nonsense, and all of a batch when one part is refused", async () => {
    await open();
    const { id } = await start();
    expect((await play(id, 0, [{ do: "rent", model: "sb106" }])).status).toBe(200);
    expect((await play(id, 0, [{ do: "rent", model: "sb106" }])).status).toBe(409);
    expect((await play(id, 1, [{ do: "pass", months: 1 }, { do: "buy", model: "nothing" }])).status).toBe(409);
    expect((await play(id, 1, [{ do: "cheat", cash: 1e9 }])).status).toBe(400);
    expect((await play(id, 1, [{ do: "develop", design: 4, part: 2 }])).status).toBe(400);
    const { airline } = (await call("GET", "")).body;
    expect([airline.revision, airline.state.month]).toEqual([1, 0]);
    expect((await call("POST", "/airline", dad, { ...WARSAW, choice: { ...WARSAW.choice, city: "par" } })).status).toBe(400);
    expect((await call("POST", "/airline", dad, { ...WARSAW, paint: { ...paint, tail: "url(x)" } })).status).toBe(400);
  });

  it("uses each member's own lists, and only theirs", async () => {
    await open();
    const mine = writeAircraft([{ ...STANDARD[0]!, id: "mine", name: "Mine", maker: "Me" }]);
    expect((await call("PUT", "/lists", mum, { aircraft: "name\nx", airlines: null })).status).toBe(400);
    expect((await call("PUT", "/lists", mum, { aircraft: mine, airlines: null })).status).toBe(200);
    const { id } = await start();
    const other = await start(dad);
    expect((await play(id, 0, [{ do: "rent", model: "sb106" }])).status).toBe(409);
    expect((await play(id, 0, [{ do: "rent", model: "mine" }])).status).toBe(200);
    expect((await play(other.id, 0, [{ do: "rent", model: "mine" }], dad)).status).toBe(409);
    // Back to the game's own list: the aircraft it has keeps flying.
    const back = await call("PUT", "/lists", mum, { aircraft: null, airlines: null });
    expect(back.body.airline.state.fleet[0].model).toBe("mine");
    expect(back.body.airline.revision).toBe(2);
    expect((await play(id, 2, [{ do: "pass", months: 1 }])).status).toBe(200);
    const { airlines } = (await call("GET", "/family", dad)).body;
    expect(airlines.map((each: { owner: { id: string }; ownLists: boolean }) => [each.owner.id, each.ownLists]).sort()).toEqual([["dad", false], ["mum", true]]);
  });

  it("shares lists in the family's library, and lets only their owner or an admin delete them", async () => {
    await open();
    const list = (name: string) => writeAircraft([{ ...STANDARD[0]!, id: "mine", name, maker: "Me" }]);
    const add = (name: string, table: string, headers = mum) => call("POST", "/library", headers, { kind: "aircraft", name, list: table });
    expect((await add("Bad", "name\nx")).status).toBe(400);
    expect((await add(" ", list("Lark"))).status).toBe(400);
    const { status, body: { id } } = await add("Birds", list("Lark"));
    expect(status).toBe(201);
    const seen = async (headers = dad) => (await call("GET", "/library", headers)).body;
    expect(await seen()).toEqual([{ id, kind: "aircraft", name: "Birds", count: 1, owner: { id: "mum", name: "mum" }, using: false, mayDelete: false }]);
    // Another member plays with it: a copy, which stays when the list goes.
    const { body: { list: table } } = await call("GET", `/library/${id}`, dad);
    expect((await call("PUT", "/lists", dad, { aircraft: table, airlines: null })).status).toBe(200);
    expect((await seen())[0].using).toBe(true);
    expect((await seen(mum))[0]).toMatchObject({ using: false, mayDelete: true });
    // The same name again replaces one's own, never another's.
    expect((await add("Birds", list("Finch"))).body.id).toBe(id);
    expect((await add("Birds", list("Robin"), dad)).body.id).not.toBe(id);
    expect(await seen()).toHaveLength(2);
    expect((await call("DELETE", `/library/${id}`, dad)).status).toBe(403);
    expect((await call("DELETE", `/library/${id}`, as("gran", "admin"))).status).toBe(200);
    expect((await call("GET", `/library/${id}`)).status).toBe(404);
    expect((await call("GET", "", dad)).body.lists.aircraft).toBe(table);
    for (let at = 0; at < 20; at += 1) expect((await add(`List ${at}`, list("Lark"))).status).toBe(201);
    expect((await add("One more", list("Lark"))).status).toBe(409);
    expect((await call("GET", "/library", as("guest_1", "guest"))).status).toBe(403);
  });

  it("shares names of engines, and keeps them when an older page sends the rest", async () => {
    await open();
    const table = writeEngines(standardEngines().map((engine) => ({ ...engine, maker: "New Works" })));
    expect((await call("POST", "/library", mum, { kind: "engines", name: "Engines", list: "id,name\nzz,X" })).status).toBe(400);
    expect((await call("POST", "/library", mum, { kind: "engines", name: "Engines", list: table })).status).toBe(201);
    expect((await call("PUT", "/lists", dad, { aircraft: null, airlines: null, engines: table })).body.lists.engines).toBe(table);
    expect((await call("GET", "/library", dad)).body).toMatchObject([{ kind: "engines", count: standardEngines().length, using: true }]);
    expect((await call("PUT", "/lists", dad, { aircraft: null, airlines: null })).body.lists.engines).toBe(table);
    expect((await call("PUT", "/lists", dad, { aircraft: null, airlines: null, engines: null })).body.lists.engines).toBe(null);
  });

  it("keeps designs by name, made sound", async () => {
    await open();
    const first = await call("POST", "/designs", mum, { ...TEMPLATES.narrow, name: "Lark", length: 9999, extra: "x" });
    expect(first.body.design.length).toBe(80);
    expect(first.body.design.extra).toBeUndefined();
    expect((await call("POST", "/designs", mum, { ...TEMPLATES.wide, name: "Lark" })).body).toMatchObject({ id: first.body.id, again: true });
    expect((await call("GET", "")).body.designs).toHaveLength(1);
    expect((await call("DELETE", `/designs/${first.body.id}`, dad)).status).toBe(404);
    expect((await call("DELETE", `/designs/${first.body.id}`)).status).toBe(200);
  });

  it("scores briefs itself, keeps the best, and shows the family", async () => {
    await open();
    const brief = BRIEFS[0]!;
    const design = (answers as unknown as Record<string, object>)[brief.id]!;
    const best = await call("POST", `/briefs/${brief.id}`, mum, { ...design, score: 9999 });
    expect(best.status).toBe(200);
    expect(best.body.before).toBeNull();
    expect(best.body.score).toBeGreaterThan(90);
    expect(best.body.score).toBeLessThanOrEqual(105);
    expect((await call("POST", `/briefs/${brief.id}`, dad, forBrief(brief, TEMPLATES.jumbo))).status).toBe(409);
    expect((await call("GET", "/family", dad)).body.briefs).toEqual([{ brief: brief.id, score: best.body.score, owner: { id: "mum", name: "mum" } }]);
  });

  it("remembers what each year ended with, also after the airline is closed", async () => {
    await open();
    const { id } = await start();
    const { id: short } = await start(dad);
    expect((await play(id, 0, months(13))).body.month).toBe(13);
    expect((await call("DELETE", `/airline/${id}`)).status).toBe(200);
    expect((await call("DELETE", `/airline/${short}`, dad)).status).toBe(200);
    const { airlines } = (await call("GET", "/family")).body;
    expect(airlines).toHaveLength(1);
    expect(airlines[0]).toMatchObject({ name: "Blue Heron", ended: true, month: 13, country: "pl", city: "waw" });
    expect(Object.keys(airlines[0].years)).toEqual(["1"]);
    expect((await call("GET", "")).body.airline).toBeNull();
    expect((await start()).revision).toBe(0);
  });

  it("keeps several airlines, each where it was left and with its own lists", async () => {
    await open();
    const first = await start();
    expect((await play(first.id, 0, months(2))).status).toBe(200);
    const mine = writeAircraft([{ ...STANDARD[0]!, id: "mine", name: "Mine", maker: "Me" }]);
    expect((await call("PUT", "/open", mum, { id: null })).body.airline).toBeNull();
    expect((await call("PUT", "/lists", mum, { aircraft: mine, airlines: null })).status).toBe(200);
    const second = await start();
    expect((await play(second.id, 0, [{ do: "rent", model: "mine" }])).status).toBe(200);
    const { body } = await call("GET", "");
    expect(body.airline.id).toBe(second.id);
    expect(body.airlines.map(({ id, month, playing, ownLists }: Record<string, unknown>) => [id, month, playing, ownLists])).toEqual([[second.id, 0, true, true], [first.id, 2, false, false]]);
    // The first one is where it was, with the game's own aircraft.
    const back = (await call("PUT", "/open", mum, { id: first.id })).body;
    expect([back.airline.id, back.airline.state.month, back.lists.aircraft]).toEqual([first.id, 2, null]);
    expect((await play(first.id, 1, [{ do: "rent", model: "mine" }])).status).toBe(409);
    expect((await play(first.id, 1, [{ do: "rent", model: "sb106" }])).status).toBe(200);
    // A decision that was on its way still reaches the one put aside.
    expect((await play(second.id, 1, [{ do: "pass", months: 1 }])).status).toBe(200);
    expect((await call("PUT", "/open", dad, { id: first.id })).status).toBe(404);
    expect((await call("DELETE", `/airline/${second.id}`, dad)).status).toBe(404);
    expect((await call("DELETE", `/airline/${second.id}`)).status).toBe(200);
    expect((await call("GET", "")).body.airline.id).toBe(first.id);
    for (let at = 1; at < 6; at += 1) await start();
    expect((await call("POST", "/airline", mum, WARSAW)).status).toBe(409);
  });

  it("gives an airline another name and colours, and the game goes on", async () => {
    await open();
    const { id } = await start();
    const look = { name: " Red Kite ", paint: { base: "#f6c928", accent: "#d32f3a", tail: "#22252f", belly: "#f7f9fa" } };
    expect((await call("PUT", `/airline/${id}/look`, dad, look)).status).toBe(404);
    expect((await call("PUT", `/airline/${id}/look`, mum, { ...look, name: " " })).status).toBe(400);
    expect((await call("PUT", `/airline/${id}/look`, mum, { ...look, paint: { ...look.paint, tail: "red" } })).status).toBe(400);
    expect((await call("PUT", `/airline/${id}/look`, mum, look)).status).toBe(200);
    // Decisions sent before the answer came still fit.
    expect((await play(id, 0, months(1))).status).toBe(200);
    const { airline, airlines } = (await call("GET", "")).body;
    expect(airline).toMatchObject({ name: "Red Kite", paint: look.paint, revision: 1, state: { month: 1 } });
    expect(airlines[0]).toMatchObject({ name: "Red Kite", tail: "#22252f", accent: "#d32f3a" });
  });

  it("starts an airline over: same name, city and lists, from the first day", async () => {
    await open();
    const mine = writeAircraft([{ ...STANDARD[0]!, id: "mine", name: "Mine", maker: "Me" }]);
    await call("PUT", "/lists", mum, { aircraft: mine, airlines: null });
    const { id } = await start();
    expect((await play(id, 0, months(13))).status).toBe(200);
    expect((await call("POST", `/airline/${id}/restart`, dad)).status).toBe(404);
    const { airline, airlines, lists } = (await call("POST", `/airline/${id}/restart`)).body;
    expect(airline).toMatchObject({ name: "Blue Heron", choice: WARSAW.choice, revision: 0, state: { month: 0, fleet: [] } });
    expect(airlines).toHaveLength(1);
    expect(lists.aircraft).toBe(mine);
    // What it reached before stays in the family's comparison.
    expect((await call("GET", "/family")).body.airlines.map(({ month, ended }: Record<string, unknown>) => [month, ended]).sort()).toEqual([[0, false], [13, true]]);
  });

  it("is for members only", async () => {
    await open();
    expect((await call("GET", "", as("guest_1", "guest"))).status).toBe(403);
  });
});
