// Football Dynasty's calls to the server (apps/server/src/football.ts). The
// server owns the world; these are the views it sends and the decisions the
// page sends back.
import type { Football } from "@isputnik/games-engine";
import { API_BASE, apiFetch } from "../../api";

type Name = { en: string; ru: string };

export interface ClubRef {
  id: number;
  name: Name;
  short: string;
  crest: Football.Crest;
  tier: number;
}

export interface WorldMeta {
  id: string;
  season: number;
  date: number;
  phase: Football.World["phase"];
  rules: number;
  /** Watching the world without a club (observer mode). */
  observer: boolean;
  /** The imported roster the world was made from, if any. */
  roster: { name?: string; season?: string } | null;
  paused: number | null;
  /** Past half-time: the member's match is still being watched. */
  pausedSecond: boolean;
  club: ClubRef | null;
  dismissed: boolean;
  jobOffers: number;
  windowOpen: boolean;
  createdAt: string;
  updatedAt: string;
  position?: number | null;
  /** A shared world: who is in it, who is ready, its schedule; null when it's the member's alone. */
  shared: SharedView | null;
}

export interface OverviewWorld extends WorldMeta {
  /** The member asking. */
  me: string;
  /** A world from a roster with pictures: how many players name one, and how many were uploaded. */
  pictures: { named: number; kept: number } | null;
}

/** A shared world as the member sees it (docs/football-plan.md › Shared worlds). */
export interface SharedView {
  owner: { id: string; name: string };
  isOwner: boolean;
  /** The member asking. */
  me: string;
  members: { id: string; name: string; club: number | null; observer: boolean; playing: boolean; ready: boolean }[];
  invited: { id: string; name: string }[];
  schedule: { at: string; timeZone: string; due: string } | null;
}

export interface Invitation {
  id: string;
  from: { id: string; name: string };
  season: number;
  roster: { name?: string; season?: string } | null;
  members: number;
  createdAt: string;
}

export interface Offer {
  id: number;
  name: Name;
  short: string;
  crest: Football.Crest;
  ground: { name: Name; capacity: number };
  tier: 1 | 2 | 3 | 4;
  reputation: number;
  cash: number;
  squad: number;
  strength: number;
}

export type Outlook = "start" | "onCourse" | "behind" | "wellBehind";

export interface BoardStanding {
  objective: Football.Objective;
  warnings: number;
  position: number;
  clubs: number;
  played: number;
  outlook: Outlook;
}

export interface BoardView {
  clubs: ClubRef[];
  clubReputation: number;
  /** How the club's name moved last summer, and why. */
  reputationMove: { season: number; from: number; to: number; division: number; finish: number; ground: number } | null;
  crowdLimit: number;
  board: BoardStanding;
  career: { reputation: number; dismissals: number; seasons: Football.Verdict[] };
  offers: Offer[];
  jobOffersOn: boolean;
  /** The budgets, the board's faith (0–100) and whether it can be asked this half-season. */
  money: { transferBudget: number; wageBudget: number; wages: number; cash: number; confidence: number; canAsk: boolean; weeksLeft: number };
  messages: NewsItem[];
}

export type BudgetKind = "transfer" | "wages";
export interface BoardAnswer {
  outcome: "granted" | "partly" | "refused";
  granted: number;
  reason?: "cash" | "confidence";
}

export interface FixtureView {
  id: number;
  season: number;
  competition: "league" | "playoff" | Football.Cup;
  tier: number;
  date: number;
  home: number;
  away: number;
  round?: string;
  leg?: number;
  score: [number, number] | null;
  goals: Football.Goal[];
  cards: Football.Card[];
  shootout: [number, number] | null;
}

export interface Overview {
  world: OverviewWorld;
  clubs: ClubRef[];
  club: (ClubRef & {
    reputation: number;
    ground: Football.Ground & { capacity: number };
    cash: number;
    boardLoan: number;
    transferBan: boolean;
    wageBudget: number;
    wages: number;
    transferBudget: number;
    tactics: Football.Tactics;
    board: BoardStanding;
  }) | null;
  next: (FixtureView & { today: boolean; ground: GroundLook }) | null;
  recent: FixtureView[];
  table: Football.TableRow[];
  news: NewsItem[];
}

