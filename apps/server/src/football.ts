// Football Dynasty on the server (docs/football-plan.md › Server). The server
// owns every world: a member's browser reads views of it and sends decisions;
// the engine runs here, and a date is played in one transaction with its
// guards. A world is stored as the engine's JSON beside the columns a list
// needs; its ledger and the member's match logs have tables of their own.
import { nanoid } from "nanoid";
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";
import { focusOn, isShared, sharedView } from "./football-shared.js";
import { pictureCount, sweepPictures } from "./football-pictures.js";

type World = Football.World;
type Player = Football.Player;
type Club = Football.Club;
type Fixture = Football.Fixture;

/** Worlds a member may keep at once. */
export const WORLDS_MAX = 5;
/** Seasons a full match log is kept, unless starred. */
const LOG_SEASONS = 2;

export interface WorldRow {
  id: string;
  owner_id: string;
  season: number;
  date: number;
  phase: string;
  user_club: number | null;
  state: string;
  created_at: string;
  updated_at: string;
}

/** A world the member owns, or has joined (football-shared.ts). */
export function loadRow(db: Db, member: string, id: string): WorldRow {
  const row = db.prepare(`
    SELECT * FROM football_worlds w WHERE id = ? AND (owner_id = ? OR EXISTS (
      SELECT 1 FROM football_world_members m WHERE m.world_id = w.id AND m.member_id = ? AND m.status = 'joined'))
  `).get(id, member, member) as WorldRow | undefined;
  if (!row) throw new MatchError(404, "No such world");
  return row;
}

/** A world as one member sees it: their club, career and business in focus. */
function load(db: Db, member: string, id: string): World {
  return focusOn(parseWorld(loadRow(db, member, id).state), member);
}

/** A saved world, brought up to the engine's rules (an older one is saved so
 *  the next time it is written). */
export function parseWorld(state: string): World {
  const world = JSON.parse(state) as World;
  Football.upgradeWorld(world);
  return world;
}

function save(db: Db, id: string, world: World): void {
  db.prepare(`
    UPDATE football_worlds SET rules = ?, season = ?, date = ?, phase = ?, user_club = ?, state = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `).run(world.rules, world.season, world.date, world.phase, world.userClub, JSON.stringify(world), id);
}

// ── Views ─────────────────────────────────────────────────────────────────

const round1 = (n: number) => Math.round(n * 10) / 10;

export function clubIndex(world: World) {
  return world.clubs.map((c) => ({ id: c.id, name: c.name, short: c.short, crest: c.crest, tier: c.tier }));
}

/** What the member can see of a player's level and value: the truth for
 *  his own and the scouted, a range (and a value worked from it) for the rest. */
function seen(world: World, player: Player) {
  if (Football.isKnown(world, player)) {
    return { level: round1(Football.playerLevel(player)), levelRange: null, value: Football.marketValue(world, player), estimate: null };
  }
  const estimate = Football.estimate(world, player);
  const level = round1((estimate.level[0] + estimate.level[1]) / 2);
  const potential = (estimate.potential[0] + estimate.potential[1]) / 2;
  return { level, levelRange: estimate.level, value: Football.valueFor(level, potential, player.age, world.levelShift ?? 0), estimate };
}

export function playerView(world: World, player: Player) {
  const best = Football.bestPosition(player);
  const sight = seen(world, player);
  const level = sight.level;
  // Potential is hidden: a range around it, narrower as the player matures.
  const spread = player.age < 21 ? 2 : player.age < 24 ? 1.2 : 0.4;
  const attrs: Record<string, number> = {};
  const ranges: Record<string, [number, number]> = {};
  for (const key of Football.ATTRIBUTES) {
    const range = sight.estimate?.attrs[key];
    attrs[key] = range ? Math.round((range[0] + range[1]) / 2) : Math.round(player.attrs[key]);
    if (range) ranges[key] = range;
  }
  return {
    id: player.id,
    first: player.first,
    last: player.last,
    nationality: player.nationality,
    age: player.age,
    foot: player.foot,
    /** From an imported roster; null when the game numbers him. */
    number: player.number ?? null,
    /** His picture's name, when an imported roster gave one (it may not have been uploaded). */
    photo: player.photo ?? null,
    positions: player.positions,
    position: best.position,
    level,
    potential: sight.estimate ? sight.estimate.potential : [round1(Math.max(level, player.potential - spread)), round1(Math.min(20, player.potential + spread))],
    attrs,
    /** Null for a player the member sees as he is; otherwise the ranges shown. */
    scouted: sight.estimate === null,
    levelRange: sight.levelRange,
    ranges: sight.estimate ? ranges : null,
    fitness: Math.round(player.fitness),
    morale: Math.round(player.morale),
    injury: player.injury,
    suspension: player.suspension,
    yellows: player.yellows,
    club: player.club,
    contract: player.contract,
    value: sight.value,
    stats: {
      ...player.stats,
      rating: player.stats.apps ? round1(player.stats.ratingSum / player.stats.apps / 10) : null
    }
  };
}

function fixtureView(fixture: Fixture) {
  const { summary, ...rest } = fixture;
  return {
    ...rest,
    seed: undefined,
    goals: summary?.goals ?? [],
    cards: summary?.cards ?? [],
    shootout: summary?.shootout ?? null
  };
}

/** The member's next fixture, today's if the club plays on the next date, else the next one. */
function upcoming(world: World): Fixture | null {
  // An observer's next match is the next match of the day.
  if (world.userClub === null && world.observer && world.phase === "season") {
    const date = world.fixtures.filter((f) => !f.score && f.date >= world.date).reduce((min, f) => Math.min(min, f.date), Infinity);
    return Number.isFinite(date) ? Football.featuredFixture(world, date) : null;
  }
  if (world.userClub === null) return null;
  const mine = world.fixtures.filter((f) => !f.score && (f.home === world.userClub || f.away === world.userClub));
  return mine.sort((a, b) => a.date - b.date)[0] ?? null;
}

