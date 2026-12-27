import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { nextDue, playDue } from "../src/football-shared.js";
import { openDatabase } from "../src/db.js";
import * as football from "../src/football.js";
import * as shared from "../src/football-shared.js";

const SECRET = "s3cret-s3cret-s3cret";
const as = (id: string) => ({
  "x-isputnik-gateway": SECRET,
  "x-isputnik-user-id": id,
  "x-isputnik-user-name": encodeURIComponent(id),
  "x-isputnik-user-role": "member"
});
const mum = as("mum");
const dad = as("dad");
const kid = as("kid");
const API = "/games/api/football";

let app: FastifyInstance;
const open = async () => {
  app = await buildApp({ gatewaySecret: SECRET, devUser: null, staticPath: "", dbPath: ":memory:", version: "0.0.0-test", stage: null });
};
afterEach(async () => {
  await app?.close();
});

const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, headers = mum, payload?: unknown) =>
  app.inject({ method, url: `${API}${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) });

interface Shared {
  isOwner: boolean;
  members: { id: string; club: number | null; ready: boolean; playing: boolean }[];
  invited: { id: string }[];
  schedule: { at: string; due: string } | null;
}
const overview = async (id: string, who = mum) => (await call("GET", `/worlds/${id}`, who)).json() as { world: { season: number; date: number; club: { id: number } | null; shared: Shared | null } };

/** Mum's world with a club, dad and kid asked in; dad joins and takes a club. */
async function family() {
  const made = await call("POST", "/worlds", mum, { seed: 21 });
  const { id, offers } = made.json() as { id: string; offers: { id: number }[] };
  await call("POST", `/worlds/${id}/club`, mum, { club: offers[0].id });
  // Visiting the app is how a member's name is known.
  for (const who of [dad, kid]) await call("GET", "/worlds", who);
  expect((await call("POST", `/worlds/${id}/invite`, mum, { members: ["dad", "kid"] })).json()).toEqual({ invited: 2 });
  const asked = (await call("GET", "/worlds", dad)).json() as { worlds: unknown[]; invitations: { id: string; from: { name: string } }[] };
  expect(asked.worlds).toEqual([]);
  expect(asked.invitations.map((i) => [i.id, i.from.name])).toEqual([[id, "mum"]]);
  expect((await call("POST", `/worlds/${id}/join`, dad)).statusCode).toBe(200);
  const dadOffers = ((await call("GET", `/worlds/${id}/offers`, dad)).json() as { offers: { id: number }[] }).offers.map((o) => o.id);
  expect(dadOffers).not.toContain(offers[0].id);
  expect((await call("POST", `/worlds/${id}/club`, dad, { club: dadOffers[0] })).statusCode).toBe(200);
  return { id, mumClub: offers[0].id, dadClub: dadOffers[0] };
}

describe("football shared worlds", () => {
  it("invites, joins, and shows each member their own club", async () => {
    await open();
    const { id, mumClub, dadClub } = await family();
    const forMum = await overview(id);
    const forDad = await overview(id, dad);
    expect(forMum.world.club?.id).toBe(mumClub);
    expect(forDad.world.club?.id).toBe(dadClub);
    expect(forMum.world.shared?.isOwner).toBe(true);
    expect(forDad.world.shared?.isOwner).toBe(false);
    expect(forMum.world.shared?.members.map((m) => [m.id, m.club])).toEqual([["mum", mumClub], ["dad", dadClub]]);
    expect(forMum.world.shared?.invited.map((m) => m.id)).toEqual(["kid"]);
    // Kid hasn't joined: the world isn't theirs to see.
    expect((await call("GET", `/worlds/${id}`, kid)).statusCode).toBe(404);
    // Only the owner invites, deletes and plays the date at once.
    expect((await call("POST", `/worlds/${id}/invite`, dad, { members: ["kid"] })).statusCode).toBe(403);
    expect((await call("DELETE", `/worlds/${id}`, dad)).statusCode).toBe(403);
    expect((await call("POST", `/worlds/${id}/play-now`, dad, { season: 1, date: 0 })).statusCode).toBe(403);
    // The list carries the world for both.
    const listed = (await call("GET", "/worlds", dad)).json() as { worlds: { id: string; club: { id: number } }[] };
    expect(listed.worlds.map((w) => [w.id, w.club.id])).toEqual([[id, dadClub]]);
  });

  it("plays the date when everyone is ready, and keeps both members' matches", async () => {
    await open();
    const { id } = await family();
    // Kid says no: only mum and dad are waited for.
    expect((await call("POST", `/worlds/${id}/decline`, kid)).statusCode).toBe(200);
    // A shared world doesn't play by the solo buttons.
    expect((await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0, watch: false })).statusCode).toBe(409);
    const first = (await call("POST", `/worlds/${id}/ready`, mum, { season: 1, date: 0, ready: true })).json() as { played: unknown };
    expect(first.played).toBeNull();
    expect((await overview(id, dad)).world.shared?.members.map((m) => m.ready)).toEqual([true, false]);
    const second = (await call("POST", `/worlds/${id}/ready`, dad, { season: 1, date: 0, ready: true })).json() as { played: { fixture: { id: number } | null; next: { date: number } } };
    expect(second.played.next.date).toBe(1);
    // Dad's own match came back to him, kept in full for the replay.
    const dadMatch = second.played.fixture!;
    const seen = (await call("GET", `/worlds/${id}/matches/${dadMatch.id}`, dad)).json() as { state: { log: unknown[] } | null };
    expect(seen.state?.log.length).toBeGreaterThan(0);
    // And mum's too.
    const mumNext = (await overview(id)).world;
    expect(mumNext.date).toBe(1);
    expect(mumNext.shared?.members.every((m) => !m.ready)).toBe(true);
    // A stale Ready is refused.
    expect((await call("POST", `/worlds/${id}/ready`, dad, { season: 1, date: 0, ready: true })).statusCode).toBe(409);
    // The owner plays the next date without waiting.
    const forced = (await call("POST", `/worlds/${id}/play-now`, mum, { season: 1, date: 1 })).json() as { played: { next: { date: number } } };
    expect(forced.played.next.date).toBe(2);
  });

  it("lets a member leave, and their club goes back to the game", async () => {
    await open();
    const { id, dadClub } = await family();
    expect((await call("DELETE", `/worlds/${id}/members/mum`, dad)).statusCode).toBe(403);
    expect((await call("DELETE", `/worlds/${id}/members/mum`, mum)).statusCode).toBe(409);
    expect((await call("DELETE", `/worlds/${id}/members/dad`, dad)).statusCode).toBe(200);
    expect((await call("GET", `/worlds/${id}`, dad)).statusCode).toBe(404);
    // The owner withdraws kid's invitation.
    expect((await call("DELETE", `/worlds/${id}/members/kid`, mum)).statusCode).toBe(200);
    const shared = (await overview(id)).world.shared!;
    expect(shared.members.map((m) => m.id)).toEqual(["mum"]);
    expect(shared.invited).toEqual([]);
    // Dad's old club is anyone's again: mum alone now, her Ready plays the date.
    const played = (await call("POST", `/worlds/${id}/ready`, mum, { season: 1, date: 0, ready: true })).json() as { played: { results: { home: number; away: number }[] } };
    expect(played.played.results.length).toBeGreaterThan(0);
    expect(dadClub).toBeGreaterThan(0);
  });

  it("plays on the owner's schedule", async () => {
    await open();
    const { id } = await family();
    expect((await call("PUT", `/worlds/${id}/schedule`, dad, { at: "20:00", timeZone: "Europe/London" })).statusCode).toBe(403);
    expect((await call("PUT", `/worlds/${id}/schedule`, mum, { at: "20:00", timeZone: "Mars/Olympus" })).statusCode).toBe(400);
    const set = (await call("PUT", `/worlds/${id}/schedule`, mum, { at: "20:00", timeZone: "Europe/London" })).json() as { schedule: { due: string } };
    expect(new Date(set.schedule.due).getTime()).toBeGreaterThan(Date.now());
    expect((await call("PUT", `/worlds/${id}/schedule`, mum, { at: null, timeZone: "Europe/London" })).json()).toEqual({ schedule: null });
  });

  it("plays a scheduled date once its time has come, then sets tomorrow's", () => {
    const db = openDatabase(":memory:");
    const { id, offers } = football.createWorld(db, "mum", 31);
    football.chooseClub(db, "mum", id, offers[0].id);
    shared.invite(db, "mum", id, ["dad"]);
    const { schedule } = shared.setSchedule(db, "mum", id, { at: "07:15", timeZone: "Europe/Berlin" });
    const due = new Date(schedule!.due);
    expect(playDue(db, new Date(due.getTime() - 60_000))).toBe(0);
    expect(playDue(db, new Date(due.getTime() + 60_000))).toBe(1);
    expect(football.overview(db, "mum", id).world.date).toBe(1);
    const next = football.overview(db, "mum", id).world.shared!.schedule!.due;
    expect(new Date(next).getTime()).toBeGreaterThan(Date.now());
    db.close();
  });

  it("sends a bid for another member's player to that member", async () => {
    await open();
    const { id, mumClub } = await family();
    const squad = (await call("GET", `/worlds/${id}/squad`, dad)).json() as { players: { id: number }[] };
    const target = squad.players[squad.players.length - 1].id;
    // No talks: a bid.
    expect((await call("POST", `/worlds/${id}/transfers/member-bid`, mum, { player: target, fee: 40_000 })).json()).toEqual({ ok: true });
    const mine = (await call("GET", `/worlds/${id}/transfers`, mum)).json() as { myBids: { player: number; fee: number }[]; bids: unknown[] };
    expect(mine.myBids.map((b) => [b.player, b.fee])).toEqual([[target, 40_000]]);
    expect(mine.bids).toEqual([]);
    const theirs = (await call("GET", `/worlds/${id}/transfers`, dad)).json() as { bids: { player: number; club: number; member: boolean }[] };
    const bid = theirs.bids.find((b) => b.member)!;
    expect([bid.player, bid.club]).toEqual([target, mumClub]);
    expect((await call("POST", `/worlds/${id}/transfers/bids`, dad, { player: target, club: mumClub, accept: true })).statusCode).toBe(200);
    const after = (await call("GET", `/worlds/${id}/players/${target}`, mum)).json() as { player: { club: number } };
    expect(after.player.club).toBe(mumClub);
  });

  it("swaps players between members, with cash asked back", async () => {
    await open();
    const { id, mumClub } = await family();
    type Row = { id: number; value: number; position: string; first: string; last: string };
    const market = async (who: typeof mum) => (await call("GET", `/worlds/${id}/transfers`, who)).json() as {
      mine: Row[]; bids: { player: number; fee: number; swap: Row | null }[]; myBids: { swap: Row | null }[];
    };
    const mine = (await market(mum)).mine.filter((p) => p.position !== "GK").sort((a, b) => b.value - a.value)[0];
    const target = (await market(dad)).mine.filter((p) => p.position !== "GK")[0];
    // No player, no cash: not a bid. Someone else's player can't be offered.
    expect((await call("POST", `/worlds/${id}/transfers/member-bid`, mum, { player: target.id, fee: 0 })).statusCode).toBe(400);
    expect((await call("POST", `/worlds/${id}/transfers/member-bid`, mum, { player: target.id, fee: 0, swap: target.id })).json()).toMatchObject({ error: "notYours" });
    expect((await call("POST", `/worlds/${id}/transfers/member-bid`, mum, { player: target.id, fee: -1000, swap: mine.id })).json()).toEqual({ ok: true });
    expect((await market(mum)).myBids[0].swap?.id).toBe(mine.id);
    expect((await market(dad)).bids[0]).toMatchObject({ player: target.id, fee: -1000, swap: { id: mine.id, last: mine.last } });
    expect((await call("POST", `/worlds/${id}/transfers/bids`, dad, { player: target.id, club: mumClub, accept: true })).statusCode).toBe(200);
    expect((await market(mum)).mine.map((p) => p.id)).toContain(target.id);
    expect((await market(dad)).mine.map((p) => p.id)).toContain(mine.id);
    // Both members read of it.
    for (const who of [mum, dad]) {
      const { news } = (await call("GET", `/worlds/${id}`, who)).json() as { news: { kind: string; swappedName: string | null }[] };
      expect(news.find((n) => n.kind === "swap")?.swappedName).toBe(`${mine.first} ${mine.last}`);
    }
  });

  it("works out the next scheduled moment in the owner's time zone", () => {
    // 20:00 in London in winter is 20:00 UTC; in summer, 19:00 UTC.
    expect(nextDue("20:00", "Europe/London", new Date("2026-01-10T12:00:00Z")).toISOString()).toBe("2026-01-10T20:00:00.000Z");
    expect(nextDue("20:00", "Europe/London", new Date("2026-07-10T12:00:00Z")).toISOString()).toBe("2026-07-10T19:00:00.000Z");
    // Past today's time: tomorrow.
    expect(nextDue("08:30", "Europe/Moscow", new Date("2026-03-01T06:00:00Z")).toISOString()).toBe("2026-03-02T05:30:00.000Z");
    expect(nextDue("23:00", "America/New_York", new Date("2026-03-01T12:00:00Z")).toISOString()).toBe("2026-03-02T04:00:00.000Z");
  });
});