export type NewsItem = Football.News & { playerName: string | null; swappedName?: string | null; otherName: Name | null; managerName: string | null };

export interface MarketRow {
  id: number;
  first: string;
  last: string;
  age: number;
  nationality: string;
  position: Football.Position;
  level: number;
  /** A guess, for a player not scouted; null when the level is known. */
  levelRange: [number, number] | null;
  value: number;
  wage: number;
  /** His roster photo's name; null for the drawn face. */
  photo: string | null;
}

export type GroundProject = { kind: "stand" | "roof"; side: 0 | 1 | 2 | 3 } | { kind: "floodlights" } | { kind: "training" } | { kind: "academy" };
export type GroundWorks =
  | { kind: "stand"; side: 0 | 1 | 2 | 3; size: number; left: number; cost: number }
  | { kind: "roof"; side: 0 | 1 | 2 | 3; left: number; cost: number }
  | { kind: "floodlights"; left: number; cost: number }
  | { kind: "training" | "academy"; level: number; left: number; cost: number };

export interface GroundView {
  name: { en: string; ru: string };
  photo: string | null;
  /** Main, opposite, north end, south end. */
  stands: { size: 0 | 1 | 2 | 3 | 4; roof: boolean; seats: number }[];
  floodlights: boolean;
  capacity: number;
  inUse: number;
  /** 1 a local ground … 5 a bowl: which picture. */
  stage: 1 | 2 | 3 | 4 | 5;
  crowdLimit: number;
  averageCrowd: number | null;
  reputation: number;
  trainingGround: number;
  trainingMax: number;
  academy: number;
  academyMax: number;
  works: GroundWorks | null;
  cash: number;
  upkeep: number;
  projects: { project: GroundProject; cost: number; dates: number; size?: number; level?: number; added: number }[];
}

/** A ground as its pictures need it. */
export interface GroundLook {
  name: { en: string; ru: string };
  stands: { size: 0 | 1 | 2 | 3 | 4; roof: boolean }[];
  floodlights: boolean;
  capacity: number;
  stage: 1 | 2 | 3 | 4 | 5;
  /** A roster's photo of the ground (its picture name); null for the drawing. */
  photo: string | null;
}

export interface CoachView {
  id: number;
  first: string;
  last: string;
  nationality: string;
  age: number;
  development: number;
  fitness: number;
  discipline: number;
  motivation: number;
  wage: number;
  until: number;
  canRenew: boolean;
  dismissCost: number;
}

/** The youth academy and this summer's prospects (potential as the academy reads it). */
export interface AcademyView {
  level: number;
  max: number;
  /** Prospects put forward each summer. */
  intake: number;
  squad: number;
  squadMax: number;
  prospects: { id: number; first: string; last: string; age: number; position: string; level: number; potential: [number, number]; wage: number; until: number }[];
}

export interface TrainingView {
  season: number;
  staffMax: number;
  training: Football.Training;
  coaching: Record<Football.CoachSkill, number>;
  /** Against an average staff on normal training: 1 is the same. Mood is the level spirits settle at. */
  effects: { growth: number; recovery: number; injuries: number; bench: number; mood: number };
  wages: number;
  wageBudget: number;
  /** Each level above 2 adds its bonus to every coaching skill. */
  trainingGround: { level: number; max: number; bonus: number };
  academy: AcademyView;
  staff: CoachView[];
  free: CoachView[];
}

export interface TransfersView {
  clubs: ClubRef[];
  window: boolean;
  budget: number;
  wages: number;
  wageBudget: number;
  squadSize: number;
  squadMax: number;
  squadFloor: number;
  transferBan: boolean;
  season: number;
  scoutCost: number;
  /** `fee` is the list price; null for a player whose price is talked over. */
  market: (MarketRow & { club: number | null; fee: number | null; askWage: number; refusal: Football.TransferRefusal | null; loanRefusal: Football.TransferRefusal | null })[];
  mine: (MarketRow & { listed: number | null; releaseCost: number; until: number; canRenew: boolean; morale: number; loanFrom: number | null; forLoan: boolean; held: boolean })[];
  loans: { in: number; out: number; maxIn: number; maxOut: number };
  loanedOut: (MarketRow & { club: number | null; until: number; canRenew: boolean })[];
  bids: { player: number; club: number; fee: number; final: boolean; approach: boolean; loan: boolean; member: boolean; swap: MarketRow | null; playerName: string }[];
  /** The member's bids for other members' players (a shared world). */
  myBids: { player: number; club: number | null; fee: number; swap: MarketRow | null; playerName: string }[];
}

