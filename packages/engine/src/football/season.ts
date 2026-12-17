// A season, date by date: every match of a date, the players' condition, the
// money; then the playoffs and the end of season (promotion and relegation,
// prize money, a year older, contracts, the window). Each step takes the
// world and changes it in place, returning what happened for the server to
// store (ledger entries, news, the fixtures played).
import { available, pickLineup, setBudgets, squadOf } from "./ai.js";
import { DATE_DAYS, dateKind, newFixture, PLAYOFF_DATES, scheduleSeason, SEASON_DATES } from "./calendar.js";
import { cupResults, drawCups, matchWinner, nextCupRound } from "./cups.js";
import { prospectsLeave } from "./academy.js";
import { newGeneration } from "./development.js";
import { makeBids } from "./transfers.js";
import { contractWarnings, playingTime } from "./contracts.js";
import { endLoans } from "./loans.js";
import { aiBuild, buildDate, buildSummer } from "./ground.js";
import { coachingOf, coachSummer, ensureCoaches, injuryFactor, moraleTarget, recoveryFactor, staffFor } from "./training.js";
import { ensureObjectives, judgeSeason, offerJobs } from "./board.js";
import { groundCapacity, meanLevel } from "./generate.js";
import { attendance, forecastWarnings, post, prizeMoney, settleDate, settleOffseason, TICKET_PRICE } from "./finance.js";
import { fillSquadFloor, forcedSales, renewContracts, runWindow } from "./market.js";
import { ACTION, aiHalfTime, applyChanges, applyHalfTime, playMatch, playPeriod, startMatch, summarize, type HalfTimeChanges, type MatchInput, type MatchSide, type MatchState, type SideIndex } from "./match.js";
import { rngFor } from "./rng.js";
import { FOOTBALL_RULES, type Club, type Fixture, type LedgerEntry, type News, type Player, type SeasonRecord, type TableRow, type World } from "./types.js";
import { eachSeat, isMemberClub, memberClubs } from "./seats.js";

export interface DateResult {
  season: number;
  date: number;
  fixtures: Fixture[];
  /** Full match states for the fixtures asked for (the member's own). */
  matches: Record<number, MatchState>;
  ledger: LedgerEntry[];
  news: News[];
  /** Set when this date ended the season. */
  record?: SeasonRecord;
}

export function clubById(world: World, id: number): Club {
  const club = world.clubs.find((c) => c.id === id);
  if (!club) throw new Error(`No club ${id}`);
  return club;
}

/** The member's manager has no record yet: an average reader of a match. */
const MEMBER_TACTICAL = 12;

export function matchSide(world: World, club: Club): MatchSide {
  const squad = squadOf(world, club.id);
  const picked = pickLineup(squad, club.tactics.formation);
  const tactical = isMemberClub(world, club.id) ? MEMBER_TACTICAL : world.managers[club.manager]?.tactical ?? 10;
  if (!club.lineup) return { club: club.id, tactics: club.tactics, ...picked, tactical };
  // The member's pick, slot by slot; a player who can't play (gone, injured,
  // suspended) is replaced by the manager's choice for that slot.
  const ok = (id: number) => {
    const player = world.players[id];
    return !!player && player.club === club.id && available(player);
  };
  const eleven = picked.eleven.map((fallback, slot) => {
    const chosen = club.lineup!.eleven[slot];
    return chosen && ok(chosen) ? chosen : fallback;
  });
  // A fallback may already be in the member's eleven elsewhere: then take the
  // best one not yet used.
  const used = new Set<number>();
  for (let slot = 0; slot < eleven.length; slot++) {
    if (!used.has(eleven[slot])) {
      used.add(eleven[slot]);
      continue;
    }
    const spare = [...picked.eleven, ...picked.bench].find((id) => id && !used.has(id) && !eleven.includes(id));
    eleven[slot] = spare ?? 0;
    if (spare) used.add(spare);
  }
  const bench = [...club.lineup.bench.filter((id) => ok(id) && !used.has(id)), ...picked.bench.filter((id) => !used.has(id))]
    .filter((id, index, list) => list.indexOf(id) === index)
    .slice(0, 7);
  return { club: club.id, tactics: club.tactics, eleven, bench, tactical };
}

