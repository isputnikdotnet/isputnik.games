import type { BoardState, Career, JobOffers } from "./board.js";
import type { Works } from "./ground.js";
import type { Cup } from "./calendar.js";
// The football world as plain JSON (docs/football-plan.md). The server stores
// it in rows; the engine reads and returns these shapes and never touches
// storage, the DOM or Node APIs.

/** Bumped by any change that alters outcomes; a world moves to a new version
 *  at its next season boundary. */
/** 2: the calendar with the cups' dates (calendar.ts › datesFromRules1). */
export const FOOTBALL_RULES = 2;

export const ATTRIBUTES = [
  "pace", "stamina", "strength",
  "passing", "crossing", "dribbling", "shooting", "tackling", "heading", "goalkeeping",
  "vision", "positioning", "composure", "workRate"
] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
export type Attributes = Record<Attribute, number>;
export const PHYSICAL: readonly Attribute[] = ["pace", "stamina", "strength"];

/** Where a player can stand. Sides (left/right) come from the slot, not the position. */
export const POSITIONS = ["GK", "CB", "FB", "DM", "CM", "WM", "AM", "W", "ST"] as const;
export type Position = (typeof POSITIONS)[number];
/** 2 natural, 1 can play; a position not listed is poor. */
export type Familiarity = 1 | 2;

export type Foot = "L" | "R" | "B";

export interface Contract {
  /** Weekly, in pounds. */
  wage: number;
  /** The last season the contract covers. */
  until: number;
}

export interface SeasonStats {
  apps: number;
  goals: number;
  assists: number;
  /** Sum of match ratings ×10, for an average. */
  ratingSum: number;
}

export interface Player {
  id: number;
  first: string;
  last: string;
  /** From an imported roster: the file name of his picture (roster.ts ›
   *  photoName), matched to the pictures uploaded with the roster. */
  photo?: string;
  nationality: string;
  age: number;
  foot: Foot;
  positions: Partial<Record<Position, Familiarity>>;
  attrs: Attributes;
  /** The best position rating this player can grow to. Hidden; shown as a range. */
  potential: number;
  /** 0–100; 100 is fresh. */
  fitness: number;
  /** 0–100; 50 is content. */
  morale: number;
  /** Dates still out injured. */
  injury: number;
  /** League matches still suspended. */
  suspension: number;
  /** Yellow cards this season. */
  yellows: number;
  club: number | null;
  contract: Contract;
  stats: SeasonStats;
  /** A share of the next fee he is sold for, owed to the club that sold him. */
  sellOn?: { club: number; percent: number };
  /** On loan: the club that owns him, and the last season of the loan. He
   *  plays for `club`; his wage is paid by the borrower. */
  loan?: { from: number; until: number };
  /** His shirt number, 1–99, from an imported roster; the 2D view numbers the rest. */
  number?: number;
}

export type Personality = "thrifty" | "ambitious" | "youth";
export type Style = "possession" | "direct" | "counter" | "defensive";

export interface Manager {
  id: number;
  first: string;
  last: string;
  nationality: string;
  age: number;
  formation: Formation;
  style: Style;
  /** 1–20: how well half-time and substitution choices fit the match. */
  tactical: number;
  personality: Personality;
  club: number | null;
}

/** A coach on the member's staff, or free to hire (training.ts). Each
 *  skill is 1–20; the best of the staff in each counts. */
export interface Coach {
  id: number;
  first: string;
  last: string;
  nationality: string;
  age: number;
  /** Young players grow. */
  development: number;
  /** Players recover, and come back from injury. */
  fitness: number;
  /** Players left out take it. */
  discipline: number;
  /** Players' spirits. */
  motivation: number;
  /** Weekly. */
  wage: number;
  /** The last season of his contract. */
  until: number;
  club: number | null;
}

export type TrainingFocus = "balanced" | "fitness" | "attack" | "defence" | "technique";
export interface Training {
  focus: TrainingFocus;
  /** 0 light, 1 normal, 2 hard. */
  intensity: 0 | 1 | 2;
}

export const FORMATIONS = ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "5-3-2"] as const;
export type Formation = (typeof FORMATIONS)[number];

/** Slider steps: mentality −2…2, the others 0…2 (low, normal, high). */
export interface Tactics {
  formation: Formation;
  mentality: -2 | -1 | 0 | 1 | 2;
  tempo: 0 | 1 | 2;
  width: 0 | 1 | 2;
  pressing: 0 | 1 | 2;
  line: 0 | 1 | 2;
}

export interface Crest {
  shape: number;
  primary: string;
  secondary: string;
  emblem: number;
  /** 0 plain, 1 stripes, 2 halves, 3 band. */
  pattern: number;
  /** From an imported roster: the file name of the club's logo picture
   *  (roster.ts › photoName), worn in place of the drawn crest. */
  logo?: string;
}

