// The two cups (docs/football-plan.md › The world › Cups): the National Cup
// and the League Cup, every club in both, knockout on midweek dates of their
// own. The best-placed clubs get a bye through the first round, so the second
// has 64; each round is drawn from the world's seed when the one before it is
// played. Ties are one match with extra time and penalties, but the League
// Cup's semi-finals are two-legged. Finals are at a neutral ground.
import { CUP_DATES, CUP_ROUNDS, CUPS, datesFromRules1, newFixture, type Cup } from "./calendar.js";
import { post } from "./finance.js";
import { rngFor } from "./rng.js";
import type { Club, Fixture, LedgerEntry, News, World } from "./types.js";
import { isMemberClub, memberClubs } from "./seats.js";

/** Prize money for winning each round; the final's loser gets the runner-up's. */
export const CUP_PRIZE: Record<Cup, Record<string, number>> = {
  nationalCup: { r1: 15_000, r2: 25_000, r3: 45_000, r4: 90_000, qf: 180_000, sf: 400_000, final: 1_800_000, runnerUp: 800_000 },
  leagueCup: { r1: 8_000, r2: 12_000, r3: 25_000, r4: 50_000, qf: 100_000, sf: 220_000, final: 900_000, runnerUp: 400_000 }
};

/** Who won a match, with the first leg's score when there was one: the
 *  aggregate, then the shoot-out in the (second) match. */
export function matchWinner(fixture: Fixture, firstLeg?: Fixture): number {
  const [h, a] = fixture.score!;
  const home = h + (firstLeg?.score ? firstLeg.score[1] : 0);
  const away = a + (firstLeg?.score ? firstLeg.score[0] : 0);
  if (home !== away) return home > away ? fixture.home : fixture.away;
  const pens = fixture.summary?.shootout;
  return pens && pens[0] > pens[1] ? fixture.home : fixture.away;
}

/** Clubs best first: by division, then reputation. */
function ranked(world: World): Club[] {
  return [...world.clubs].sort((a, b) => a.tier - b.tier || b.reputation - a.reputation || a.id - b.id);
}

function cupFixture(world: World, cup: Cup, round: number, home: number, away: number, leg?: 1 | 2): Fixture {
  const tier = world.clubs.find((c) => c.id === home)!.tier;
  return newFixture(world, cup, tier, CUP_DATES[cup][round], home, away, { round: CUP_ROUNDS[cup][round], ...(leg ? { leg } : {}) });
}

/** Pairs a round's clubs in a seeded draw: the club drawn first is at home. */
function draw(world: World, cup: Cup, round: number, clubs: number[], news: News[]): void {
  const rng = rngFor(world.seed, "cup", cup, world.season, round);
  const order = rng.shuffle([...clubs]);
  const leg = CUP_ROUNDS[cup][round] === CUP_ROUNDS[cup][round + 1] ? 1 : undefined;
  for (let i = 0; i + 1 < order.length; i += 2) {
    const fixture = cupFixture(world, cup, round, order[i], order[i + 1], leg);
    world.fixtures.push(fixture);
    for (const [mine, other] of [[fixture.home, fixture.away], [fixture.away, fixture.home]]) {
      if (isMemberClub(world, mine)) news.push({ season: world.season, date: world.date, kind: "cupDraw", club: mine, other, cup, round: CUP_ROUNDS[cup][round] });
    }
  }
}

/** Draws both cups' first rounds for a new season: the best-placed clubs
 *  wait for the second, the rest play for the places left in it. */
export function drawCups(world: World, news: News[] = [], only?: readonly Cup[]): void {
  world.cups = only ? { ...world.cups } : {};
  for (const cup of only ?? CUPS) {
    const clubs = ranked(world).map((c) => c.id);
    let bracket = 1;
    while (bracket * 2 <= clubs.length) bracket *= 2;
    const ties = clubs.length - bracket;
    const byes = clubs.slice(0, clubs.length - 2 * ties);
    world.cups[cup] = { byes };
    draw(world, cup, 0, clubs.slice(byes.length), news);
  }
}