export function matchInput(world: World, fixture: Fixture, knockout?: MatchInput["knockout"], neutral = false): MatchInput {
  const home = matchSide(world, clubById(world, fixture.home));
  const away = matchSide(world, clubById(world, fixture.away));
  const players: Record<number, Player> = {};
  for (const id of [...home.eleven, ...home.bench, ...away.eleven, ...away.bench]) if (id) players[id] = world.players[id];
  return { seed: fixture.seed, home, away, players, ...(knockout ? { knockout } : {}), neutral };
}

/** Writes a finished match into the world: score, statistics, players' condition and records. */
function applyMatch(world: World, fixture: Fixture, state: MatchState, ledger: LedgerEntry[]): void {
  const summary = summarize(state);
  const home = clubById(world, fixture.home);
  const away = clubById(world, fixture.away);
  summary.attendance = attendance(world, home, away);
  fixture.score = [state.score[0], state.score[1]];
  fixture.summary = summary;
  const members = isMemberClub(world, fixture.home) || isMemberClub(world, fixture.away);
  if (fixture.competition === "league" || fixture.round !== "final") {
    post(world, ledger, home, "tickets", summary.attendance * TICKET_PRICE[home.tier], fixture.id);
  } else {
    // A final at a neutral ground: the gate is shared.
    const half = (summary.attendance * TICKET_PRICE[home.tier]) / 2;
    post(world, ledger, home, "tickets", half, fixture.id);
    post(world, ledger, away, "tickets", half, fixture.id);
  }
  const rng = rngFor(world.seed, "after", fixture.id);
  for (const side of state.sides) {
    for (const id of side.played) {
      const player = world.players[id];
      if (!player) continue;
      player.fitness = Math.round(side.energy[id] ?? player.fitness);
      player.stats.apps++;
      player.stats.ratingSum += summary.ratings[id] ?? 60;
      const rating = summary.ratings[id] ?? 60;
      player.morale = Math.max(0, Math.min(100, player.morale + (rating - 62) / 4));
    }
  }
  for (const goal of summary.goals) {
    if (world.players[goal.player]) world.players[goal.player].stats.goals++;
    if (goal.assist && world.players[goal.assist]) world.players[goal.assist].stats.assists++;
  }
  for (const card of summary.cards) {
    const player = world.players[card.player];
    if (!player) continue;
    if (card.red) player.suspension += 3;
    else {
      player.yellows++;
      if (player.yellows === 5 || player.yellows === 10) player.suspension += player.yellows === 5 ? 1 : 2;
    }
  }
  for (const step of state.log) {
    if (step[4] !== ACTION.injury) continue;
    const player = world.players[step[5]];
    if (!player) continue;
    const length = rng.chance(0.75) ? rng.int(1, 3) : rng.chance(0.8) ? rng.int(4, 8) : rng.int(9, 20);
    // The member's fitness staff shortens it (or a hard regime lengthens it).
    player.injury = isMemberClub(world, player.club) && world.coaches ? Math.max(1, Math.round(length * injuryFactor(coachingOf(world, player.club!)))) : length;
  }
  // Every player's rating went into their season above; a match the member
  // didn't play keeps only the score, goals, cards and statistics.
  if (!members) summary.ratings = {};
}

/** Clubs that play a date serve a match of their players' suspensions. */
function serveSuspensions(world: World, clubIds: Set<number>, picked: Set<number>): void {
  for (const key in world.players) {
    const player = world.players[key];
    if (player.club !== null && clubIds.has(player.club) && player.suspension > 0 && !picked.has(player.id)) player.suspension--;
  }
}

function recover(world: World, days: number): void {
  // AI clubs recover as an average staff; members' clubs by their own.
  const staffs = new Map(world.coaches ? memberClubs(world).map((id) => [id, coachingOf(world, id)] as const) : []);
  for (const key in world.players) {
    const player = world.players[key];
    const staff = player.club === null ? undefined : staffs.get(player.club);
    player.fitness = Math.min(100, player.fitness + days * 5.5 * (staff ? recoveryFactor(staff) : 1));
    if (player.injury > 0) player.injury--;
    player.morale += ((staff ? moraleTarget(staff) : 50) - player.morale) * 0.1;
  }
}