/** 0 none, 1 terrace, 2 small stand, 3 large stand, 4 two-tier. */
export type StandSize = 0 | 1 | 2 | 3 | 4;
export interface Stand {
  size: StandSize;
  roof: boolean;
}
export interface Ground {
  name: { en: string; ru: string };
  /** Main, opposite, north end, south end. */
  stands: [Stand, Stand, Stand, Stand];
  floodlights: boolean;
  /** From an imported roster: the file name of a photo of the ground. */
  photo?: string;
}

export interface Club {
  id: number;
  name: { en: string; ru: string };
  short: string;
  crest: Crest;
  ground: Ground;
  tier: 1 | 2 | 3 | 4;
  /** 1–100. */
  reputation: number;
  manager: number;
  personality: Personality;
  tactics: Tactics;
  /** Pounds; the sum of the club's ledger. */
  cash: number;
  /** What the club owes the board. */
  boardLoan: number;
  transferBan: boolean;
  /** Set by the board each summer. */
  wageBudget: number;
  transferBudget: number;
  /** The member's own pick for the next match, slot by slot; null lets the
   *  manager pick (always, for an AI club). Missing or unavailable players are
   *  filled in by the manager's pick. */
  lineup?: { eleven: number[]; bench: number[] } | null;
  /** The member's players on the transfer list: player id → asking price. */
  listed?: Record<number, number>;
  /** The member's players offered for loan. */
  forLoan?: number[];
  /** The member's training (training.ts); AI clubs train as average. */
  training?: Training;
  /** Building under way (ground.ts). */
  works?: Works;
  /** 1–5; when unset, the division's usual (ground.ts). */
  trainingGround?: number;
  /** The youth academy, 1–5; 1 when unset (academy.ts). */
  academy?: number;
  /** How the reputation moved last summer, and why (season.ts). */
  reputationMove?: { season: number; from: number; to: number; division: number; finish: number; ground: number };
  /** This season's objective and the warnings so far (board.ts). */
  board?: BoardState;
}

/** An AI club's offer for one of the member's players: a listed one, or an
 *  approach for one who isn't. */
export interface Bid {
  player: number;
  club: number;
  fee: number;
  season: number;
  /** The date it was made; it lapses two dates later or when the window shuts. */
  date: number;
  /** The most the bidder will pay (hidden from the member). */
  max?: number;
  /** The bidder has answered a counter-offer: this fee is its last word. */
  final?: boolean;
  /** Made for a player who isn't listed. */
  approach?: boolean;
  /** An offer to take him on loan until the season ends, not to buy him. */
  loan?: boolean;
  /** Made by another member of a shared world: they answer it, not the game. */
  member?: boolean;
  /** A member's bid: the bidder's player who goes the other way, at his value
   *  when it was made. The fee is then the cash beside him, and may be
   *  negative: the bidder asks for cash. */
  swap?: { player: number; worth: number };
}

/** The member's talks with a player (and, for a transfer, his club). They
 *  last while the window they began in is open, or the season for a renewal. */
export interface Talk {
  player: number;
  kind: "join" | "renew" | "loan";
  /** windowKey() when they began. */
  key: string;
  /** Offers turned down so far: the club's over the fee, the player's over the wage. */
  feeTries: number;
  wageTries: number;
  /** The fee and sell-on share agreed with his club. */
  fee?: number;
  /** One of the member's players who goes the other way, what he counts for,
   *  and the club that takes him (swaps.ts). The fee is then the cash beside him. */
  swap?: { player: number; worth: number; club: number };
  sellOn?: number;
  /** Who broke the talks off; nothing more until the next window. */
  off?: "club" | "player";
}

export type Competition = "league" | "playoff" | Cup;

export interface Goal {
  club: number;
  player: number;
  assist: number | null;
  minute: number;
  penalty?: true;
  own?: true;
}
export interface Card {
  club: number;
  player: number;
  minute: number;
  red: boolean;
}

export interface TeamStats {
  shots: number;
  onTarget: number;
  xg: number;
  possession: number;
  passes: number;
  fouls: number;
  corners: number;
  yellows: number;
  reds: number;
}

export interface MatchSummary {
  goals: Goal[];
  cards: Card[];
  stats: [TeamStats, TeamStats];
  /** player id → rating ×10 (60 = 6.0). */
  ratings: Record<number, number>;
  attendance: number;
  /** Penalty shoot-out for a playoff final level after extra time. */
  shootout?: [number, number];
}

export interface Fixture {
  id: number;
  season: number;
  competition: Competition;
  tier: 1 | 2 | 3 | 4;
  /** Index into the season's dates. */
  date: number;
  home: number;
  away: number;
  /** Playoffs: "semi1" | "semi2" | "final", leg 1 or 2. */
  round?: string;
  leg?: 1 | 2;
  seed: number;
  score: [number, number] | null;
  summary: MatchSummary | null;
}