export interface TransferQuery {
  group?: "GK" | "D" | "M" | "A";
  source?: "list" | "free" | "all";
  maxAge?: number;
}

export type TalkKind = "join" | "renew";

export interface TalksView {
  clubs: ClubRef[];
  player: MarketRow & { club: number | null; until: number; morale: number };
  listedFee: number | null;
  guide: number;
  maxYears: number;
  sellOnShares: number[];
  budget: number;
  wageRoom: number;
  blocked: Football.TransferRefusal | null;
  /** The squad is full: only a deal with a player going the other way can be made. */
  swapOnly: boolean;
  /** The member's own players, and what each counts for with this club. */
  swaps: (MarketRow & Football.SwapView)[];
  talk: { feeTries: number; wageTries: number; fee: number | null; sellOn: number; swap: { player: number; worth: number; name: string } | null; off: "club" | "player" | null } | null;
}

export interface PlayerView {
  id: number;
  first: string;
  last: string;
  nationality: string;
  age: number;
  foot: Football.Foot;
  /** From an imported roster; null when the game numbers him. */
  number: number | null;
  /** His picture's name from an imported roster; null without one. */
  photo: string | null;
  positions: Partial<Record<Football.Position, 1 | 2>>;
  position: Football.Position;
  level: number;
  potential: [number, number];
  attrs: Record<Football.Attribute, number>;
  /** False for another club's player not scouted: then level, potential and
   *  attributes are guesses, shown as ranges. */
  scouted: boolean;
  levelRange: [number, number] | null;
  ranges: Record<Football.Attribute, [number, number]> | null;
  fitness: number;
  morale: number;
  injury: number;
  suspension: number;
  yellows: number;
  club: number | null;
  contract: { wage: number; until: number };
  value: number;
  stats: { apps: number; goals: number; assists: number; rating: number | null };
}

export interface Lineup {
  eleven: number[];
  bench: number[];
}

export interface SquadView {
  players: PlayerView[];
  tactics: Football.Tactics;
  lineup: Lineup;
  chosen: Lineup | null;
  slots: Football.Slot[];
}

export interface DateView {
  season: number;
  date: number;
  fixture: FixtureView | null;
  results: { id: number; tier: number; home: number; away: number; score: [number, number] | null }[];
  record: { season: number; champions: Record<number, number>; promoted: Record<number, number[]>; relegated: Record<number, number[]> } | null;
  next: { season: number; date: number };
  paused: number | null;
  /** An observer's match of the day just played, to watch. */
  featured?: number | null;
}

export interface MatchSideView {
  club: number;
  tactics: Football.Tactics;
  slots: number[];
  bench: number[];
  subsLeft: number;
  energy: Record<number, number>;
  booked: number[];
  played: number[];
}

export interface MatchView {
  clubs: ClubRef[];
  fixture: (FixtureView & { summary?: Football.MatchSummary }) | null;
  halftime: boolean;
  /** The member's match after half-time, still being watched: not yet counted. */
  open: boolean;
  /** Changes may be made after this log step; null for a match that isn't open. */
  changeFrom: number | null;
  starred: boolean;
  state: {
    phase: Football.MatchPhase;
    score: [number, number];
    sides: [MatchSideView, MatchSideView];
    log: Football.Step[];
    shootout?: unknown;
  } | null;
  summary: Football.MatchSummary | null;
  /** Everyone in the match; age and photo are for his face in the commentary. */
  people: Record<number, { first: string; last: string; position: string; level: number; number: number | null; age: number; photo: string | null }>;
  ground: GroundLook | null;
  crowd: number | null;
}