export interface PlayOptions {
  /** Fixtures whose full match state the caller wants back. */
  keep?: number[];
  /** The member's fixture to stop at half-time: the date waits for resumeDate. */
  pause?: number;
}

/** Plays the world's next date: every match on it, then the money and the
 *  players' recovery. With `pause`, that one match stops at half-time and
 *  the date is finished by resumeDate. */
export function playDate(world: World, options: PlayOptions = {}): DateResult {
  if (world.phase === "finished") throw new Error("The season is over; start the next one");
  if (world.paused) throw new Error("A match is waiting at half-time");
  const result: DateResult = { season: world.season, date: world.date, fixtures: [], matches: {}, ledger: [], news: [] };
  const today = world.fixtures.filter((f) => f.date === world.date && !f.score);
  for (const id of clubsPlaying(today)) fillSquadFloor(world, clubById(world, id), result.ledger, result.news);
  const picked = new Set<number>();
  for (const fixture of today) {
    const knockout = knockoutFor(world, fixture);
    const input = matchInput(world, fixture, knockout, fixture.round === "final");
    for (const id of [...input.home.eleven, ...input.away.eleven]) picked.add(id);
    if (fixture.id === options.pause) {
      const state = startMatch(input);
      const base = copy(state);
      playPeriod(state, input.players);
      world.paused = { fixture: fixture.id, state, base, picked: [] };
      result.matches[fixture.id] = state;
      continue;
    }
    const state = playMatch(input);
    applyMatch(world, fixture, state, result.ledger);
    if (options.keep?.includes(fixture.id)) result.matches[fixture.id] = state;
    result.fixtures.push(fixture);
  }
  if (world.paused) {
    world.paused.picked = [...picked];
    world.news.push(...result.news);
    return result;
  }
  closeDate(world, today, picked, result);
  return result;
}

/** A match state is plain JSON. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The member's open match: its fixture, the players it reads and the side that is theirs. */
function openMatch(world: World) {
  const paused = world.paused;
  if (!paused) throw new Error("No match is waiting");
  const fixture = world.fixtures.find((f) => f.id === paused.fixture)!;
  const state = paused.state as MatchState;
  const players: Record<number, Player> = {};
  for (const side of state.sides) for (const id of [...side.slots, ...side.bench, ...side.played]) if (id && world.players[id]) players[id] = world.players[id];
  const mine: SideIndex = fixture.home === world.userClub ? 0 : 1;
  return { paused, fixture, state, players, mine };
}

/** Plays an open match on from a state to its next stop: half-time in the
 *  first half, otherwise the final whistle (extra time and penalties too). */
function playToStop(state: MatchState, players: Record<number, Player>): void {
  const first = state.period === 1 && state.phase === "first";
  playPeriod(state, players);
  if (first) return;
  if (state.phase === "fulltime-et") playPeriod(state, players);
}

/** The member's changes at half-time; the other side's manager decides by
 *  rule. The second half (and extra time) is played, but the match stays
 *  open until the member has seen it (finishMatch). */
export function resumeMatch(world: World, changes: HalfTimeChanges = {}): MatchState {
  const { paused, state, players, mine } = openMatch(world);
  if (paused.second || state.phase !== "halftime") throw new Error("The match isn't at half-time");
  applyHalfTime(state, players, mine, changes);
  applyHalfTime(state, players, (1 - mine) as SideIndex, aiHalfTime(state, players, (1 - mine) as SideIndex));
  paused.base = copy(state);
  playToStop(state, players);
  paused.second = true;
  return state;
}

/** The member changes something during play, after log step `step` (a step
 *  they have seen): the match is played again from the last change up to
 *  there, which comes out the same, the change is made, and it plays on to
 *  its next stop. Not in extra time. */
export function changeMatch(world: World, step: number, changes: HalfTimeChanges): MatchState {
  const { paused, players, mine } = openMatch(world);
  const base = copy(paused.base) as MatchState | undefined;
  if (!base) throw new Error("This match can't be changed now");
  if (step < base.log.length - 1) throw new Error("That moment is before your last change");
  // Up to the moment: a match at half-time first starts its second half.
  playPeriod(base, players, step);
  if (base.phase === "finished" || base.period > 2 || base.log.length <= step) throw new Error("That moment is past");
  applyChanges(base, players, mine, changes);
  paused.base = copy(base);
  playToStop(base, players);
  paused.state = base;
  return base;
}