export interface TableRow {
  club: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export type LedgerKind =
  | "tickets" | "tv" | "prize" | "wages" | "upkeep"
  | "transferIn" | "transferOut" | "boardLoan" | "loanRepayment" | "release"
  | "sellOn" | "scouting" | "construction";

export interface LedgerEntry {
  club: number;
  season: number;
  date: number;
  kind: LedgerKind;
  /** Positive in, negative out. */
  amount: number;
  /** A player, fixture or other club it concerns. */
  ref?: number;
}

export type NewsKind =
  | "boardWarning" | "boardLoan" | "transferBan" | "forcedSale"
  | "transfer" | "freeAgent" | "released" | "retired" | "promoted" | "relegated" | "champion" | "bid"
  | "objectiveWarning" | "managerSacked" | "dismissed" | "jobOffer" | "appointed"
  | "renewed" | "contractEnding" | "contractEnded" | "loanOut" | "loanIn" | "loanBack" | "unhappy"
  | "coachHired" | "coachLeft" | "budgetRaised" | "wagesRaised" | "worksStarted" | "worksDone"
  | "cupDraw" | "cupOut" | "cupWon" | "prospectsLeft"
  | "swap" | "bidVoid";

export interface News {
  season: number;
  date: number;
  kind: NewsKind;
  club: number;
  player?: number;
  other?: number;
  amount?: number;
  /** The player who went the other way in a swap. */
  swapped?: number;
  /** Cup news: which cup, and the round. */
  cup?: Cup;
  round?: string;
  /** A manager it concerns (the one appointed, for a sacking). */
  manager?: number;
  /** A coach it concerns. */
  coach?: number;
}

export interface SeasonRecord {
  season: number;
  /** Final league tables by tier (1–4), clubs in order. */
  tables: Record<number, TableRow[]>;
  champions: Record<number, number>;
  promoted: Record<number, number[]>;
  relegated: Record<number, number[]>;
  playoffWinners: Record<number, number>;
  /** The cups' winners and runners-up (none in a season played before the cups). */
  cups?: Partial<Record<Cup, { winner: number; runnerUp: number }>>;
  topScorers: Record<number, { player: number; club: number; goals: number }[]>;
}

export type SeasonPhase = "season" | "playoffs" | "finished";

/** The member's match stopped at half-time: the rest of the date waits for it. */
export interface PausedMatch {
  fixture: number;
  /** The match engine's state (match.ts MatchState), plain JSON. */
  state: unknown;
  /** Players in either eleven on the date, for serving suspensions. */
  picked: number[];
  /** The match as it stood at the member's last change (kick-off, half-time
   *  or a change during play): a later change replays from here. */
  base?: unknown;
  /** Past half-time: the state runs to the final whistle, and the match is
   *  written into the world when the member has seen it (finishMatch). */
  second?: boolean;
}

export interface World {
  rules: number;
  seed: number;
  /** 1 for the first season; the UI shows it as a year. */
  season: number;
  phase: SeasonPhase;
  /** The next date to play. */
  date: number;
  /** The club the member in focus manages; null for none. */
  userClub: number | null;
  /** The member in focus (the server's member id), in a world that has said
   *  who its members are; unset in a solo world made before shared worlds. */
  member?: string;
  /** A shared world's other members: their own fields, as on the world (seats.ts). */
  seats?: Array<Pick<World, "member" | "userClub" | "paused" | "talks" | "scouting" | "career" | "observer" | "jobOffers" | "settings" | "prospects">>;
  clubs: Club[];
  players: Record<number, Player>;
  managers: Record<number, Manager>;
  fixtures: Fixture[];
  history: SeasonRecord[];
  news: News[];
  /** Set while the member's match waits at half-time. */
  paused?: PausedMatch | null;
  /** Offers for the member's players, waiting for an answer. */
  bids?: Bid[];
  /** The member's talks under way (contracts.ts). */
  talks?: Talk[];
  /** Scout's reports the member has bought: player id → the season (scouting.ts). */
  scouting?: Record<number, number>;
  /** Coaches: the member's staff and the free ones (training.ts). */
  coaches?: Record<number, Coach>;
  /** The players' mean level when the world began, and how far it has moved
   *  since (set each summer): wages and values follow the world's own level,
   *  so a decade of better players doesn't price every club out. */
  levelBase?: number;
  levelShift?: number;
  /** The member's record as a manager, across clubs (board.ts). */
  career?: Career;
  /** The imported roster the world was made from (roster.ts): its name and season. */
  roster?: { name?: string; season?: string };
  /** The member watches the world without a club of their own (observer mode):
   *  dates play on, and each one's match of the day can be watched. */
  observer?: boolean;
  /** Clubs offering the member a job, waiting for an answer. */
  jobOffers?: JobOffers | null;
  settings?: { jobOffers?: boolean };
  /** The member's academy prospects this summer, until the first match (academy.ts). */
  prospects?: Player[];
  /** This season's cups: the clubs given a bye into the second round. */
  cups?: Partial<Record<Cup, { byes: number[] }>>;
  nextId: { player: number; manager: number; fixture: number; coach?: number };
}