export interface Competitions {
  clubs: ClubRef[];
  tables: Record<number, Football.TableRow[]>;
  playoffs: FixtureView[];
  /** This season's cups, every tie drawn so far. */
  cups: Record<Football.Cup, FixtureView[]>;
  history: { season: number; champions: Record<number, number>; promoted: Record<number, number[]>; relegated: Record<number, number[]>; playoffWinners: Record<number, number>; cups: Partial<Record<Football.Cup, { winner: number; runnerUp: number }>> }[];
}

export interface Finances {
  opening: number;
  cash: number;
  boardLoan: number;
  transferBan: boolean;
  wageBudget: number;
  wages: number;
  transferBudget: number;
  byKind: { season: number; kind: string; amount: number; entries: number }[];
  movements: { season: number; date: number; amount: number }[];
}

const base = "/football/worlds";
const send = <T>(path: string, method: string, body?: unknown) =>
  apiFetch<T>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** A roster in the family's library (docs/football-plan.md › The library). */
export interface LibraryItem {
  id: string;
  name: string;
  owner: { id: string; name: string };
  clubs: number;
  players: number;
  /** Pictures its roster names, and how many of them are in. */
  pictures: { named: number; kept: number };
  /** Careers started from it, by anyone. */
  careers: number;
  updatedAt: string;
  /** Who added it, or an admin. */
  canEdit: boolean;
}

const library = "/football/library";

/** One picture a career's owner sets: a club's logo or ground photo, or a player's photo. */
export type PictureTarget = { kind: "logo" | "ground"; club: number } | { kind: "player"; player: number };

/** A club's pictures, as the Pictures window shows them. */
export interface PictureBoard {
  club: { id: number; name: { en: string; ru: string }; crest: Football.Crest; logo: string | null; ground: string | null; groundName: { en: string; ru: string } };
  players: { id: number; first: string; last: string; age: number; number: number | null; photo: string | null }[];
  /** A career from a library item the member may change: changes go to it, and every career from it. */
  item: { id: string; name: string } | null;
}

export const picturesApi = {
  board: (world: string, club: number) => apiFetch<PictureBoard>(`${base}/${world}/picture-board?club=${club}`),
  set: (world: string, target: PictureTarget, data: string) => send<{ name: string; shared: boolean }>(`${base}/${world}/picture`, "PUT", { target, data }),
  clear: (world: string, target: PictureTarget) => {
    const query = target.kind === "player" ? `kind=player&player=${target.player}` : `kind=${target.kind}&club=${target.club}`;
    return send<{ ok: true }>(`${base}/${world}/picture?${query}`, "DELETE");
  }
};

export const libraryApi = {
  list: () => apiFetch<{ items: LibraryItem[]; max: number }>(library),
  add: (roster: Football.Roster) => send<{ id: string }>(library, "POST", { roster }),
  replace: (id: string, roster: Football.Roster) => send<{ ok: true }>(`${library}/${id}`, "PUT", { roster }),
  remove: (id: string) => send<{ ok: true }>(`${library}/${id}`, "DELETE"),
  /** The picture names its roster gives, each with its largest size in bytes. */
  names: (id: string) => apiFetch<{ names: Record<string, number> }>(`${library}/${id}/names`),
  uploadPictures: (id: string, pictures: { name: string; data: string }[]) =>
    send<{ stored: number; skipped: { name: string; reason: string }[] }>(`${library}/${id}/pictures`, "POST", { pictures }),
  copy: (id: string) => send<{ id: string }>(`${library}/${id}/copy`, "POST"),
  /** A new career of the asker's own from the item. */
  start: (id: string) => send<{ id: string; offers: Offer[] }>(base, "POST", { library: id })
};