/** The member's open match as it stood after log step `step`, for the
 *  change panel: who is on, their energy, the tactics, the changes left. */
export function matchAt(world: World, step: number): MatchState {
  const { paused, players } = openMatch(world);
  const state = copy(paused.base) as MatchState | undefined;
  if (!state) throw new Error("This match can't be changed now");
  if (step >= state.log.length - 1) playPeriod(state, players, step);
  return state;
}

/** Writes the member's match into the world once it is over, and plays the
 *  rest of the date. */
export function finishMatch(world: World): DateResult {
  const { paused, fixture, state } = openMatch(world);
  if (!paused.second || state.phase !== "finished") throw new Error("The match isn't over");
  const result: DateResult = { season: world.season, date: world.date, fixtures: [fixture], matches: { [fixture.id]: state }, ledger: [], news: [] };
  applyMatch(world, fixture, state, result.ledger);
  world.paused = null;
  const today = world.fixtures.filter((f) => f.date === world.date);
  closeDate(world, today, new Set(paused.picked), result);
  return result;
}

/** Half-time changes, the second half, and the rest of the date in one go. */
export function resumeDate(world: World, changes: HalfTimeChanges = {}): DateResult {
  resumeMatch(world, changes);
  return finishMatch(world);
}

function clubsPlaying(fixtures: Fixture[]): Set<number> {
  const playing = new Set<number>();
  for (const f of fixtures) {
    playing.add(f.home);
    playing.add(f.away);
  }
  return playing;
}

/** The rest of a date once every match on it is played. */
function closeDate(world: World, today: Fixture[], picked: Set<number>, result: DateResult): void {
  serveSuspensions(world, clubsPlaying(today), picked);
  playingTime(world, clubsPlaying(today), picked, result.news);
  eachSeat(world, () => contractWarnings(world, result.news));
  settleDate(world, result.ledger, result.news);
  buildDate(world, result.news);
  for (const club of world.clubs) if (club.cash < 0 && club.transferBan) forcedSales(world, club, result.ledger, result.news);
  if (world.date % 5 === 0) forecastWarnings(world, result.news);
  eachSeat(world, () => makeBids(world, result.news));
  // Academy prospects nobody signed leave at the season's first match.
  if (world.date === 0) eachSeat(world, () => prospectsLeave(world, result.news));
  const played = dateKind(world.date);
  if (played.kind === "cup") nextCupRound(world, played.cup, played.round, result.ledger, result.news);
  // Offers made in the summer last until the first match is played.
  eachSeat(world, () => {
    if (world.jobOffers && !world.jobOffers.dismissed) world.jobOffers = null;
  });
  const next = world.date + 1;
  recover(world, next < SEASON_DATES ? DATE_DAYS[next] - DATE_DAYS[world.date] : 7);
  world.date = next;
  if (world.phase === "season" && world.date === PLAYOFF_DATES[0]) startPlayoffs(world);
  else if (world.phase === "playoffs" && world.date === PLAYOFF_DATES[1]) secondLegs(world);
  else if (world.phase === "playoffs" && world.date === PLAYOFF_DATES[2]) finals(world);
  else if (world.phase === "playoffs" && world.date > PLAYOFF_DATES[2]) result.record = finishSeason(world, result.ledger, result.news);
  world.news.push(...result.news);
}

/** The member's fixture on the next date, if their club plays. */
export function nextFixtureOf(world: World, club: number | null): Fixture | null {
  if (club === null) return null;
  return world.fixtures.find((f) => f.date === world.date && !f.score && (f.home === club || f.away === club)) ?? null;
}

/** The match of the day on a date: the one between the best-regarded clubs
 *  of the highest tier playing, for an observer to watch. */