/** A cup round's fixtures this season. */
function roundFixtures(world: World, cup: Cup, round: number): Fixture[] {
  return world.fixtures.filter((f) => f.competition === cup && f.season === world.season && f.date === CUP_DATES[cup][round]);
}

/** Who went through a round: each tie's winner. */
function winners(world: World, cup: Cup, round: number): number[] {
  const fixtures = roundFixtures(world, cup, round);
  return fixtures.map((f) => {
    if (f.leg !== 2) return matchWinner(f);
    const first = world.fixtures.find((g) => g.competition === cup && g.season === f.season && g.leg === 1 && g.home === f.away && g.away === f.home)!;
    return matchWinner(f, first);
  });
}

/** After a cup date is played: prize money for the winners, the news, and
 *  the next round's draw (or the second legs, or the cup's winner). */
export function nextCupRound(world: World, cup: Cup, round: number, ledger: LedgerEntry[], news: News[]): void {
  const fixtures = roundFixtures(world, cup, round);
  if (!fixtures.length) return;
  const name = CUP_ROUNDS[cup][round];
  // A first leg: the second legs, the other way round, on the next cup date.
  if (fixtures.every((f) => f.leg === 1)) {
    for (const f of fixtures) world.fixtures.push(cupFixture(world, cup, round + 1, f.away, f.home, 2));
    return;
  }
  const through = winners(world, cup, round);
  const club = (id: number) => world.clubs.find((c) => c.id === id)!;
  for (const id of through) post(world, ledger, club(id), "prize", CUP_PRIZE[cup][name]);
  for (const member of memberClubs(world)) {
    const lost = fixtures.find((f) => (f.home === member || f.away === member) && !through.includes(member));
    if (lost) news.push({ season: world.season, date: world.date, kind: "cupOut", club: member, other: lost.home === member ? lost.away : lost.home, cup, round: name });
  }
  if (name === "final") {
    const final = fixtures[0];
    const winner = through[0];
    const runnerUp = final.home === winner ? final.away : final.home;
    post(world, ledger, club(runnerUp), "prize", CUP_PRIZE[cup].runnerUp);
    news.push({ season: world.season, date: world.date, kind: "cupWon", club: winner, other: runnerUp, cup });
    return;
  }
  const entrants = round === 0 ? [...(world.cups?.[cup]?.byes ?? []), ...through] : through;
  draw(world, cup, round + 1, entrants, news);
}

/** Brings a world saved under older rules up to these: rules 1 had no cups
 *  and numbered the dates 0–45 for the league and 46–48 for the playoffs.
 *  A season under way gets the cups whose first round is still to come. */
export function upgradeWorld(world: World): boolean {
  if (world.rules >= 2) return false;
  const map = datesFromRules1;
  const wasFinished = world.phase === "finished";
  world.date = map(world.date);
  for (const fixture of world.fixtures) fixture.date = map(fixture.date);
  for (const item of world.news) if (item.season === world.season) item.date = map(item.date);
  for (const bid of world.bids ?? []) if (bid.season === world.season) bid.date = map(bid.date);
  if (!wasFinished && world.phase === "season") {
    const due = CUPS.filter((cup) => world.date <= CUP_DATES[cup][0]);
    if (due.length) drawCups(world, [], due);
  }
  world.rules = 2;
  return true;
}

/** A season's cup winners and runners-up, from its finals. */
export function cupResults(world: World): Partial<Record<Cup, { winner: number; runnerUp: number }>> {
  const out: Partial<Record<Cup, { winner: number; runnerUp: number }>> = {};
  for (const cup of CUPS) {
    const final = world.fixtures.find((f) => f.competition === cup && f.season === world.season && f.round === "final" && f.score);
    if (!final) continue;
    const winner = matchWinner(final);
    out[cup] = { winner, runnerUp: final.home === winner ? final.away : final.home };
  }
  return out;
}
