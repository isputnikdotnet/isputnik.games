import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";

const SECRET = "s3cret-s3cret-s3cret";
const as = (id: string, role: "admin" | "member" = "member") => ({
  "x-isputnik-gateway": SECRET,
  "x-isputnik-user-id": id,
  "x-isputnik-user-name": encodeURIComponent(id),
  "x-isputnik-user-role": role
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

const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, headers = mum, payload?: unknown) =>
  app.inject({ method, url: `${API}${url}`, headers, ...(payload === undefined ? {} : { payload: payload as object }) });

/** A world with a club taken, and its overview. */
async function career(seed = 5) {
  const made = await call("POST", "/worlds", mum, { seed });
  expect(made.statusCode).toBe(201);
  const { id, offers } = made.json() as { id: string; offers: { id: number }[] };
  const chosen = await call("POST", `/worlds/${id}/club`, mum, { club: offers[0].id });
  expect(chosen.statusCode).toBe(200);
  return { id, club: offers[0].id, overview: chosen.json() };
}

// Each case opens its own app on an in-memory database.
describe("football worlds", () => {

  it("creates a world with four Third Division offers, lists it, and keeps it the owner's", async () => {
    await open();
    const made = await call("POST", "/worlds", mum, { seed: 11 });
    const { id, offers } = made.json() as { id: string; offers: { id: number; strength: number }[] };
    expect(offers).toHaveLength(4);
    const listed = (await call("GET", "/worlds")).json() as { worlds: { id: string; club: unknown }[] };
    expect(listed.worlds.map((w) => w.id)).toEqual([id]);
    expect(listed.worlds[0].club).toBeNull();
    // Someone else's world is not there for them.
    expect((await call("GET", `/worlds/${id}`, dad)).statusCode).toBe(404);
    expect((await call("GET", "/worlds", dad)).json()).toEqual({ worlds: [], invitations: [] });
    // Only an offered club can be taken, and only once.
    expect((await call("POST", `/worlds/${id}/club`, mum, { club: 1 })).statusCode).toBe(400);
    expect((await call("POST", `/worlds/${id}/club`, mum, { club: offers[1].id })).statusCode).toBe(200);
    expect((await call("POST", `/worlds/${id}/club`, mum, { club: offers[2].id })).statusCode).toBe(409);
    expect((await call("DELETE", `/worlds/${id}`, mum)).statusCode).toBe(200);
    expect((await call("GET", "/worlds")).json()).toEqual({ worlds: [], invitations: [] });
  });

  it("refuses guests", async () => {
    await open();
    const guest = { ...as("guest_abc123def456"), "x-isputnik-user-role": "guest", "x-isputnik-guest-match": "m1" };
    expect((await call("GET", "/worlds", guest as typeof mum)).statusCode).toBe(403);
  });

  it("plays a date once: a repeat or a stale page is refused", async () => {
    await open();
    const { id, overview } = await career();
    expect(overview.world).toMatchObject({ season: 1, date: 0 });
    const first = await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0 });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ season: 1, date: 0, next: { season: 1, date: 1 }, paused: null });
    const again = await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0 });
    expect(again.statusCode).toBe(409);
    const after = (await call("GET", `/worlds/${id}`)).json() as { world: { date: number }; recent: unknown[] };
    expect(after.world.date).toBe(1);
  });

  it("makes a world from a member's roster, and refuses a bad one", async () => {
    await open();
    const shape = ["GK", "GK", "CB", "CB", "CB", "FB", "FB", "DM", "CM", "CM", "WM", "WM", "AM", "W", "W", "ST", "ST", "ST"];
    const players = Array.from({ length: 40 }, (_, i) => ({ first: "Firstname", last: `Lastname${i}`, position: shape[i % shape.length], age: 18 + (i % 20), level: 5 + (i % 10), nationality: "ENG" }));
    // A full file, past the usual body limit: 92 clubs of 40 players.
    const clubs = Array.from({ length: 92 }, (_, i) => ({ name: `Imported Club ${i + 1}`, ground: { en: `Ground ${i + 1}`, ru: `Стадион ${i + 1}` }, colours: ["#123456", "#abcdef"], players }));
    const roster = { format: "football-dynasty-roster", version: 1, clubs };
    expect(JSON.stringify(roster).length).toBeGreaterThan(16 * 1024);
    const made = await call("POST", "/worlds", mum, { seed: 4, roster });
    expect(made.statusCode).toBe(201);
    const { id, offers } = made.json() as { id: string; offers: { id: number; name: { en: string } }[] };
    expect(offers[0].name.en).toMatch(/^Imported Club \d+$/);
    const table = (await call("GET", `/worlds/${id}/competitions`)).json() as { clubs: { id: number; name: { en: string } }[] };
    expect(table.clubs.every((c) => c.name.en.startsWith("Imported Club"))).toBe(true);
    // A version 2 file names itself on the careers list.
    const named = await call("POST", "/worlds", mum, { roster: { format: "football-dynasty-roster", version: 2, name: "English Football Database", season: "2025/26", clubs: [{ name: "Riverside Albion", reputation: 80, stadium: { capacity: 32000 } }] } });
    expect(named.statusCode).toBe(201);
    const listed = (await call("GET", "/worlds")).json() as { worlds: { id: string; roster: { name: string } | null }[] };
    expect(listed.worlds.find((w) => w.id === (named.json() as { id: string }).id)!.roster).toEqual({ name: "English Football Database", season: "2025/26" });
    expect(listed.worlds.find((w) => w.id === id)!.roster).toBeNull();
    const bad = await call("POST", "/worlds", mum, { roster: { format: "football-dynasty-roster", version: 1, clubs: [{ name: "" }] } });
    expect(bad.statusCode).toBe(400);
    expect((bad.json() as { error: string }).error).toContain("clubs[0].name");
  });

  it("lets a member watch a world without a club, and take one later", async () => {
    await open();
    const made = (await call("POST", "/worlds", mum, { seed: 8 })).json() as { id: string; offers: { id: number }[] };
    const id = made.id;
    // Nothing plays before the member chooses a club or to watch.
    expect((await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0 })).statusCode).toBe(409);
    const watching = (await call("POST", `/worlds/${id}/observe`)).json() as { world: { observer: boolean }; club: null; next: { id: number; date: number } };
    expect(watching.world.observer).toBe(true);
    expect(watching.club).toBeNull();
    expect(watching.next.date).toBe(0);
    // The match of the day is kept to be watched.
    const played = (await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0 })).json() as { featured: number; paused: null; next: { date: number } };
    expect(played.featured).toBe(watching.next.id);
    expect(played.paused).toBeNull();
    const shown = (await call("GET", `/worlds/${id}/matches/${played.featured}`)).json() as { state: { phase: string }; fixture: { score: number[] } };
    expect(shown.state.phase).toBe("finished");
    expect(shown.fixture.score).toHaveLength(2);
    const ran = (await call("POST", `/worlds/${id}/play-to`, mum, { season: 1, date: 1, until: 5 })).json() as { played: number };
    expect(ran.played).toBe(5);
    const list = (await call("GET", `/worlds/${id}/fixtures`)).json() as { fixtures: { id: number; date: number; score: number[] | null }[] };
    // Six played, one to come.
    expect(list.fixtures.filter((f) => f.score)).toHaveLength(6);
    expect(list.fixtures.filter((f) => !f.score)).toHaveLength(1);
    expect(new Set(list.fixtures.map((f) => f.date)).size).toBe(7);
    // Taking a club ends watching.
    const taken = (await call("POST", `/worlds/${id}/club`, mum, { club: made.offers[0].id })).json() as { world: { observer: boolean }; club: { id: number } };
    expect(taken.world.observer).toBe(false);
    expect(taken.club.id).toBe(made.offers[0].id);
    expect((await call("POST", `/worlds/${id}/observe`)).statusCode).toBe(409);
  });

  it("stops the member's match at half-time and finishes it with their changes", async () => {
    await open();
    const { id } = await career(6);
    const played = await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0, watch: true });
    const body = played.json() as { paused: number; next: { date: number } };
    expect(body.paused).toBeGreaterThan(0);
    expect(body.next.date).toBe(0);
    // Nothing else plays while it waits.
    expect((await call("POST", `/worlds/${id}/play`, mum, { season: 1, date: 0 })).statusCode).toBe(409);
    const half = (await call("GET", `/worlds/${id}/matches/${body.paused}`)).json() as {
      halftime: boolean;
      state: { phase: string; sides: { club: number; slots: number[]; bench: number[] }[] };
      people: Record<string, unknown>;
    };
    expect(half.halftime).toBe(true);
    expect(half.state.phase).toBe("halftime");
    expect(Object.keys(half.people).length).toBeGreaterThanOrEqual(22);
    // A change during the first half: the match from then on is played again.
    const now = (await call("GET", `/worlds/${id}/match-now?step=20`)).json() as { phase: string; sides: { subsLeft: number }[] };
    expect(now.phase).toBe("first");
    expect(now.sides[0].subsLeft).toBe(5);
    const changed = await call("POST", `/worlds/${id}/change`, mum, { season: 1, date: 0, step: 20, changes: { tactics: { pressing: 2 } } });
    expect(changed.json()).toMatchObject({ ok: true, from: 21 });
    expect((await call("POST", `/worlds/${id}/change`, mum, { season: 1, date: 0, step: 5, changes: {} })).statusCode).toBe(409);
    const resumed = await call("POST", `/worlds/${id}/resume`, mum, { season: 1, date: 0, changes: { tactics: { mentality: 2 } } });
    expect(resumed.statusCode).toBe(200);
    expect(resumed.json()).toMatchObject({ paused: body.paused });
    // Played, but open while the member watches: nothing is written yet.
    const watching = (await call("GET", `/worlds/${id}/matches/${body.paused}`)).json() as { halftime: boolean; open: boolean; state: { phase: string }; fixture: { score: unknown } };
    expect(watching).toMatchObject({ halftime: false, open: true, state: { phase: "finished" }, fixture: { score: null } });
    expect((await call("POST", `/worlds/${id}/resume`, mum, { season: 1, date: 0 })).statusCode).toBe(409);
    const finished = await call("POST", `/worlds/${id}/finish`, mum, { season: 1, date: 0 });
    expect(finished.json()).toMatchObject({ paused: null, next: { date: 1 } });
    const full = (await call("GET", `/worlds/${id}/matches/${body.paused}`)).json() as { halftime: boolean; open: boolean; state: { phase: string }; fixture: { score: number[] } };
    expect(full).toMatchObject({ halftime: false, open: false, state: { phase: "finished" } });
    expect(full.fixture.score).toHaveLength(2);
    expect((await call("POST", `/worlds/${id}/finish`, mum, { season: 1, date: 0 })).statusCode).toBe(409);
  });

  it("saves the member's tactics and line-up, refusing players from elsewhere", async () => {
    await open();
    const { id } = await career(7);
    const squad = (await call("GET", `/worlds/${id}/squad`)).json() as {
      players: { id: number }[];
      tactics: Record<string, unknown>;
      lineup: { eleven: number[]; bench: number[] };
    };
    expect(squad.players.length).toBeGreaterThanOrEqual(18);
    const tactics = { ...squad.tactics, formation: "4-3-3", mentality: 1 };
    const saved = await call("PUT", `/worlds/${id}/tactics`, mum, { tactics, lineup: squad.lineup });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ tactics: { formation: "4-3-3", mentality: 1 }, chosen: squad.lineup });
    const stranger = { ...squad.lineup, eleven: [999999, ...squad.lineup.eleven.slice(1)] };
    expect((await call("PUT", `/worlds/${id}/tactics`, mum, { tactics, lineup: stranger })).statusCode).toBe(400);
    const twice = { ...squad.lineup, bench: [squad.lineup.eleven[3]] };
    expect((await call("PUT", `/worlds/${id}/tactics`, mum, { tactics, lineup: twice })).statusCode).toBe(400);
  });

  it("plays to a date, keeps the ledger in step with the cash, and shows the tables", async () => {
    await open();
    const { id } = await career(8);
    const run = await call("POST", `/worlds/${id}/play-to`, mum, { season: 1, date: 0, until: 5 });
    const body = run.json() as { played: number; stop: string | null; overview: { world: { date: number } } };
    expect(body.played).toBeGreaterThanOrEqual(1);
    if (body.stop === "date") expect(body.overview.world.date).toBe(6);
    const money = (await call("GET", `/worlds/${id}/finances`)).json() as { opening: number; cash: number; byKind: { amount: number }[] };
    expect(money.opening + money.byKind.reduce((sum, row) => sum + row.amount, 0)).toBeCloseTo(money.cash, 0);
    // The ground: a project started is paid for, and a second must wait.
    const groundView = (await call("GET", `/worlds/${id}/ground`)).json() as { cash: number; projects: { project: unknown; cost: number }[]; works: unknown };
    expect(groundView.works).toBeNull();
    const cheapest = [...groundView.projects].sort((x, y) => x.cost - y.cost)[0];
    expect((await call("POST", `/worlds/${id}/ground/build`, mum, { project: cheapest.project })).statusCode).toBe(200);
    const building = (await call("GET", `/worlds/${id}/ground`)).json() as { cash: number; works: { cost: number } | null };
    expect(building.works?.cost).toBe(cheapest.cost);
    expect(building.cash).toBe(groundView.cash - cheapest.cost);
    expect((await call("POST", `/worlds/${id}/ground/build`, mum, { project: { kind: "floodlights" } })).json()).toMatchObject({ error: "building" });

    // The board: asking for more, once in each half of the season, and moving money.
    const boardView = (await call("GET", `/worlds/${id}/board`)).json() as { money: { canAsk: boolean; wageBudget: number; transferBudget: number; confidence: number } };
    expect(boardView.money.canAsk).toBe(true);
    const asked = (await call("POST", `/worlds/${id}/board/ask`, mum, { kind: "wages", amount: 100 })).json() as { outcome: string; granted: number };
    expect(["granted", "partly", "refused"]).toContain(asked.outcome);
    expect((await call("POST", `/worlds/${id}/board/ask`, mum, { kind: "transfer", amount: 1000 })).json()).toMatchObject({ error: "askedAlready" });
    const after = (await call("GET", `/worlds/${id}/board`)).json() as { money: { canAsk: boolean; wageBudget: number } };
    expect(after.money).toMatchObject({ canAsk: false, wageBudget: boardView.money.wageBudget + asked.granted });

    // Training: the staff, the regime, and a coach let go.
    const training = (await call("GET", `/worlds/${id}/training`)).json() as { staff: { id: number; dismissCost: number }[]; free: { id: number }[]; training: { focus: string }; academy: { level: number; intake: number; prospects: unknown[] } };
    expect(training.staff).toHaveLength(2);
    // The academy's prospects come each summer; none in a first season.
    expect(training.academy).toMatchObject({ level: 1, intake: 3, prospects: [] });
    expect((await call("POST", `/worlds/${id}/academy/sign`, mum, { player: 1 })).json()).toMatchObject({ error: "notListed" });
    expect(training.free.length).toBeGreaterThan(0);
    expect((await call("PUT", `/worlds/${id}/training`, mum, { focus: "attack", intensity: 2 })).statusCode).toBe(200);
    expect(((await call("GET", `/worlds/${id}/training`)).json() as { training: unknown }).training).toEqual({ focus: "attack", intensity: 2 });
    const gone = (await call("DELETE", `/worlds/${id}/coaches/${training.staff[0].id}`, mum)).json() as { cost: number };
    expect(gone.cost).toBe(training.staff[0].dismissCost);
    const early = await call("POST", `/worlds/${id}/coaches/${training.staff[1].id}/renew`, mum, {});
    expect(early.statusCode).toBe(409);
    expect(early.json()).toMatchObject({ error: "coachNotYet" });

    // Other clubs' players are ranges until scouted.
    const unknown = (await call("GET", `/worlds/${id}/transfers?source=all`)).json() as { scoutCost: number; market: { id: number; levelRange: [number, number] | null }[] };
    const stranger2 = unknown.market.find((row) => row.levelRange !== null)!;
    expect(stranger2).toBeDefined();
    const before = (await call("GET", `/worlds/${id}/players/${stranger2.id}`)).json() as { player: { scouted: boolean; ranges: unknown } };
    expect(before.player).toMatchObject({ scouted: false });
    expect(before.player.ranges).not.toBeNull();
    const report = (await call("POST", `/worlds/${id}/scout`, mum, { player: stranger2.id })).json() as { cost: number; player: { scouted: boolean; ranges: unknown; levelRange: unknown } };
    expect(report.cost).toBe(unknown.scoutCost);
    expect(report.player).toMatchObject({ scouted: true, ranges: null, levelRange: null });
    // Borrowing a spare player until the season ends.
    const list = (await call("GET", `/worlds/${id}/transfers?source=list`)).json() as { market: { id: number; loanRefusal: string | null }[] };
    const spare = list.market.find((row) => row.loanRefusal === null);
    if (spare) {
      expect((await call("POST", `/worlds/${id}/loans/borrow`, mum, { player: spare.id })).statusCode).toBe(200);
      const borrowed = (await call("GET", `/worlds/${id}/transfers`)).json() as { loans: { in: number }; mine: { id: number; loanFrom: number | null }[] };
      expect(borrowed.loans.in).toBe(1);
      expect(borrowed.mine.find((p) => p.id === spare.id)?.loanFrom).not.toBeNull();
      expect((await call("POST", `/worlds/${id}/transfers/release`, mum, { player: spare.id })).json()).toMatchObject({ error: "onLoan" });
    }
    const comps = (await call("GET", `/worlds/${id}/competitions`)).json() as { tables: Record<string, { played: number }[]>; cups: Record<string, { round: string; score: unknown }[]> };
    expect(comps.tables["4"]).toHaveLength(24);
    // Both cups drawn, the League Cup's first round already played by date 5.
    expect(comps.cups.nationalCup.filter((f) => f.round === "r1")).toHaveLength(28);
    const leagueCup = comps.cups.leagueCup.filter((f) => f.round === "r1");
    expect(leagueCup).toHaveLength(28);
    expect(leagueCup.every((f) => f.score)).toBe(true);
    expect(comps.cups.leagueCup.filter((f) => f.round === "r2")).toHaveLength(32);
    const fixtures = (await call("GET", `/worlds/${id}/fixtures`)).json() as { fixtures: { competition: string; score: unknown }[] };
    expect(fixtures.fixtures.filter((f) => f.competition === "league")).toHaveLength(46);
    // A Third Division club starts in both cups' first rounds.
    expect(fixtures.fixtures.filter((f) => f.competition !== "league").length).toBeGreaterThanOrEqual(2);
  });

  it("shows the market, buys a free agent, lists and releases players", async () => {
    await open();
    const { id } = await career(9);
    const view = (await call("GET", `/worlds/${id}/transfers?free=true`)).json() as {
      window: boolean;
      market: { id: number; fee: number; refusal: string | null; club: number | null }[];
      mine: { id: number; listed: number | null; releaseCost: number }[];
      squadSize: number;
    };
    expect(view.window).toBe(true);
    expect(view.market.every((row) => row.club === null && row.fee === 0)).toBe(true);
    const free = view.market.find((row) => row.refusal === null)!;
    expect(free).toBeDefined();
    // A free agent is signed by agreeing his terms: the talks start from the guide and meet his counters.
    const talk = (await call("GET", `/worlds/${id}/talks/${free.id}`)).json() as { guide: number; maxYears: number; blocked: string | null; talk: unknown };
    expect(talk.blocked).toBeNull();
    expect(talk.talk).toBeNull();
    let wage = Math.round(talk.guide * 0.8);
    let answer: { outcome: string; counter?: number } = { outcome: "countered" };
    for (let round = 0; round < 3 && answer.outcome === "countered"; round++) {
      const reply = await call("POST", `/worlds/${id}/talks/terms`, mum, { player: free.id, wage, years: 1 });
      expect(reply.statusCode).toBe(200);
      answer = reply.json();
      if (answer.counter) wage = answer.counter;
    }
    expect(answer.outcome).toBe("accepted");
    // Another club's player: no terms before the fee.
    const all = (await call("GET", `/worlds/${id}/transfers?source=all`)).json() as typeof view;
    const target = all.market.find((row) => row.refusal === null && row.club !== null)!;
    expect((await call("POST", `/worlds/${id}/talks/terms`, mum, { player: target.id, wage: 1000, years: 2 })).json()).toMatchObject({ error: "noFee" });
    const fee = (await call("POST", `/worlds/${id}/talks/fee`, mum, { player: target.id, fee: 1000, sellOn: 0 })).json() as { outcome: string };
    expect(["rejected", "countered"]).toContain(fee.outcome);
    const after = (await call("GET", `/worlds/${id}/transfers`)).json() as typeof view;
    expect(after.squadSize).toBe(view.squadSize + 1);
    expect(after.mine.some((p) => p.id === free.id)).toBe(true);
    // Listing, then taking him off again.
    const mine = after.mine[3];
    expect((await call("PUT", `/worlds/${id}/transfers/listed`, mum, { player: mine.id, price: 120000 })).statusCode).toBe(200);
    const listed = (await call("GET", `/worlds/${id}/transfers`)).json() as typeof view;
    expect(listed.mine.find((p) => p.id === mine.id)!.listed).toBe(120000);
    // Someone else's player can't be listed.
    const stranger = (await call("GET", `/worlds/${id}/transfers?free=false`)).json() as typeof view;
    expect((await call("PUT", `/worlds/${id}/transfers/listed`, mum, { player: stranger.market[0].id, price: 1000 })).json()).toMatchObject({ error: "notYours" });
    // Release, and the cost lands in the ledger.
    const gone = listed.mine[listed.mine.length - 1];
    const released = (await call("POST", `/worlds/${id}/transfers/release`, mum, { player: gone.id })).json() as { cost: number };
    expect(released.cost).toBe(gone.releaseCost);
    const money = (await call("GET", `/worlds/${id}/finances`)).json() as { opening: number; cash: number; byKind: { kind: string; amount: number }[] };
    expect(money.byKind.find((row) => row.kind === "release")?.amount).toBe(-gone.releaseCost);
    expect(money.opening + money.byKind.reduce((sum, row) => sum + row.amount, 0)).toBeCloseTo(money.cash, 0);
  });

  it("shows the board's objective and the member's record, and keeps the job-offer setting", async () => {
    await open();
    const { id, overview } = await career(12);
    expect(overview.club.board).toMatchObject({ warnings: 0, outlook: "start" });
    const view = (await call("GET", `/worlds/${id}/board`)).json() as {
      board: { objective: { kind: string; target: number; season: number }; position: number; clubs: number };
      career: { seasons: unknown[]; dismissals: number };
      offers: unknown[];
      jobOffersOn: boolean;
    };
    expect(view.board.objective.season).toBe(1);
    expect(view.board.objective.target).toBeGreaterThan(0);
    expect(view.board.clubs).toBe(24);
    expect(view.career).toMatchObject({ seasons: [], dismissals: 0 });
    expect(view.offers).toEqual([]);
    expect(view.jobOffersOn).toBe(true);
    expect((await call("PUT", `/worlds/${id}/board/settings`, mum, { jobOffers: false })).statusCode).toBe(200);
    expect(((await call("GET", `/worlds/${id}/board`)).json() as typeof view).jobOffersOn).toBe(false);
    // No offers to take.
    expect((await call("POST", `/worlds/${id}/board/jobs`, mum, { club: 3, accept: true })).statusCode).toBe(400);
    expect((await call("GET", `/worlds/${id}/board`, dad)).statusCode).toBe(404);
  });
});