export function featuredFixture(world: World, date = world.date): Fixture | null {
  const today = world.fixtures.filter((f) => f.date === date);
  if (!today.length) return null;
  const club = (id: number) => clubById(world, id);
  const weight = (f: Fixture) => Math.min(club(f.home).tier, club(f.away).tier) * 1000 - (club(f.home).reputation + club(f.away).reputation);
  return today.reduce((best, f) => (weight(f) < weight(best) || (weight(f) === weight(best) && f.id < best.id) ? f : best));
}

/** Watch the world without a club (observer mode), until the member takes one. */
export function observe(world: World): void {
  if (world.userClub !== null) throw new Error("This world already has a manager");
  if (world.jobOffers?.dismissed) throw new Error("A dismissed manager must take a job");
  world.observer = true;
}

/** Clubs a new manager may take: a few from the Third Division, the less
 *  fancied ones, the same for the same world. */
export function clubOffers(world: World, count = 4): number[] {
  const rng = rngFor(world.seed, "offers");
  const bottom = world.clubs.filter((c) => c.tier === 4 && !isMemberClub(world, c.id)).sort((a, b) => a.reputation - b.reputation).slice(0, 14);
  return rng.shuffle(bottom.map((c) => c.id)).slice(0, count);
}

/** The member takes over a club: its manager leaves for the free list. */
export function takeClub(world: World, clubId: number): void {
  if (world.userClub !== null) throw new Error("This world already has a manager");
  if (isMemberClub(world, clubId)) throw new Error("Another member manages that club");
  const club = clubById(world, clubId);
  const manager = world.managers[club.manager];
  if (manager) manager.club = null;
  club.manager = 0;
  club.lineup = null;
  world.userClub = club.id;
  world.observer = false;
  ensureObjectives(world);
  world.career ??= { reputation: club.reputation, seasons: [], dismissals: 0 };
  ensureCoaches(world);
  // A member joining a world that has coaches already gets the ordinary pair.
  staffFor(world, club);
}

/** A knockout match goes to extra time and penalties when level: a single
 *  match, or a second leg level on aggregate. A first leg can end level. */
function knockoutFor(world: World, fixture: Fixture): MatchInput["knockout"] | undefined {
  if (fixture.competition === "league") return undefined;
  if (fixture.leg === 1) return undefined;
  if (fixture.leg !== 2) return {};
  const first = world.fixtures.find((f) => f.competition === fixture.competition && f.season === fixture.season && f.round === fixture.round && f.leg === 1 && f.home === fixture.away && f.away === fixture.home);
  if (!first?.score) return {};
  // The first leg was played the other way round.
  return { firstLeg: [first.score[1], first.score[0]] };
}

/** A tier's league table, sorted: points, goal difference, goals scored,
 *  then head-to-head, then a seeded draw. */
export function leagueTable(world: World, tier: number): TableRow[] {
  const rows = new Map<number, TableRow>();
  for (const club of world.clubs) {
    if (club.tier === tier) rows.set(club.id, { club: club.id, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 });
  }
  const league = world.fixtures.filter((f) => f.competition === "league" && f.tier === tier && f.score);
  for (const f of league) {
    const [h, a] = f.score!;
    const home = rows.get(f.home);
    const away = rows.get(f.away);
    if (!home || !away) continue;
    home.played++;
    away.played++;
    home.goalsFor += h;
    home.goalsAgainst += a;
    away.goalsFor += a;
    away.goalsAgainst += h;
    if (h > a) {
      home.won++;
      home.points += 3;
      away.lost++;
    } else if (h < a) {
      away.won++;
      away.points += 3;
      home.lost++;
    } else {
      home.drawn++;
      away.drawn++;
      home.points++;
      away.points++;
    }
  }
  const rng = rngFor(world.seed, "table", world.season, tier);
  const draw = new Map([...rows.keys()].map((id) => [id, rng.next()]));
  const headToHead = (a: number, b: number) => {
    let points = 0;
    for (const f of league) {
      if (f.home === a && f.away === b) points += Math.sign(f.score![0] - f.score![1]);
      if (f.home === b && f.away === a) points += Math.sign(f.score![1] - f.score![0]);
    }
    return points;
  };
  return [...rows.values()].sort((x, y) =>
    y.points - x.points ||
    (y.goalsFor - y.goalsAgainst) - (x.goalsFor - x.goalsAgainst) ||
    y.goalsFor - x.goalsFor ||
    -headToHead(x.club, y.club) ||
    draw.get(x.club)! - draw.get(y.club)!
  );
}