export const footballApi = {
  worlds: () => apiFetch<{ worlds: WorldMeta[]; invitations: Invitation[] }>(base),
  invite: (id: string, members: string[]) => send<{ invited: number }>(`${base}/${id}/invite`, "POST", { members }),
  join: (id: string) => send<{ id: string }>(`${base}/${id}/join`, "POST", {}),
  decline: (id: string) => send<{ ok: true }>(`${base}/${id}/decline`, "POST", {}),
  removeMember: (id: string, member: string) => send<{ ok: true }>(`${base}/${id}/members/${encodeURIComponent(member)}`, "DELETE"),
  ready: (id: string, at: { season: number; date: number }, ready: boolean) => send<{ played: DateView | null }>(`${base}/${id}/ready`, "POST", { ...at, ready }),
  playNow: (id: string, at: { season: number; date: number }) => send<{ played: DateView }>(`${base}/${id}/play-now`, "POST", at),
  schedule: (id: string, at: string | null, timeZone: string) =>
    send<{ schedule: SharedView["schedule"] }>(`${base}/${id}/schedule`, "PUT", { at, timeZone }),
  create: (roster?: Football.Roster) => send<{ id: string; offers: Offer[] }>(base, "POST", roster ? { roster } : {}),
  offers: (id: string) => apiFetch<{ offers: Offer[] }>(`${base}/${id}/offers`).then((r) => r.offers),
  choose: (id: string, club: number) => send<Overview>(`${base}/${id}/club`, "POST", { club }),
  observe: (id: string) => send<Overview>(`${base}/${id}/observe`, "POST", {}),
  remove: (id: string) => send<{ ok: true }>(`${base}/${id}`, "DELETE"),
  overview: (id: string) => apiFetch<Overview>(`${base}/${id}`),
  squad: (id: string) => apiFetch<SquadView>(`${base}/${id}/squad`),
  player: (id: string, player: number) => apiFetch<{ player: PlayerView }>(`${base}/${id}/players/${player}`).then((r) => r.player),
  setTactics: (id: string, tactics: Football.Tactics, lineup: Lineup | null) => send<SquadView>(`${base}/${id}/tactics`, "PUT", { tactics, lineup }),
  competitions: (id: string) => apiFetch<Competitions>(`${base}/${id}/competitions`),
  fixtures: (id: string) => apiFetch<{ clubs: ClubRef[]; date: number; fixtures: FixtureView[] }>(`${base}/${id}/fixtures`),
  finances: (id: string) => apiFetch<Finances>(`${base}/${id}/finances`),
  board: (id: string) => apiFetch<BoardView>(`${base}/${id}/board`),
  ground: (id: string) => apiFetch<GroundView>(`${base}/${id}/ground`),
  build: (id: string, project: GroundProject) => send<{ ok: true }>(`${base}/${id}/ground/build`, "POST", { project }),
  training: (id: string) => apiFetch<TrainingView>(`${base}/${id}/training`),
  setTraining: (id: string, training: Football.Training) => send<{ ok: true }>(`${base}/${id}/training`, "PUT", training),
  signProspect: (id: string, player: number) => send<{ ok: true }>(`${base}/${id}/academy/sign`, "POST", { player }),
  releaseProspect: (id: string, player: number) => send<{ ok: true }>(`${base}/${id}/academy/release`, "POST", { player }),
  hireCoach: (id: string, coach: number) => send<{ ok: true }>(`${base}/${id}/coaches`, "POST", { coach }),
  renewCoach: (id: string, coach: number) => send<{ ok: true }>(`${base}/${id}/coaches/${coach}/renew`, "POST", {}),
  dismissCoach: (id: string, coach: number) => send<{ ok: true; cost: number }>(`${base}/${id}/coaches/${coach}`, "DELETE"),
  askBoard: (id: string, kind: BudgetKind, amount: number) => send<BoardAnswer>(`${base}/${id}/board/ask`, "POST", { kind, amount }),
  moveBudget: (id: string, from: BudgetKind, amount: number) => send<{ transferBudget: number; wageBudget: number }>(`${base}/${id}/board/move`, "POST", { from, amount }),
  takeJob: (id: string, club: number) => send<{ ok: true }>(`${base}/${id}/board/jobs`, "POST", { club, accept: true }),
  turnDownJobs: (id: string) => send<{ ok: true }>(`${base}/${id}/board/jobs`, "POST", { accept: false }),
  setJobOffers: (id: string, on: boolean) => send<{ ok: true }>(`${base}/${id}/board/settings`, "PUT", { jobOffers: on }),
  play: (id: string, at: { season: number; date: number }, watch: boolean) => send<DateView>(`${base}/${id}/play`, "POST", { ...at, watch }),
  resume: (id: string, at: { season: number; date: number }, changes: Football.HalfTimeChanges) =>
    send<{ ok: true; paused: number }>(`${base}/${id}/resume`, "POST", { ...at, changes }),
  change: (id: string, at: { season: number; date: number }, step: number, changes: Football.HalfTimeChanges) =>
    send<{ ok: true; from: number }>(`${base}/${id}/change`, "POST", { ...at, step, changes }),
  matchNow: (id: string, step: number) => apiFetch<{ phase: Football.MatchPhase; sides: [MatchSideView, MatchSideView] }>(`${base}/${id}/match-now?step=${step}`),
  finish: (id: string, at: { season: number; date: number }) => send<DateView>(`${base}/${id}/finish`, "POST", at),
  playTo: (id: string, at: { season: number; date: number }, until: "season" | number) =>
    send<{ played: number; stop: string | null; overview: Overview }>(`${base}/${id}/play-to`, "POST", { ...at, until }),
  transfers: (id: string, query: TransferQuery) => {
    const params = new URLSearchParams();
    if (query.group) params.set("group", query.group);
    if (query.source) params.set("source", query.source);
    if (query.maxAge !== undefined) params.set("maxAge", String(query.maxAge));
    const search = params.toString();
    return apiFetch<TransfersView>(`${base}/${id}/transfers${search ? `?${search}` : ""}`);
  },
  talks: (id: string, player: number, kind: TalkKind) => apiFetch<TalksView>(`${base}/${id}/talks/${player}?kind=${kind}`),
  offerFee: (id: string, player: number, fee: number, sellOn: number, swap?: number) => send<Football.Answer>(`${base}/${id}/talks/fee`, "POST", { player, fee, sellOn, ...(swap !== undefined ? { swap } : {}) }),
  callOff: (id: string, player: number) => send<{ ok: true }>(`${base}/${id}/talks/call-off`, "POST", { player }),
  offerTerms: (id: string, player: number, wage: number, years: number, kind: TalkKind) =>
    send<Football.Answer>(`${base}/${id}/talks/${kind === "renew" ? "renew" : "terms"}`, "POST", { player, wage, years }),
  setListed: (id: string, player: number, price: number | null) => send<{ ok: true }>(`${base}/${id}/transfers/listed`, "PUT", { player, price }),
  answerBid: (id: string, player: number, club: number, accept: boolean, counter?: number) =>
    send<{ ok: true; outcome: "sold" | "declined" | "final" | "withdrawn"; fee: number }>(`${base}/${id}/transfers/bids`, "POST", { player, club, accept, ...(counter !== undefined ? { counter } : {}) }),
  scout: (id: string, player: number) => send<{ cost: number; player: PlayerView }>(`${base}/${id}/scout`, "POST", { player }),
  borrow: (id: string, player: number) => send<{ ok: true }>(`${base}/${id}/loans/borrow`, "POST", { player }),
  offerForLoan: (id: string, player: number, on: boolean) => send<{ ok: true }>(`${base}/${id}/loans/offered`, "PUT", { player, on }),
  memberBid: (id: string, player: number, fee: number, swap?: number) => send<{ ok: true }>(`${base}/${id}/transfers/member-bid`, "POST", { player, fee, ...(swap !== undefined ? { swap } : {}) }),
  withdrawBid: (id: string, player: number) => send<{ ok: true }>(`${base}/${id}/transfers/member-bid/withdraw`, "POST", { player }),
  release: (id: string, player: number) => send<{ cost: number }>(`${base}/${id}/transfers/release`, "POST", { player }),
  uploadPictures: (id: string, pictures: { name: string; data: string }[]) =>
    send<{ stored: number; skipped: { name: string; reason: string }[] }>(`${base}/${id}/pictures`, "POST", { pictures }),
  /** Where a player's picture is served (an <img> asks for it itself). */
  /** Where a picture a world's roster named is served. */
  pictureUrl: (id: string, name: string) => `${API_BASE}${base}/${id}/pictures/${encodeURIComponent(name)}`,
  match: (id: string, fixture: number) => apiFetch<MatchView>(`${base}/${id}/matches/${fixture}`)
};