describe("football after a dismissal", () => {
  it("offers the job offers in place of a first club, and takes one", async () => {
    const { openDatabase, upgradeDatabase } = await import("../src/db.js");
    const football = await import("../src/football.js");
    const db = openDatabase(":memory:");
    upgradeDatabase(db);
    const { id, offers } = football.createWorld(db, "mum", 21);
    football.chooseClub(db, "mum", id, offers[0].id);
    // The board has let the member go: what judgeSeason leaves behind.
    const row = db.prepare("SELECT state FROM football_worlds WHERE id = ?").get(id) as { state: string };
    const world = JSON.parse(row.state);
    const old = world.userClub;
    const jobs = world.clubs.filter((c: { id: number; tier: number }) => c.tier === 4 && c.id !== old).slice(0, 3).map((c: { id: number }) => c.id);
    world.userClub = null;
    world.clubs.find((c: { id: number }) => c.id === old).manager = Object.values(world.managers as Record<string, { id: number; club: number | null }>).find((m) => m.club === null)!.id;
    world.jobOffers = { season: world.season, clubs: jobs, dismissed: true };
    db.prepare("UPDATE football_worlds SET state = ? WHERE id = ?").run(JSON.stringify(world), id);

    const meta = football.overview(db, "mum", id).world;
    expect(meta.dismissed).toBe(true);
    expect(football.offers(db, "mum", id).offers.map((o) => o.id)).toEqual(jobs);
    expect(() => football.chooseClub(db, "mum", id, old)).toThrow();
    const taken = football.chooseClub(db, "mum", id, jobs[1]);
    expect(taken.club?.id).toBe(jobs[1]);
    expect(taken.world.dismissed).toBe(false);
    expect(taken.news.some((n) => n.kind === "appointed")).toBe(true);
    db.close();
  });

  it("offers a player in a swap, holds him, and lets him go when the deal is called off", async () => {
    await open();
    const { id } = await career(9);
    type Swap = { id: number; worth: number; refusal: string | null };
    const market = async () => (await call("GET", `/worlds/${id}/transfers`)).json() as { market: { id: number; fee: number; refusal: string | null }[]; mine: { id: number; held: boolean }[] };
    for (const row of (await market()).market.filter((m) => m.refusal === null)) {
      const talk = (await call("GET", `/worlds/${id}/talks/${row.id}`)).json() as { swaps: Swap[]; budget: number };
      const swap = talk.swaps.find((s) => s.refusal === null && row.fee - s.worth < talk.budget);
      if (!swap) continue;
      const refused = talk.swaps.find((s) => s.refusal !== null);
      if (refused) expect((await call("POST", `/worlds/${id}/talks/fee`, mum, { player: row.id, fee: 0, swap: refused.id })).json()).toMatchObject({ error: refused.refusal });
      const fee = Math.max(0, row.fee - swap.worth);
      expect((await call("POST", `/worlds/${id}/talks/fee`, mum, { player: row.id, fee, swap: swap.id })).json()).toEqual({ outcome: "accepted" });
      expect((await call("GET", `/worlds/${id}/talks/${row.id}`)).json()).toMatchObject({ talk: { fee, swap: { player: swap.id } } });
      expect((await market()).mine.find((p) => p.id === swap.id)?.held).toBe(true);
      expect((await call("PUT", `/worlds/${id}/transfers/listed`, mum, { player: swap.id, price: 1000 })).json()).toMatchObject({ error: "held" });
      expect((await call("POST", `/worlds/${id}/talks/call-off`, mum, { player: row.id })).json()).toEqual({ ok: true });
      expect((await market()).mine.find((p) => p.id === swap.id)?.held).toBe(false);
      return;
    }
    throw new Error("No swap to be made in this world");
  });
});