/** Playoff places by tier: [first place, last place] in the table. */
/** What a relegated club's players are paid after it goes down, by the tier it left. */
const RELEGATION_CLAUSE: Record<1 | 2 | 3, number> = { 1: 0.55, 2: 0.65, 3: 0.75 };

export const PLAYOFF_PLACES: Record<number, [number, number]> = { 2: [3, 6], 3: [3, 6], 4: [4, 7] };
/** Automatic promotions and relegations by tier. */
export const AUTO_UP: Record<number, number> = { 2: 2, 3: 2, 4: 3 };
export const DOWN: Record<number, number> = { 1: 3, 2: 3, 3: 4 };

function startPlayoffs(world: World): void {
  world.phase = "playoffs";
  for (const tier of [2, 3, 4] as const) {
    const table = leagueTable(world, tier);
    const [first] = PLAYOFF_PLACES[tier];
    const seeds = table.slice(first - 1, first + 3).map((row) => row.club);
    // 1st v 4th and 2nd v 3rd of the four; the higher-placed club is home in the second leg.
    world.fixtures.push(newFixture(world, "playoff", tier, PLAYOFF_DATES[0], seeds[3], seeds[0], { round: "semi1", leg: 1 }));
    world.fixtures.push(newFixture(world, "playoff", tier, PLAYOFF_DATES[0], seeds[2], seeds[1], { round: "semi2", leg: 1 }));
  }
}

function secondLegs(world: World): void {
  for (const first of world.fixtures.filter((f) => f.competition === "playoff" && f.leg === 1)) {
    world.fixtures.push(newFixture(world, "playoff", first.tier, PLAYOFF_DATES[1], first.away, first.home, { round: first.round, leg: 2 }));
  }
}

/** Who went through a two-legged semi: aggregate, then extra time and penalties in the second leg. */
export function tieWinner(world: World, tier: number, round: string): number {
  const legs = world.fixtures.filter((f) => f.competition === "playoff" && f.tier === tier && f.round === round);
  const second = legs.find((f) => f.leg === 2)!;
  return matchWinner(second, legs.find((f) => f.leg === 1)!);
}

function finals(world: World): void {
  for (const tier of [2, 3, 4] as const) {
    world.fixtures.push(newFixture(world, "playoff", tier, PLAYOFF_DATES[2], tieWinner(world, tier, "semi1"), tieWinner(world, tier, "semi2"), { round: "final" }));
  }
}

/** The end of a season: record it, move clubs between tiers, pay prize
 *  money, age the players, settle contracts, run the window and draw up the
 *  next season. */