function worldMeta(row: WorldRow, world: World) {
  const club = world.userClub === null ? null : Football.clubById(world, world.userClub);
  return {
    id: row.id,
    season: world.season,
    date: world.date,
    phase: world.phase,
    rules: world.rules,
    paused: world.paused ? world.paused.fixture : null,
    /** Past half-time: the member's match is still being watched. */
    pausedSecond: !!world.paused?.second,
    club: club ? { id: club.id, name: club.name, short: club.short, crest: club.crest, tier: club.tier } : null,
    /** Watching the world without a club (observer mode). */
    observer: club === null && !!world.observer,
    /** The imported roster the world was made from, if any. */
    roster: world.roster ?? null,
    /** Out of work after a dismissal: the next club comes from the job offers. */
    dismissed: club === null && !!world.jobOffers?.dismissed,
    /** Clubs offering the member a job while in work. */
    jobOffers: club && world.jobOffers ? world.jobOffers.clubs.length : 0,
    windowOpen: Football.windowOpen(world.phase, world.date),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ── Worlds ────────────────────────────────────────────────────────────────

export function listWorlds(db: Db, owner: string) {
  const rows = db.prepare(`
    SELECT * FROM football_worlds w WHERE owner_id = ? OR EXISTS (
      SELECT 1 FROM football_world_members m WHERE m.world_id = w.id AND m.member_id = ? AND m.status = 'joined')
    ORDER BY updated_at DESC
  `).all(owner, owner) as WorldRow[];
  return rows.map((row) => {
    const world = focusOn(parseWorld(row.state), owner);
    const meta = { ...worldMeta(row, world), shared: sharedView(db, row, world, owner) };
    let position: number | null = null;
    if (world.userClub !== null) {
      const club = Football.clubById(world, world.userClub);
      position = Football.leagueTable(world, club.tier).findIndex((r) => r.club === club.id) + 1;
    }
    return { ...meta, position };
  });
}

/** A new world; a roster (docs/football-plan.md › Roster import), checked
 *  here again whatever the browser said, is laid over it. */
export function createWorld(db: Db, owner: string, seed?: number, roster?: unknown) {
  const count = (db.prepare("SELECT COUNT(*) AS n FROM football_worlds WHERE owner_id = ?").get(owner) as { n: number }).n;
  if (count >= WORLDS_MAX) throw new MatchError(409, `You can keep ${WORLDS_MAX} worlds at once`);
  if (roster !== undefined) {
    const problems = Football.checkRoster(roster);
    if (problems.length) throw new MatchError(400, `The roster can't be used: ${problems.slice(0, 5).map((p) => `${p.path} (${p.problem})`).join(", ")}`);
  }
  const worldSeed = seed ?? Math.floor(Math.random() * 2 ** 31);
  const world = Football.createWorld(worldSeed);
  if (roster !== undefined) Football.applyRoster(world, roster as Football.Roster);
  const id = nanoid(12);
  db.prepare(`
    INSERT INTO football_worlds (id, owner_id, seed, rules, season, date, phase, user_club, state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, owner, worldSeed, world.rules, world.season, world.date, world.phase, null, JSON.stringify(world));
  return { id, offers: offersView(world) };
}

/** The clubs on offer: a new manager's first choice, or the job offers after a dismissal. */
function offeredClubs(world: World): number[] {
  return world.jobOffers?.dismissed ? world.jobOffers.clubs : Football.clubOffers(world);
}

function offersView(world: World, ids = offeredClubs(world)) {
  return ids.map((id) => {
    const club = Football.clubById(world, id);
    const squad = Football.squadOf(world, id);
    const levels = squad.map(Football.playerLevel).sort((a, b) => b - a).slice(0, 11);
    return {
      id,
      name: club.name,
      short: club.short,
      crest: club.crest,
      ground: { name: club.ground.name, capacity: Football.groundCapacity(club.ground) },
      tier: club.tier,
      reputation: club.reputation,
      cash: club.cash,
      squad: squad.length,
      strength: round1(levels.reduce((a, b) => a + b, 0) / levels.length)
    };
  });
}

export function offers(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  if (world.userClub !== null) throw new MatchError(409, "This world already has a manager");
  return { offers: offersView(world) };
}

export function chooseClub(db: Db, owner: string, id: string, clubId: number) {
  const world = load(db, owner, id);
  if (world.userClub !== null) throw new MatchError(409, "This world already has a manager");
  if (!offeredClubs(world).includes(clubId)) throw new MatchError(400, "That club is not offered");
  if (world.jobOffers?.dismissed) {
    const news: Football.News[] = [];
    Football.acceptJob(world, clubId, news);
    world.news.push(...news);
  } else {
    Football.takeClub(world, clubId);
  }
  save(db, id, world);
  return overview(db, owner, id);
}

/** Watch the world without a club until the member takes one. */
export function observe(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  try {
    Football.observe(world);
  } catch (err) {
    throw new MatchError(409, (err as Error).message);
  }
  save(db, id, world);
  return overview(db, owner, id);
}

export function deleteWorld(db: Db, owner: string, id: string) {
  const row = loadRow(db, owner, id);
  if (row.owner_id !== owner) throw new MatchError(403, "Only the world's owner can delete it; leave it instead");
  db.prepare("DELETE FROM football_worlds WHERE id = ? AND owner_id = ?").run(id, owner);
  sweepPictures(db);
}

/** The match of the day kept for an observer to watch, or the member's own. */
export function keptToday(world: World): Fixture | null {
  return world.userClub === null ? (world.observer ? Football.featuredFixture(world) : null) : Football.nextFixtureOf(world, world.userClub);
}

/** A world that can be played on: the member manages a club, or watches. */
function playable(world: World) {
  if (world.userClub === null && !world.observer) throw new MatchError(409, "Choose a club first");
}

function ownClub(world: World): Club {
  if (world.userClub === null) throw new MatchError(409, "Choose a club first");
  return Football.clubById(world, world.userClub);
}

export function overview(db: Db, owner: string, id: string) {
  const row = loadRow(db, owner, id);
  const world = focusOn(parseWorld(row.state), owner);
  const club = world.userClub === null ? null : Football.clubById(world, world.userClub);
  const next = upcoming(world);
  const recent = club
    ? world.fixtures.filter((f) => f.score && (f.home === club.id || f.away === club.id)).sort((a, b) => b.date - a.date).slice(0, 5)
    : [];
  const news = club
    ? world.news.filter((n) => n.club === club.id || MEMBER_NEWS.has(n.kind) || ((n.kind === "transfer" || n.kind === "swap" || n.kind === "bidVoid") && n.other === club.id) || n.kind === "champion" || n.kind === "cupWon" || (n.kind === "promoted" && n.season === world.season - 1)).slice(-30).reverse()
    : [];
  return {
    world: { ...worldMeta(row, world), shared: sharedView(db, row, world, owner), me: owner, pictures: pictureCount(db, world, id) },
    clubs: clubIndex(world),
    club: club && {
      id: club.id,
      name: club.name,
      short: club.short,
      crest: club.crest,
      tier: club.tier,
      reputation: club.reputation,
      ground: { ...club.ground, capacity: Football.groundCapacity(club.ground) },
      cash: club.cash,
      boardLoan: club.boardLoan,
      transferBan: club.transferBan,
      wageBudget: club.wageBudget,
      wages: Football.weeklyWages(world, club.id),
      transferBudget: club.transferBudget,
      tactics: club.tactics,
      board: boardOf(world, club)
    },
    next: next && { ...fixtureView(next), today: next.date === world.date, ground: groundLook(world.clubs.find((c) => c.id === next.home)!) },
    recent: recent.map(fixtureView),
    table: club ? Football.leagueTable(world, club.tier) : [],
    news: news.map((item) => newsView(world, item))
  };
}

/** News about the member themself, wherever they were at the time. */
const MEMBER_NEWS = new Set<Football.NewsKind>(["dismissed", "appointed", "jobOffer", "budgetRaised", "wagesRaised"]);

/** A news item with the names it mentions, for the page to say them. */
function newsView(world: World, item: Football.News) {
  const player = item.player !== undefined ? world.players[item.player] : undefined;
  const swapped = item.swapped !== undefined ? world.players[item.swapped] : undefined;
  const other = item.other !== undefined && item.kind !== "managerSacked" ? world.clubs.find((c) => c.id === item.other) : undefined;
  const manager = item.manager !== undefined ? world.managers[item.manager] : undefined;
  const coach = item.coach !== undefined ? world.coaches?.[item.coach] : undefined;
  return {
    ...item,
    playerName: player ? `${player.first} ${player.last}` : null,
    swappedName: swapped ? `${swapped.first} ${swapped.last}` : null,
    otherName: other?.name ?? null,
    managerName: manager ? `${manager.first} ${manager.last}` : coach ? `${coach.first} ${coach.last}` : null
  };
}

/** The board's objective for a club and how the season is going against it. */
function boardOf(world: World, club: Club) {
  const { outlook, position, played, clubs } = Football.outlookOf(world, club);
  const board = club.board!;
  return { objective: board.objective, warnings: board.warnings, position, clubs, played, outlook };
}

export function squad(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const players = Football.squadOf(world, club.id).map((p) => playerView(world, p));
  const side = Football.matchSide(world, club);
  return {
    players,
    tactics: club.tactics,
    // What would play now: the member's pick with anyone unavailable filled in.
    lineup: { eleven: side.eleven, bench: side.bench },
    chosen: club.lineup ?? null,
    slots: Football.FORMATION_SLOTS[club.tactics.formation]
  };
}

export function player(db: Db, owner: string, id: string, playerId: number) {
  const world = load(db, owner, id);
  const found = world.players[playerId];
  if (!found) throw new MatchError(404, "No such player");
  return { player: playerView(world, found) };
}

export function competitions(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const tables: Record<number, Football.TableRow[]> = {};
  for (const tier of [1, 2, 3, 4]) tables[tier] = Football.leagueTable(world, tier);
  return {
    clubs: clubIndex(world),
    tables,
    playoffs: world.fixtures.filter((f) => f.competition === "playoff").map(fixtureView),
    // This season's cups, round by round as they are drawn.
    cups: Object.fromEntries(Football.CUPS.map((cup) => [cup, world.fixtures.filter((f) => f.competition === cup).map(fixtureView)])),
    history: world.history.map((record) => ({
      season: record.season,
      champions: record.champions,
      promoted: record.promoted,
      relegated: record.relegated,
      playoffWinners: record.playoffWinners,
      cups: record.cups ?? {}
    }))
  };
}

export function fixtures(db: Db, owner: string, id: string, clubId?: number) {
  const world = load(db, owner, id);
  if (clubId === undefined && world.userClub === null && world.observer) {
    // An observer's fixtures: this season's matches of the day, played and to come.
    const kept = new Set((db.prepare("SELECT fixture FROM football_match_logs WHERE world_id = ? AND season = ?").all(id, world.season) as { fixture: number }[]).map((r) => r.fixture));
    const next = upcoming(world);
    if (next) kept.add(next.id);
    return {
      clubs: clubIndex(world),
      date: world.date,
      fixtures: world.fixtures.filter((f) => kept.has(f.id)).sort((a, b) => a.date - b.date).map(fixtureView)
    };
  }
  const club = clubId ?? ownClub(world).id;
  return {
    clubs: clubIndex(world),
    date: world.date,
    fixtures: world.fixtures.filter((f) => f.home === club || f.away === club).sort((a, b) => a.date - b.date).map(fixtureView)
  };
}

export interface TacticsInput {
  tactics: Football.Tactics;
  lineup: { eleven: number[]; bench: number[] } | null;
}

export function setTactics(db: Db, owner: string, id: string, input: TacticsInput) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    const club = ownClub(world);
    if (input.lineup) {
      const ids = [...input.lineup.eleven, ...input.lineup.bench].filter((pid) => pid);
      const own = (pid: number) => world.players[pid]?.club === club.id;
      if (!ids.every(own)) throw new MatchError(400, "A player in that line-up is not in your squad");
      if (new Set(ids).size !== ids.length) throw new MatchError(400, "A player is named twice");
      if (input.lineup.eleven.length !== 11) throw new MatchError(400, "A line-up has eleven places");
    }
    club.tactics = input.tactics;
    club.lineup = input.lineup;
    save(db, id, world);
    return squad(db, owner, id);
  })();
}

// ── Playing ───────────────────────────────────────────────────────────────

export interface PlayInput {
  /** The date the page expects to play: a stale page or a second tap is refused. */
  season: number;
  date: number;
  /** Stop the member's match at half-time. */
  watch: boolean;
}

function insertLedger(db: Db, id: string, entries: Football.LedgerEntry[]) {
  const insert = db.prepare("INSERT INTO football_ledger (world_id, club, season, date, kind, amount, ref) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const e of entries) insert.run(id, e.club, e.season, e.date, e.kind, e.amount, e.ref ?? null);
}

export function store(db: Db, id: string, world: World, result: Football.DateResult, closed: boolean) {
  insertLedger(db, id, result.ledger);
  const keepLog = db.prepare(`
    INSERT INTO football_match_logs (world_id, fixture, season, state) VALUES (?, ?, ?, ?)
    ON CONFLICT (world_id, fixture) DO UPDATE SET state = excluded.state
  `);
  for (const [fixture, state] of Object.entries(result.matches)) keepLog.run(id, Number(fixture), result.season, JSON.stringify(state));
  if (closed) {
    // The guard: one row per date, or the transaction fails and nothing is kept.
    db.prepare("INSERT INTO football_dates (world_id, season, date) VALUES (?, ?, ?)").run(id, result.season, result.date);
  }
  if (result.record) {
    // A season over: old logs go unless starred, and other clubs' old ledger rows.
    db.prepare("DELETE FROM football_match_logs WHERE world_id = ? AND season <= ? AND starred = 0").run(id, world.season - 1 - LOG_SEASONS);
    // Members' clubs keep their whole ledger.
    const kept = Football.memberClubs(world);
    const keep = kept.length ? kept : [-1];
    db.prepare(`DELETE FROM football_ledger WHERE world_id = ? AND season < ? AND club NOT IN (${keep.map(() => "?").join(", ")})`).run(id, world.season - 1, ...keep);
  }
  save(db, id, world);
}

function expectDate(world: World, input: { season: number; date: number }) {
  if (world.season !== input.season || world.date !== input.date) {
    throw new MatchError(409, "That date has already been played", "move.refused");
  }
}

/** Plays the next date. A member watching their own match gets it back at half-time. */
/** A shared world's dates play when everyone is ready (football-shared.ts). */
function notShared(db: Db, id: string) {
  if (isShared(db, id)) throw new MatchError(409, "In a shared world the date plays when everyone is ready", "move.refused");
}

export function playNext(db: Db, owner: string, id: string, input: PlayInput) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    notShared(db, id);
    playable(world);
    if (world.paused) throw new MatchError(409, "Your match is waiting at half-time", "move.refused");
    expectDate(world, input);
    const mine = Football.nextFixtureOf(world, world.userClub);
    const kept = keptToday(world);
    const result = Football.playDate(world, {
      ...(mine && input.watch ? { pause: mine.id } : {}),
      ...(kept ? { keep: [kept.id] } : {})
    });
    // playDate may have paused the member's match; the check above can't see that.
    const paused = pausedFixture(world);
    store(db, id, world, result, paused === null);
    return { ...dateView(world, result), paused, featured: world.userClub === null && kept ? kept.id : null };
  })();
}

export interface ResumeInput {
  season: number;
  date: number;
  changes: Football.HalfTimeChanges;
}

/** Keeps the member's open match's log as it now stands. */
function keepOpen(db: Db, id: string, world: World) {
  const paused = world.paused!;
  store(db, id, world, { season: world.season, date: world.date, fixtures: [], matches: { [paused.fixture]: paused.state as Football.MatchState }, ledger: [], news: [] }, false);
}

/** The member's half-time changes, then the second half, played but kept
 *  open while the member watches it (finish writes it into the world). */
export function resume(db: Db, owner: string, id: string, input: ResumeInput) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    if (!world.paused || world.paused.second) throw new MatchError(409, "No match is waiting at half-time", "move.refused");
    expectDate(world, input);
    Football.resumeMatch(world, input.changes);
    keepOpen(db, id, world);
    return { ok: true as const, paused: world.paused!.fixture };
  })();
}

export interface ChangeInput extends ResumeInput {
  /** The last log step the member saw before stopping the match. */
  step: number;
}

/** A change during play: the match from that moment on is played again. */
export function change(db: Db, owner: string, id: string, input: ChangeInput) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    if (!world.paused) throw new MatchError(409, "No match is being played", "move.refused");
    expectDate(world, input);
    try {
      Football.changeMatch(world, input.step, input.changes);
    } catch (err) {
      throw new MatchError(409, (err as Error).message, "move.refused");
    }
    keepOpen(db, id, world);
    return { ok: true as const, from: input.step + 1 };
  })();
}

/** The member's match as it stood after a step, for the change panel. */
export function matchNow(db: Db, owner: string, id: string, step: number) {
  const world = load(db, owner, id);
  if (!world.paused) throw new MatchError(409, "No match is being played", "move.refused");
  try {
    const state = Football.matchAt(world, step);
    return {
      phase: state.phase,
      sides: state.sides.map((s) => ({ club: s.club, tactics: s.tactics, slots: s.slots, bench: s.bench, subsLeft: s.subsLeft, energy: s.energy, booked: s.booked, played: s.played }))
    };
  } catch (err) {
    throw new MatchError(409, (err as Error).message, "move.refused");
  }
}

/** The member has seen the match to the end (or skipped it): it counts now,
 *  and the rest of the date is played. */
export function finish(db: Db, owner: string, id: string, input: { season: number; date: number }) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    if (!world.paused?.second) throw new MatchError(409, "No match is waiting to finish", "move.refused");
    expectDate(world, input);
    const result = Football.finishMatch(world);
    store(db, id, world, result, true);
    return { ...dateView(world, result), paused: null };
  })();
}

export interface PlayToInput {
  season: number;
  date: number;
  /** "season": to the end of this season; a number: until that date has been played. */
  until: "season" | number;
}

/** Plays date after date, the member's matches straight through, stopping at
 *  the target or at anything that needs the member. */
export function playTo(db: Db, owner: string, id: string, input: PlayToInput) {
  const start = db.transaction(() => {
    const world = load(db, owner, id);
    notShared(db, id);
    playable(world);
    if (world.paused) throw new MatchError(409, "Your match is waiting at half-time", "move.refused");
    expectDate(world, input);
    return world.season;
  })();
  let played = 0;
  let stop: string | null = null;
  // Each date its own transaction, so a long run never holds the database.
  for (let guard = 0; guard < Football.SEASON_DATES + 1; guard++) {
    const step = db.transaction(() => {
      const world = load(db, owner, id);
      if (world.season !== start) return "season";
      if (typeof input.until === "number" && world.date > input.until) return "date";
      const mine = Football.nextFixtureOf(world, world.userClub);
      const kept = keptToday(world);
      // An injured starter stops the run only when the member picks the side;
      // otherwise the assistant simply picks another.
      const picksOwn = mine !== null && Boolean(ownClub(world).lineup);
      const starters = mine && picksOwn ? new Set(Football.matchSide(world, ownClub(world)).eleven) : null;
      const result = Football.playDate(world, kept ? { keep: [kept.id] } : {});
      store(db, id, world, result, true);
      played++;
      if (result.record) return "season";
      // An injury to a starter needs the member.
      if (starters && result.fixtures.some((f) => f.id === mine!.id)) {
        const hurt = [...starters].some((pid) => (world.players[pid]?.injury ?? 0) > 0);
        if (hurt) return "injury";
      }
      return null;
    })();
    if (step) {
      stop = step;
      break;
    }
  }
  return { played, stop, overview: overview(db, owner, id) };
}

function pausedFixture(world: World): number | null {
  return world.paused?.fixture ?? null;
}

export function dateView(world: World, result: Football.DateResult) {
  const club = world.userClub;
  const mine = result.fixtures.find((f) => f.home === club || f.away === club) ?? null;
  return {
    season: result.season,
    date: result.date,
    fixture: mine ? fixtureView(mine) : null,
    results: result.fixtures.map((f) => ({ id: f.id, tier: f.tier, home: f.home, away: f.away, score: f.score })),
    record: result.record ? { season: result.record.season, champions: result.record.champions, promoted: result.record.promoted, relegated: result.record.relegated } : null,
    next: { season: world.season, date: world.date }
  };
}

/** One match of the member's: the fixture, its summary, the full log when kept,
 *  and the names of everyone in it; at half-time, both sides as they stand. */
export function match(db: Db, owner: string, id: string, fixtureId: number) {
  const world = load(db, owner, id);
  const fixture = world.fixtures.find((f) => f.id === fixtureId);
  const row = db.prepare("SELECT state, starred FROM football_match_logs WHERE world_id = ? AND fixture = ?").get(id, fixtureId) as { state: string; starred: number } | undefined;
  if (!fixture && !row) throw new MatchError(404, "No such match");
  const state = row ? (JSON.parse(row.state) as Football.MatchState) : null;
  const ids = new Set<number>();
  if (state) for (const side of state.sides) for (const pid of [...side.slots, ...side.bench, ...side.played]) if (pid) ids.add(pid);
  const people: Record<number, { first: string; last: string; position: string; level: number; number: number | null; age: number; photo: string | null }> = {};
  for (const pid of ids) {
    const p = world.players[pid];
    if (p) people[pid] = { first: p.first, last: p.last, position: Football.bestPosition(p).position, level: seen(world, p).level, number: p.number ?? null, age: p.age, photo: p.photo ?? null };
  }
  return {
    clubs: clubIndex(world),
    fixture: fixture ? { ...fixtureView(fixture), summary: fixture.summary } : null,
    halftime: world.paused?.fixture === fixtureId && !world.paused.second,
    /** The member's match still being watched after half-time. */
    open: world.paused?.fixture === fixtureId && !!world.paused.second,
    /** Changes may be made after this log step (the last change, or kick-off). */
    changeFrom: world.paused?.fixture === fixtureId ? Math.max(0, ((world.paused.base as Football.MatchState | undefined)?.log.length ?? 1) - 1) : null,
    starred: row ? row.starred === 1 : false,
    state: state && {
      phase: state.phase,
      score: state.score,
      sides: state.sides.map((s) => ({ club: s.club, tactics: s.tactics, slots: s.slots, bench: s.bench, subsLeft: s.subsLeft, energy: s.energy, booked: s.booked, played: s.played })),
      log: state.log,
      shootout: state.shootout
    },
    summary: state ? Football.summarize(state) : null,
    people,
    // The home ground, and the crowd in it (expected, while the match is unfinished).
    ...(() => {
      const home = fixture && world.clubs.find((c) => c.id === fixture.home);
      const away = fixture && world.clubs.find((c) => c.id === fixture.away);
      if (!home || !away) return { ground: null, crowd: null };
      return { ground: groundLook(home), crowd: fixture!.summary?.attendance ?? Football.attendance(world, home, away) };
    })()
  };
}

export function starMatch(db: Db, owner: string, id: string, fixtureId: number, starred: boolean) {
  loadRow(db, owner, id);
  const changed = db.prepare("UPDATE football_match_logs SET starred = ? WHERE world_id = ? AND fixture = ?").run(starred ? 1 : 0, id, fixtureId).changes;
  if (!changed) throw new MatchError(404, "No such match");
}

export function finances(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const rows = db.prepare(`
    SELECT season, kind, SUM(amount) AS amount, COUNT(*) AS entries FROM football_ledger
    WHERE world_id = ? AND club = ? GROUP BY season, kind ORDER BY season DESC
  `).all(id, club.id) as { season: number; kind: string; amount: number; entries: number }[];
  const balance = db.prepare(`
    SELECT season, date, SUM(amount) AS amount FROM football_ledger
    WHERE world_id = ? AND club = ? GROUP BY season, date ORDER BY season, date
  `).all(id, club.id) as { season: number; date: number; amount: number }[];
  const total = balance.reduce((sum, row) => sum + row.amount, 0);
  return {
    /** Cash before the first entry kept, so the page can draw the balance over time. */
    opening: club.cash - total,
    cash: club.cash,
    boardLoan: club.boardLoan,
    transferBan: club.transferBan,
    wageBudget: club.wageBudget,
    wages: Football.weeklyWages(world, club.id),
    transferBudget: club.transferBudget,
    byKind: rows,
    movements: balance
  };
}

// ── Transfers (docs/football-plan.md › Transfers, phase 2) ────────────────

export type TransferGroup = "GK" | "D" | "M" | "A";

export interface TransferQuery {
  group?: TransferGroup;
  /** The transfer list (default), the free agents, or every club's players. */
  source?: "list" | "free" | "all";
  free?: boolean;
  maxFee?: number;
  maxAge?: number;
}

const LIST_LIMIT = 100;

const WONT_COME = new Set<Football.TransferRefusal>(["tooBig", "tooFarDown", "notForSale", "ambition", "playingTime"]);
// Another member's player can be bid for: he ranks with the players the club can talk to.
const standing = (refusal: Football.TransferRefusal | null) => (refusal === null || refusal === "otherMember" ? 0 : WONT_COME.has(refusal) ? 2 : 1);

/** A change to the world outside the match calendar, in one transaction: a
 *  refusal by the rules comes back as a 409 naming it. */
function transact<T>(db: Db, owner: string, id: string, change: (world: World, ledger: Football.LedgerEntry[], news: Football.News[]) => T): T {
  return db.transaction(() => {
    const world = load(db, owner, id);
    ownClub(world);
    const ledger: Football.LedgerEntry[] = [];
    const news: Football.News[] = [];
    let answer: T;
    try {
      answer = change(world, ledger, news);
    } catch (err) {
      if (err instanceof Football.TransferRefused) throw new MatchError(409, err.code);
      throw err;
    }
    world.news.push(...news);
    insertLedger(db, id, ledger);
    save(db, id, world);
    return answer;
  })();
}

function rowOf(world: World, player: Player) {
  const best = Football.bestPosition(player);
  const sight = seen(world, player);
  return {
    id: player.id,
    first: player.first,
    last: player.last,
    age: player.age,
    nationality: player.nationality,
    position: best.position,
    level: sight.level,
    levelRange: sight.levelRange,
    value: sight.value,
    wage: player.contract.wage,
    /** His roster photo's name; the list shows his drawn face without one. */
    photo: player.photo ?? null
  };
}

/** Players in the market the member can see: the transfer list (spare
 *  players at a list price), the free agents, or every other club's players
 *  (a price is talked over). */
function marketOf(world: World, source: NonNullable<TransferQuery["source"]>): { player: Player; club: Club | null; fee: number | null }[] {
  if (source !== "all") return Football.transferList(world).filter((l) => (source === "free" ? l.club === null : l.club !== null));
  const listed = new Map(Football.transferList(world).filter((l) => l.club).map((l) => [l.player.id, l.fee]));
  const clubs = new Map(world.clubs.map((c) => [c.id, c]));
  return Object.values(world.players)
    .filter((p) => p.club !== null && p.club !== world.userClub && !p.loan)
    .map((p) => ({ player: p, club: clubs.get(p.club!)!, fee: listed.get(p.id) ?? null }));
}

export function transfers(db: Db, owner: string, id: string, query: TransferQuery) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const squad = Football.squadOf(world, club.id);
  const level = squad.map(Football.playerLevel).sort((a, b) => b - a).slice(0, 11);
  const clubLevel = level.reduce((a, b) => a + b, 0) / Math.max(1, level.length);
  const source = query.source ?? (query.free ? "free" : "list");
  const index = Football.marketIndex(world);
  const listings = marketOf(world, source)
    .filter((l) => !query.group || Football.groupOf(l.player) === query.group)
    .filter((l) => query.maxFee === undefined || (l.fee ?? 0) <= query.maxFee)
    .filter((l) => query.maxAge === undefined || l.player.age <= query.maxAge)
    // Players the club can talk to first, then those it can't afford, then
    // those who won't come; the better before the worse in each.
    .map((l) => {
      const terms = Football.termsFor(world, { player: l.player, club: l.club, fee: l.fee ?? 0 }, club, clubLevel);
      // A price to be talked over is only checked against the budget when offered.
      const refusal = Football.blockedFor(world, l.player, club, index) ?? (terms.refusal === "budget" && l.fee === null ? null : terms.refusal);
      return { l, terms, refusal };
    })
    .map((x) => ({ ...x, shown: seen(world, x.l.player).level }))
    .sort((a, b) => standing(a.refusal) - standing(b.refusal) || b.shown - a.shown)
    .slice(0, LIST_LIMIT);
  const listed = club.listed ?? {};
  return {
    clubs: clubIndex(world),
    window: Football.windowOpen(world.phase, world.date),
    budget: club.transferBudget,
    wages: Football.weeklyWages(world, club.id),
    wageBudget: club.wageBudget,
    squadSize: squad.length,
    squadMax: Football.SQUAD_MAX,
    squadFloor: Football.SQUAD_FLOOR,
    transferBan: club.transferBan,
    season: world.season,
    scoutCost: Football.SCOUT_COST[club.tier],
    market: listings.map(({ l, terms, refusal }) => ({
      ...rowOf(world, l.player),
      club: l.club?.id ?? null,
      fee: l.fee,
      askWage: terms.wage,
      refusal,
      // Spare players can be borrowed instead; null when he can be.
      loanRefusal: l.club ? Football.loanRefusal(world, l.player, club) : "notLoanable"
    })),
    loans: {
      in: squad.filter((p) => p.loan).length,
      out: Football.loanedOut(world, club.id).length,
      maxIn: Football.LOANS_IN,
      maxOut: Football.LOANS_OUT
    },
    loanedOut: Football.loanedOut(world, club.id).map((p) => ({ ...rowOf(world, p), club: p.club, until: p.contract.until, canRenew: Football.canRenew(world, p) })),
    mine: squad
      .map((p) => ({
        ...rowOf(world, p),
        listed: listed[p.id] ?? null,
        releaseCost: Football.releaseCost(world, p),
        until: p.contract.until,
        canRenew: !p.loan && Football.canRenew(world, p),
        morale: Math.round(p.morale),
        loanFrom: p.loan?.from ?? null,
        forLoan: (club.forLoan ?? []).includes(p.id),
        /** Promised in a deal whose fee is agreed: he stays put till it's done or off. */
        held: Football.heldFor(world, p.id) !== null
      }))
      .sort((a, b) => b.level - a.level),
    // Bids for the member's own players (a shared world holds everyone's).
    bids: (world.bids ?? []).filter((bid) => world.players[bid.player]?.club === club.id).map((bid) => ({
      player: bid.player,
      club: bid.club,
      fee: bid.fee,
      final: !!bid.final,
      approach: !!bid.approach,
      loan: !!bid.loan,
      /** From another member, who waits for the answer: no counter. */
      member: !!bid.member,
      /** The bidder's player who would come the other way, as the member sees him. */
      swap: bid.swap && world.players[bid.swap.player] ? rowOf(world, world.players[bid.swap.player]) : null,
      playerName: world.players[bid.player] ? `${world.players[bid.player].first} ${world.players[bid.player].last}` : ""
    })),
    myBids: myBids(world, club)
  };
}

/** What the member knows going into talks with a player: never the price or
 *  wage he'd settle for, only the list price if there is one, his value, a
 *  guide to the going wage, and how the talks stand. */
export function talks(db: Db, owner: string, id: string, playerId: number, kind: "join" | "renew") {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const found = world.players[playerId];
  if (!found) throw new MatchError(404, "No such player");
  const listed = Football.transferList(world).find((l) => l.player.id === playerId && l.club);
  const talk = Football.talkFor(world, playerId, kind, false);
  const blocked = kind === "join" ? Football.blockedFor(world, found, club) : null;
  // A full squad only rules out a plain signing: one player for another still goes.
  const swapOnly = blocked === "squadFull" && Football.blockedFor(world, found, club, undefined, true) === null;
  // What each of the member's own would count for there, those they'd take first.
  const swaps = kind === "join" && found.club !== null && (!blocked || swapOnly)
    ? Football.squadOf(world, club.id)
        .map((p) => ({ ...rowOf(world, p), ...Football.swapFor(world, p, found, club) }))
        .sort((a, b) => Number(a.refusal !== null) - Number(b.refusal !== null) || b.worth - a.worth || b.level - a.level)
    : [];
  const mine = talk?.swap ? world.players[talk.swap.player] : undefined;
  return {
    clubs: clubIndex(world),
    player: { ...rowOf(world, found), club: found.club, until: found.contract.until, morale: Math.round(found.morale) },
    listedFee: listed?.fee ?? null,
    guide: Football.wageGuide(world, found),
    maxYears: Football.maxYears(found),
    sellOnShares: Football.SELL_ON_SHARES,
    budget: club.transferBudget,
    // The wage of a player going the other way is free for the one coming in.
    wageRoom: Math.max(0, Math.round(club.wageBudget * 1.05) - Football.weeklyWages(world, club.id) + (mine?.contract.wage ?? 0)),
    blocked: swapOnly || (blocked === "squadFull" && talk?.swap) ? null : blocked,
    swapOnly,
    swaps,
    talk: talk
      ? {
          feeTries: talk.feeTries,
          wageTries: talk.wageTries,
          fee: talk.fee ?? null,
          sellOn: talk.sellOn ?? 0,
          swap: talk.swap ? { player: talk.swap.player, worth: talk.swap.worth, name: mine ? `${mine.first} ${mine.last}` : "" } : null,
          off: talk.off ?? null
        }
      : null
  };
}

export function offerFee(db: Db, owner: string, id: string, playerId: number, fee: number, sellOn: number, swap?: number) {
  return transact(db, owner, id, (world) => Football.offerFee(world, playerId, fee, sellOn, swap));
}

/** The member calls off a deal whose fee is agreed; the player held for it is free. */
export function callOff(db: Db, owner: string, id: string, playerId: number) {
  transact(db, owner, id, (world) => Football.callOff(world, playerId));
  return { ok: true as const };
}

export function offerTerms(db: Db, owner: string, id: string, playerId: number, wage: number, years: number) {
  return transact(db, owner, id, (world, ledger, news) => Football.offerTerms(world, playerId, wage, years, ledger, news));
}

/** The member buys a scout's report on a player. */
export function scoutPlayer(db: Db, owner: string, id: string, playerId: number) {
  return transact(db, owner, id, (world, ledger) => {
    const cost = Football.scout(world, playerId, ledger);
    return { cost, player: playerView(world, world.players[playerId]) };
  });
}

// ── Ground ──────────────────────────────────────────────────────────────────

/** How a ground looks, for its picture: 1 a local ground … 5 a bowl. */
function stageOf(capacity: number): 1 | 2 | 3 | 4 | 5 {
  return capacity < 8000 ? 1 : capacity < 15000 ? 2 : capacity < 25000 ? 3 : capacity < 40000 ? 4 : 5;
}

/** A ground as the pictures need it: its stands, lights and stage. */
function groundLook(club: Club) {
  const capacity = Math.round(Football.groundCapacity(club.ground));
  return {
    name: club.ground.name,
    stands: club.ground.stands.map((s) => ({ size: s.size, roof: s.roof })),
    floodlights: club.ground.floodlights,
    capacity,
    stage: stageOf(capacity),
    /** A roster's photo of the ground, by its picture name; null for the drawing. */
    photo: club.ground.photo ?? null
  };
}

const PROJECTS: Football.Project[] = [
  { kind: "stand", side: 0 }, { kind: "stand", side: 1 }, { kind: "stand", side: 2 }, { kind: "stand", side: 3 },
  { kind: "roof", side: 0 }, { kind: "roof", side: 1 }, { kind: "roof", side: 2 }, { kind: "roof", side: 3 },
  { kind: "floodlights" }, { kind: "training" }, { kind: "academy" }
];

/** The Ground page: the stands, the crowds, what is being built, and what could be. */
export function ground(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const capacity = Math.round(Football.groundCapacity(club.ground));
  const home = world.fixtures.filter((f) => f.season === world.season && f.home === club.id && f.summary);
  const crowds = home.map((f) => f.summary!.attendance);
  return {
    name: club.ground.name,
    stands: club.ground.stands.map((stand, side) => ({ ...stand, seats: Football.sideSeats(club.ground, side) })),
    floodlights: club.ground.floodlights,
    photo: club.ground.photo ?? null,
    capacity,
    inUse: Football.seatsInUse(club),
    stage: stageOf(capacity),
    crowdLimit: Football.crowdLimit(club.reputation),
    averageCrowd: crowds.length ? Math.round(crowds.reduce((a, b) => a + b, 0) / crowds.length) : null,
    reputation: club.reputation,
    trainingGround: Football.trainingLevel(club),
    trainingMax: Football.TRAINING_MAX,
    academy: Football.academyLevel(club),
    academyMax: Football.ACADEMY_MAX,
    works: club.works ?? null,
    cash: club.cash,
    upkeep: Football.upkeep(club),
    projects: PROJECTS.map((project) => {
      const price = Football.quote(club, project);
      if (!price) return null;
      const added = project.kind === "stand" ? Football.sideSeats(club.ground, project.side, price.size) - Football.sideSeats(club.ground, project.side) : 0;
      return { project, ...price, added };
    }).filter((p) => p !== null)
  };
}

export function build(db: Db, owner: string, id: string, project: Football.Project) {
  transact(db, owner, id, (world, ledger, news) => Football.startWorks(world, ownClub(world), project, ledger, news));
  return { ok: true as const };
}

// ── Training ────────────────────────────────────────────────────────────────

function coachView(world: World, coach: Football.Coach) {
  return {
    id: coach.id,
    first: coach.first,
    last: coach.last,
    nationality: coach.nationality,
    age: coach.age,
    development: coach.development,
    fitness: coach.fitness,
    discipline: coach.discipline,
    motivation: coach.motivation,
    wage: coach.wage,
    until: coach.until,
    canRenew: coach.club !== null && coach.until <= world.season,
    dismissCost: coach.club !== null ? Football.dismissCost(world, coach) : 0
  };
}

/** The Training page: the member's staff, what it comes to, the training, and
 *  the coaches free to hire. A world from before coaches gets them here. */
export function training(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  Football.ensureCoaches(world);
  const coaching = Football.coachingOf(world, club.id);
  return {
    season: world.season,
    staffMax: Football.STAFF_MAX,
    training: coaching.training,
    coaching: {
      development: coaching.development,
      fitness: coaching.fitness,
      discipline: coaching.discipline,
      motivation: coaching.motivation
    },
    /** Each effect against an average staff on normal training (1 = the same). */
    effects: {
      growth: round2(Football.growthFactor(coaching)),
      recovery: round2(Football.recoveryFactor(coaching)),
      injuries: round2(Football.injuryFactor(coaching)),
      bench: round2(Football.benchFactor(coaching)),
      mood: Math.round(Football.moraleTarget(coaching))
    },
    wages: Football.weeklyWages(world, club.id),
    wageBudget: club.wageBudget,
    trainingGround: { level: Football.trainingLevel(club), max: Football.TRAINING_MAX, bonus: Football.trainingLevel(club) - 2 },
    academy: academyView(world, club),
    staff: Football.staffOf(world, club.id).map((c) => coachView(world, c)),
    free: Football.freeCoaches(world)
      .sort((a, b) => b.wage - a.wage)
      .map((c) => coachView(world, c))
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function setTraining(db: Db, owner: string, id: string, value: Football.Training) {
  transact(db, owner, id, (world) => Football.setTraining(world, value));
  return { ok: true as const };
}

/** The academy: its level, and this summer's prospects with their potential
 *  read as closely as the academy allows. */
function academyView(world: World, club: Club) {
  const level = Football.academyLevel(club);
  const spread = Football.prospectSpread(level);
  const squad = Object.values(world.players).filter((p) => p.club === club.id).length;
  return {
    level,
    max: Football.ACADEMY_MAX,
    intake: Football.prospectCount(level),
    squad,
    squadMax: Football.SQUAD_MAX,
    prospects: (world.prospects ?? []).map((p) => {
      const rng = Football.rngFor(world.seed, "prospect", p.id);
      const centre = p.potential + (rng.next() * 2 - 1) * spread * 0.5;
      return {
        id: p.id,
        first: p.first,
        last: p.last,
        age: p.age,
        position: Football.bestPosition(p).position,
        level: round1(Football.playerLevel(p)),
        potential: [round1(Math.max(Football.playerLevel(p), centre - spread)), round1(Math.min(20, centre + spread))] as [number, number],
        wage: p.contract.wage,
        until: p.contract.until
      };
    })
  };
}

export function signProspect(db: Db, owner: string, id: string, player: number) {
  transact(db, owner, id, (world) => Football.signProspect(world, player));
  return { ok: true as const };
}

export function releaseProspect(db: Db, owner: string, id: string, player: number) {
  transact(db, owner, id, (world) => Football.releaseProspect(world, player));
  return { ok: true as const };
}

export function hireCoach(db: Db, owner: string, id: string, coachId: number) {
  transact(db, owner, id, (world, _ledger, news) => Football.hireCoach(world, coachId, news));
  return { ok: true as const };
}

export function renewCoach(db: Db, owner: string, id: string, coachId: number) {
  transact(db, owner, id, (world) => Football.renewCoach(world, coachId));
  return { ok: true as const };
}

export function dismissCoach(db: Db, owner: string, id: string, coachId: number) {
  const cost = transact(db, owner, id, (world, ledger, news) => Football.dismissCoach(world, coachId, ledger, news));
  return { ok: true as const, cost };
}

export function borrowPlayer(db: Db, owner: string, id: string, playerId: number) {
  transact(db, owner, id, (world, _ledger, news) => Football.borrow(world, playerId, news));
  return { ok: true as const };
}

export function offerForLoan(db: Db, owner: string, id: string, playerId: number, on: boolean) {
  transact(db, owner, id, (world) => Football.setForLoan(world, playerId, on));
  return { ok: true as const };
}

export function renewContract(db: Db, owner: string, id: string, playerId: number, wage: number, years: number) {
  return transact(db, owner, id, (world, _ledger, news) => Football.offerRenewal(world, playerId, wage, years, news));
}

export function listPlayer(db: Db, owner: string, id: string, playerId: number, price: number | null) {
  transact(db, owner, id, (world) => Football.setListed(world, playerId, price));
  return { ok: true };
}

/** Takes or turns down a bid, or names a higher fee: the bidder then buys,
 *  comes back with its last word, or walks away. */
/** The member's own bids for other members' players, waiting for an answer. */
function myBids(world: World, club: Club) {
  return (world.bids ?? []).filter((bid) => bid.member && bid.club === club.id).map((bid) => {
    const player = world.players[bid.player];
    return { player: bid.player, club: player?.club ?? null, fee: bid.fee, swap: bid.swap && world.players[bid.swap.player] ? rowOf(world, world.players[bid.swap.player]) : null, playerName: player ? `${player.first} ${player.last}` : "" };
  });
}

/** A bid for another member's player (football-shared.ts › Shared worlds). */
export function bidForPlayer(db: Db, owner: string, id: string, playerId: number, fee: number, swap?: number) {
  transact(db, owner, id, (world) => {
    Football.bidForPlayer(world, playerId, fee, swap);
  });
  return { ok: true as const };
}

export function withdrawBid(db: Db, owner: string, id: string, playerId: number) {
  transact(db, owner, id, (world) => {
    Football.withdrawBid(world, playerId);
  });
  return { ok: true as const };
}

export function answerBid(db: Db, owner: string, id: string, playerId: number, bidder: number, accept: boolean, counter?: number) {
  const answer = transact(db, owner, id, (world, ledger, news) => {
    if (counter !== undefined) {
      const outcome = Football.counterBid(world, playerId, bidder, counter, ledger, news);
      // The bidder's last word, when it came back with one.
      const fee = world.bids?.find((b) => b.player === playerId && b.club === bidder)?.fee ?? counter;
      return { outcome, fee };
    }
    const fee = world.bids?.find((b) => b.player === playerId && b.club === bidder)?.fee ?? 0;
    if (accept) Football.acceptBid(world, playerId, bidder, ledger, news);
    else Football.declineBid(world, playerId, bidder);
    return { outcome: accept ? ("sold" as const) : ("declined" as const), fee };
  });
  return { ok: true, ...answer };
}

export function releasePlayer(db: Db, owner: string, id: string, playerId: number) {
  const cost = transact(db, owner, id, (world, ledger, news) => Football.release(world, playerId, ledger, news));
  return { cost };
}

// ── The board (docs/football-plan.md › The board) ─────────────────────────

const BOARD_NEWS = new Set<Football.NewsKind>(["boardWarning", "boardLoan", "transferBan", "forcedSale", "objectiveWarning", "dismissed", "appointed", "jobOffer", "budgetRaised", "wagesRaised"]);

export function askBoard(db: Db, owner: string, id: string, kind: Football.BudgetKind, amount: number) {
  return transact(db, owner, id, (world, _ledger, news) => Football.askBoard(world, kind, amount, news));
}

export function moveBudget(db: Db, owner: string, id: string, from: Football.BudgetKind, amount: number) {
  return transact(db, owner, id, (world) => Football.moveBudget(world, from, amount));
}

export function board(db: Db, owner: string, id: string) {
  const world = load(db, owner, id);
  const club = ownClub(world);
  const career = world.career ?? { reputation: club.reputation, seasons: [], dismissals: 0 };
  return {
    clubs: clubIndex(world),
    clubReputation: club.reputation,
    reputationMove: club.reputationMove ?? null,
    crowdLimit: Football.crowdLimit(club.reputation),
    board: boardOf(world, club),
    career: { reputation: career.reputation, dismissals: career.dismissals, seasons: [...career.seasons].reverse() },
    offers: world.jobOffers && !world.jobOffers.dismissed ? offersView(world, world.jobOffers.clubs) : [],
    jobOffersOn: world.settings?.jobOffers !== false,
    money: {
      transferBudget: club.transferBudget,
      wageBudget: club.wageBudget,
      wages: Football.weeklyWages(world, club.id),
      cash: club.cash,
      confidence: Football.confidenceOf(world, club),
      canAsk: Football.canAsk(world, club),
      weeksLeft: Football.weeksLeft(world)
    },
    messages: world.news
      .filter((n) => BOARD_NEWS.has(n.kind) && (n.club === club.id || MEMBER_NEWS.has(n.kind)))
      .slice(-30)
      .reverse()
      .map((item) => newsView(world, item))
  };
}

export function takeJob(db: Db, owner: string, id: string, clubId: number) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    ownClub(world);
    if (world.paused) throw new MatchError(409, "Finish the match first");
    if (!world.jobOffers?.clubs.includes(clubId)) throw new MatchError(400, "That club is not offered");
    const news: Football.News[] = [];
    Football.acceptJob(world, clubId, news);
    world.news.push(...news);
    save(db, id, world);
    return { ok: true as const };
  })();
}

export function turnDownJobs(db: Db, owner: string, id: string) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    ownClub(world);
    Football.declineJobs(world);
    save(db, id, world);
    return { ok: true as const };
  })();
}

export function setJobOffers(db: Db, owner: string, id: string, on: boolean) {
  return db.transaction(() => {
    const world = load(db, owner, id);
    world.settings = { ...(world.settings ?? {}), jobOffers: on };
    save(db, id, world);
    return { ok: true as const };
  })();
}