function finishSeason(world: World, ledger: LedgerEntry[], news: News[]): SeasonRecord {
  // The objectives judged are the season's own, fixed before tiers and reputations move.
  ensureObjectives(world);
  const record: SeasonRecord = { season: world.season, tables: {}, champions: {}, promoted: {}, relegated: {}, playoffWinners: {}, topScorers: {} };
  for (const tier of [1, 2, 3, 4] as const) {
    const table = leagueTable(world, tier);
    record.tables[tier] = table;
    record.champions[tier] = table[0].club;
    table.forEach((row, index) => post(world, ledger, clubById(world, row.club), "prize", prizeMoney(tier, index + 1, table.length)));
    news.push({ season: world.season, date: world.date, kind: "champion", club: table[0].club });
    const scorers = Object.values(world.players)
      .filter((p) => p.club !== null && clubById(world, p.club).tier === tier && p.stats.goals > 0)
      .sort((a, b) => b.stats.goals - a.stats.goals)
      .slice(0, 5)
      .map((p) => ({ player: p.id, club: p.club!, goals: p.stats.goals }));
    record.topScorers[tier] = scorers;
  }
  for (const tier of [2, 3, 4] as const) {
    const final = world.fixtures.find((f) => f.competition === "playoff" && f.tier === tier && f.round === "final")!;
    record.playoffWinners[tier] = matchWinner(final);
    record.promoted[tier] = [...record.tables[tier].slice(0, AUTO_UP[tier]).map((r) => r.club), record.playoffWinners[tier]];
  }
  const cups = cupResults(world);
  if (Object.keys(cups).length) record.cups = cups;
  for (const tier of [1, 2, 3] as const) record.relegated[tier] = record.tables[tier].slice(-DOWN[tier]).map((r) => r.club);
  for (const tier of [2, 3, 4] as const) {
    for (const id of record.promoted[tier]) {
      const club = clubById(world, id);
      club.tier = (tier - 1) as Club["tier"];
      news.push({ season: world.season, date: world.date, kind: "promoted", club: id });
    }
  }
  for (const tier of [1, 2, 3] as const) {
    for (const id of record.relegated[tier]) {
      const club = clubById(world, id);
      club.tier = (tier + 1) as Club["tier"];
      news.push({ season: world.season, date: world.date, kind: "relegated", club: id });
      // Every contract carries a relegation clause: the pay drops with the income.
      const clause = RELEGATION_CLAUSE[tier];
      for (const player of squadOf(world, club.id)) player.contract.wage = Math.max(100, Math.round((player.contract.wage * clause) / 10) * 10);
    }
  }
  updateReputations(world, record);
  judgeSeason(world, record, news);
  settleOffseason(world, ledger, news);
  world.history.push(record);
  endLoans(world, news);
  buildSummer(world, news);

  // The next season.
  const rng = rngFor(world.seed, "summer", world.season);
  world.season++;
  world.rules = FOOTBALL_RULES;
  newGeneration(world, rng, news);
  coachSummer(world, rng, news);
  if (world.levelBase !== undefined) world.levelShift = meanLevel(world) - world.levelBase;
  for (const club of world.clubs) setBudgets(world, club);
  renewContracts(world, rng, news);
  for (const club of world.clubs) setBudgets(world, club);
  runWindow(world, rng, ledger, news);
  aiBuild(world, rng, ledger, news);
  for (const club of world.clubs) {
    fillSquadFloor(world, club, ledger, news);
    if (club.cash < 0) forcedSales(world, club, ledger, news);
  }
  for (const key in world.players) {
    const player = world.players[key];
    player.stats = { apps: 0, goals: 0, assists: 0, ratingSum: 0 };
    player.yellows = 0;
    player.suspension = Math.min(player.suspension, 1);
    player.fitness = 100;
  }
  world.phase = "season";
  world.date = 0;
  ensureObjectives(world);
  eachSeat(world, () => offerJobs(world, news));
  // Keep only what the next season needs; the record holds the rest.
  scheduleSeason(world);
  drawCups(world, news);
  // News older than two seasons goes.
  world.news = world.news.filter((n) => n.season >= world.season - 2);
  return record;
}

function updateReputations(world: World, record: SeasonRecord): void {
  const target: Record<number, number> = { 1: 75, 2: 55, 3: 40, 4: 28 };
  for (const club of world.clubs) {
    const tier = [1, 2, 3, 4].find((t) => record.tables[t].some((r) => r.club === club.id))!;
    const table = record.tables[tier];
    const position = table.findIndex((r) => r.club === club.id);
    const relative = 1 - (2 * position) / (table.length - 1); // 1 top … −1 bottom
    // A big ground lends a name a little weight; a small one holds it back.
    const ground = Math.pow(groundCapacity(club.ground) / 66, 1 / 1.55);
    const division = (target[club.tier] - club.reputation) * 0.15;
    const finish = relative * 3;
    const pull = Math.max(-1, Math.min(1, (ground - club.reputation) * 0.03));
    const from = club.reputation;
    club.reputation = Math.round(Math.max(5, Math.min(99, club.reputation + division + finish + pull)));
    const r1 = (n: number) => Math.round(n * 10) / 10;
    club.reputationMove = { season: record.season, from, to: club.reputation, division: r1(division), finish: r1(finish), ground: r1(pull) };
  }
}

/** Plays every remaining date of the season, end of season included. */
export function playSeason(world: World): DateResult[] {
  const results: DateResult[] = [];
  const season = world.season;
  while (world.season === season) results.push(playDate(world));
  return results;
}
