// The games API, under the same /games prefix the pages live at. The home gateway
// authenticates every call; this module only needs to echo its CSRF token on
// state-changing requests, the way the home SPA does.
import { flushOutbox, sendOrQueue } from "./outbox";
import type { AiLevel, ChessMove, ChessPuzzle, CrossmathLevel, CrossmathPlay, GameEvent, GameStatus, PlayerIndex, PuzzleLevel, PuzzleType, TimeControl } from "@isputnik/games-engine";

export const API_BASE = "/games/api";

export interface Me {
  id: string;
  name: string;
  role: "admin" | "member" | "guest";
  lang: string;
  theme: string;
  /** A guest's one match (docs/plan.md → Guests); absent for members. */
  guestMatch?: string;
}

export interface MeResponse {
  user: Me;
  games: string[];
  /** Whether guest links can be made: only behind the home gateway. */
  guests: boolean;
  version: string;
  stage: string | null;
}

export interface Member {
  id: string;
  name: string;
  /** Someone let in by guest link, not a member of the household. */
  guest?: boolean;
}

export type MatchStatus = "invited" | "playing" | "finished" | "declined" | "cancelled";

export interface MatchSummary {
  id: string;
  game: string;
  options: unknown;
  status: MatchStatus;
  players: [Member, Member];
  createdBy: string;
  moveCount: number;
  turn: PlayerIndex | null;
  winner: PlayerIndex | null;
  finishReason: string | null;
  score: [number, number] | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export interface MatchMessage {
  id: number;
  by: PlayerIndex;
  text: string;
  afterMove: number;
  at: string;
}

export interface MatchDetail<S extends { status: GameStatus } = { status: GameStatus }> extends MatchSummary {
  state: S;
  /** What every move did, in order, for the Comms panel. */
  feed: GameEvent[];
  messages: MatchMessage[];
  /** A game on the clock: each side's time left when the server answered, in
   *  ms, and whose is running. */
  clock?: { control: TimeControl; left: [number, number]; running: PlayerIndex | null };
  /** Draw offers (online chess, while it is played): who offered one that
   *  stands, and whether you may offer one now. */
  draw?: { offeredBy: PlayerIndex | null; canOffer: boolean };
  /** Takeback requests (online chess, while it is played): who has asked to
   *  take back that stands, and whether you may ask now. */
  takeback?: { offeredBy: PlayerIndex | null; canOffer: boolean };
  /** Every takeback agreed in the match (chess): who took back, and the move
   *  count the game went back to. */
  takebacks?: { by: PlayerIndex; toMove: number }[];
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

/** The home app's double-submit CSRF cookie, on HTTPS under the __Host- prefix. */
export function csrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)(?:__Host-)?isputnik_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== "GET" && method !== "HEAD") {
    const token = csrfToken();
    if (token) headers.set("X-CSRF-Token", token);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  }
  const res = await fetch(url, { ...init, headers, credentials: "same-origin" });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, message);
  }
  if (!(res.headers.get("content-type") ?? "").includes("json")) {
    throw new ApiError(res.status, "Unexpected answer");
  }
  return (await res.json()) as T;
}

export function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  return request<T>(`${API_BASE}${path}`, init);
}

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, { method: "POST", ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** A result that must not be lost: sent now, or kept on the device and sent
 *  when the server can next be reached (outbox.ts). */
const postOrKeep = <T>(path: string, body: unknown) => sendOrQueue<T>(() => post<T>(path, body), { path, body });

/** Sends the results that waited for a connection. Answers how many went. */
export function flushQueued(): Promise<number> {
  return flushOutbox((entry) => post(entry.path, entry.body));
}

export function fetchMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>("/me");
}

// ── The family's results (the lobby's leaderboard and "Your month") ─────────

/** One member's results in one game. */
export interface StatsRow {
  id: string;
  name: string;
  game: string;
  played: number;
  won: number;
  drawn: number;
}

export interface FamilyStats {
  since: string;
  month: StatsRow[];
  all: StatsRow[];
  /** The asking member's current run of wins. */
  streak: number;
  /** Games against the computer, the same two periods (the leaderboard's vs Computer tab). */
  computer: { month: ComputerRow[]; all: ComputerRow[] };
  /** Chess puzzles: each member's rating and solves (the leaderboard's Puzzles tab). */
  puzzles: PuzzleRow[];
  /** Chess ratings, all time (the leaderboard's Chess rating tab). */
  chessRatings: ChessRatingRow[];
  /** Games for one player: each member's best and runs per variant. Absent from an older server. */
  arcade?: { month: ArcadeRow[]; all: ArcadeRow[] };
}

/** One member's runs at one game for one player, in one variant (Game A or B). */
export interface ArcadeRow {
  id: string;
  name: string;
  game: string;
  variant: string;
  best: number;
  played: number;
}

/** A chess rating: games against the computer (its levels rated) and online games with members. */
export interface ChessRating {
  rating: number;
  games: number;
  /** Fewer than ten games: still finding its level. */
  provisional: boolean;
  /** What the latest game did to it; null before any. */
  change: number | null;
}

export interface ChessRatingRow extends ChessRating {
  id: string;
  name: string;
}

export function fetchChessRating(): Promise<ChessRating> {
  return apiFetch<ChessRating>("/chess/rating");
}

export interface PuzzleRow {
  id: string;
  name: string;
  rating: number;
  played: number;
  solved: number;
  /** Solved this month. */
  solvedSince: number;
}

/** One member's games against the computer in one game. */
export interface ComputerRow extends StatsRow {
  /** Points for wins: Easy 1, Normal 2, Hard 3. */
  score: number;
  /** The hardest level beaten, if any. */
  best: AiLevel | null;
}

/** `since` is where "this month" begins for this reader: their own midnight on the 1st. */
export async function fetchStats(since: string): Promise<FamilyStats> {
  return apiFetch<FamilyStats>(`/stats?since=${encodeURIComponent(since)}`);
}

/** Won, lost and drawn of a set of games (server my-stats.ts). Two at one screen counts as played only. */
export interface Tally {
  played: number;
  won: number;
  lost: number;
  drawn: number;
}

export interface GameTally extends Tally {
  game: string;
  lastPlayed: string;
}

export interface PeriodStats {
  total: Tally;
  byGame: GameTally[];
  byMode: { online: Tally; computer: Tally; local: Tally };
}

/** The member's own numbers, every board game counted (GET /me/stats). */
export interface MyStats {
  since: string;
  month: PeriodStats;
  all: PeriodStats;
  streak: number;
  bestStreak: number;
  chessRating: { rating: number; games: number; provisional: boolean; change: number | null };
  puzzles: { rating: number; played: number; solved: number; streak: number };
  arcade: { game: string; variant: string; best: number; played: number }[];
  /** When each game of the last 13 weeks finished. */
  recent: string[];
}

export async function fetchMyStats(since: string): Promise<MyStats> {
  return apiFetch<MyStats>(`/me/stats?since=${encodeURIComponent(since)}`);
}

export interface ComputerResult {
  game: string;
  level: AiLevel;
  result: "won" | "lost" | "drawn";
  /** The local game's own id: the server keeps one result per key. */
  key: string;
  /** Chess at a strength of 0-100 (custom or adaptive); `level` is then its nearest named level. */
  strength?: number;
}

/** The adaptive computer's strength for the signed-in member, and what it came from. */
export interface AdaptiveStrength {
  strength: number;
  elo: number;
  source: "games" | "puzzles" | "start";
  target: number;
}

export function fetchAdaptiveStrength(): Promise<AdaptiveStrength> {
  return apiFetch<AdaptiveStrength>("/chess/adaptive");
}

/** A game against the computer has ended on this device. */
export function reportComputerResult(result: ComputerResult): Promise<{ recorded: boolean; chessRating?: ChessRating }> {
  return postOrKeep<{ recorded: boolean; chessRating?: ChessRating }>("/computer-results", result);
}

/** A finished run of a game for one player: the server replays it and keeps the score it comes to. */
export interface ArcadeRun {
  game: string;
  variant: string;
  seed: number;
  /** The run's own id: the server keeps one score per key. */
  key: string;
  /** [tick, input] pairs, one per change of input; the input is the game's own (a rail, a periscope turn and fire). */
  log: [number, unknown][];
}

export interface ArcadeScoreAnswer {
  recorded: boolean;
  score: number;
  /** The member's best at this game and variant, across devices. */
  best: number;
}

export function reportArcadeScore(run: ArcadeRun): Promise<ArcadeScoreAnswer> {
  return postOrKeep<ArcadeScoreAnswer>("/arcade/scores", run);
}

// ── Game review ─────────────────────────────────────────────────────────────

export type ReviewMode = "computer" | "local" | "online";

/** One finished game of the member's, for "My games". */
export interface ReviewItem {
  source: "record" | "match";
  id: string;
  game: string;
  mode: ReviewMode;
  level: AiLevel | null;
  /** The member's seat; null at one screen. */
  seat: PlayerIndex | null;
  /** The other member online; null against the computer or at one screen. */
  opponent: string | null;
  winner: PlayerIndex | null;
  reason: string | null;
  moveCount: number;
  finishedAt: string;
}

export interface ReviewRecord extends ReviewItem {
  /** Chess against the computer: the strength it played at, 0-100. */
  strength?: number | null;
  /** Chess moves for chess; the game's own moves for the other board games. */
  moves: ChessMove[];
  /** The game's options (null for chess) and a deal's seed (Dominoes). */
  options: unknown;
  seed: number | null;
}

export interface RecordInput {
  game: "chess" | "dots" | "checkers" | "dominoes" | "starbattle";
  key: string;
  mode: "computer" | "local";
  level?: AiLevel;
  seat?: PlayerIndex;
  options?: unknown;
  seed?: number;
  moves: unknown[];
  finish?: { reason: "agreed" | "resigned" | "timeout"; resigning?: PlayerIndex };
}

/** A finished game on this device, kept for review; resending it changes nothing. */
export function saveGameRecord(input: RecordInput): Promise<{ recorded: boolean; id: string }> {
  return postOrKeep<{ recorded: boolean; id: string }>("/records", input);
}

// ── Game history ────────────────────────────────────────────────────────────

export type HistoryResult = "won" | "lost" | "drawn";

/** One finished game of the member's, of any board game (server history.ts). */
export interface HistoryItem {
  /** match: online; record: chess kept from one device; result: a game against
   *  the computer kept as its result only (no moves to step through). */
  source: "match" | "record" | "result";
  id: string;
  game: string;
  mode: ReviewMode;
  level: AiLevel | null;
  strength: number | null;
  opponent: string | null;
  opponentGuest: boolean;
  seat: PlayerIndex | null;
  /** From the member's side; null at one screen, where they played both. */
  result: HistoryResult | null;
  winner: PlayerIndex | null;
  reason: string | null;
  moveCount: number | null;
  finishedAt: string;
  /** Chess: what the game did to the member's rating; null when unrated. */
  ratingChange: number | null;
  replayable: boolean;
}

export async function fetchHistory(game?: string): Promise<HistoryItem[]> {
  return (await apiFetch<{ items: HistoryItem[] }>(game ? `/history?game=${encodeURIComponent(game)}` : "/history")).items;
}

/** A finished online match, to step through: its options, seed and moves. */
export interface MatchReplay {
  id: string;
  game: string;
  options: unknown;
  seed: number | null;
  moves: unknown[];
  players: [Member, Member];
  seat: PlayerIndex;
  winner: PlayerIndex | null;
  finishReason: string | null;
  finishedAt: string;
}

export function fetchMatchReplay(id: string): Promise<MatchReplay> {
  return apiFetch<MatchReplay>(`/matches/${encodeURIComponent(id)}/replay`);
}

export function fetchGameRecord(id: string): Promise<ReviewRecord> {
  return apiFetch<ReviewRecord>(`/records/${encodeURIComponent(id)}`);
}

// ── Chess puzzles ───────────────────────────────────────────────────────────

export interface PuzzleMe {
  rating: number;
  played: number;
  solved: number;
  streak: number;
}

export interface PuzzleOffer {
  puzzle: ChessPuzzle & { level: PuzzleLevel };
  /** Every puzzle in reach was tried already: practice, the rating stays. */
  repeat: boolean;
  me: PuzzleMe;
}

export interface PuzzleResult {
  recorded: boolean;
  before: number;
  after: number;
  me: PuzzleMe;
}

/** The next puzzle: near your rating ("auto") or at a level you chose, of any kind or one. */
export function fetchNextPuzzle(level: PuzzleLevel | "auto", type: PuzzleType | "any" = "any"): Promise<PuzzleOffer> {
  return apiFetch<PuzzleOffer>(`/puzzles/next?level=${level}&type=${type}`);
}

/** How a first try went; a second try is practice and moves nothing. */
export function reportPuzzleResult(id: string, result: { solved: boolean; hints: number }): Promise<PuzzleResult> {
  return post<PuzzleResult>(`/puzzles/${encodeURIComponent(id)}/result`, result);
}

// ── Crossmath ────────────────────────────────────────────────────────────────

export interface CrossmathLevelStats {
  solved: number;
  count: number;
  /** The quickest solve here with no hints; null before one. */
  bestSeconds: number | null;
  /** The latest first solves here have gone well: time to offer the next level. */
  ready: boolean;
}

export interface CrossmathMe {
  rating: number;
  played: number;
  levels: Record<CrossmathLevel, CrossmathLevelStats>;
  /** By puzzle id ("easy-3"). */
  puzzles: Record<string, { seconds: number | null; hints: number; bestSeconds: number | null }>;
}

export interface CrossmathResult {
  /** False for a puzzle already solved: practice, the rating stays. */
  recorded: boolean;
  before: number;
  after: number;
  /** This solve bettered the puzzle's earlier best time. */
  newBest: boolean;
  me: CrossmathMe;
}

export function fetchCrossmathMe(): Promise<CrossmathMe> {
  return apiFetch<CrossmathMe>("/crossmath/me");
}

export function reportCrossmathResult(id: string, result: { play: CrossmathPlay; hints: number; seconds: number | null }): Promise<CrossmathResult> {
  return post<CrossmathResult>(`/crossmath/${encodeURIComponent(id)}/result`, result);
}

// ── Online matches ───────────────────────────────────────────────────────────

export async function fetchMatches(): Promise<MatchSummary[]> {
  return (await apiFetch<{ matches: MatchSummary[] }>("/matches")).matches;
}

export interface MatchActivity {
  invitations: { id: string; game: string; from: Member; createdAt: string }[];
  yourMove: { id: string; game: string; opponent: Member; updatedAt: string }[];
  counts: { invitations: number; yourMove: number };
}

/** What waits on the signed-in member: the same answer the home app shows. */
export function fetchSummary(): Promise<MatchActivity> {
  return apiFetch<MatchActivity>("/summary");
}

export function fetchMatch(id: string): Promise<MatchDetail> {
  return apiFetch<MatchDetail>(`/matches/${encodeURIComponent(id)}`);
}

export interface CreateMatchInput {
  game: string;
  options: unknown;
  opponent: Member;
  seat: PlayerIndex;
}

export function createMatch(input: CreateMatchInput): Promise<MatchSummary> {
  return post<MatchSummary>("/matches", input);
}

export function answerMatch(id: string, answer: "accept" | "decline" | "cancel"): Promise<MatchSummary> {
  return post<MatchSummary>(`/matches/${encodeURIComponent(id)}/${answer}`);
}

export function postMove(id: string, move: unknown, moveCount: number): Promise<MatchDetail> {
  return post<MatchDetail>(`/matches/${encodeURIComponent(id)}/moves`, { move, moveCount });
}

export function postMessage(id: string, text: string): Promise<MatchDetail> {
  return post<MatchDetail>(`/matches/${encodeURIComponent(id)}/messages`, { text });
}

export type DrawAction = "offer" | "accept" | "decline" | "withdraw";

/** Offers a draw, answers the other side's offer, or takes yours back. */
export function drawMatch(id: string, action: DrawAction): Promise<MatchDetail> {
  return post<MatchDetail>(`/matches/${encodeURIComponent(id)}/draw`, { action });
}

/** Asks to take back your last move, answers the other side's request, or withdraws yours. */
export function takebackMatch(id: string, action: DrawAction): Promise<MatchDetail> {
  return post<MatchDetail>(`/matches/${encodeURIComponent(id)}/takeback`, { action });
}

export function resignMatch(id: string): Promise<MatchDetail> {
  return post<MatchDetail>(`/matches/${encodeURIComponent(id)}/resign`);
}

// ── Guest links (docs/plan.md → Guests) ──────────────────────────────────────
// Minted, renewed and revoked by the home server, which owns identity; the
// games front end calls it on the home origin, the way it asks for the members.

export interface GuestInvite {
  id: string;
  guestId: string;
  guestName: string;
  game: string;
  matchId: string | null;
  createdBy: Member;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  openedCount: number;
  firstOpenedAt: string | null;
  lastSeenAt: string | null;
  lastIp: string | null;
  state: "live" | "expired" | "revoked" | "pending";
}

/** How long a new guest link works, in days. */
export type GuestLinkDays = 1 | 7 | 14;

export interface CreateGuestInviteInput {
  game: string;
  options: unknown;
  seat: PlayerIndex;
  guestName: string;
  days?: GuestLinkDays;
}

export interface GuestInviteCreated {
  invite: GuestInvite;
  /** The link, shown once: only its hash is kept. */
  url: string;
  match: MatchSummary;
}

const home = <T>(path: string, init: RequestInit = {}) => request<T>(`/api/games/guest-invites${path}`, init);

export function createGuestInvite(input: CreateGuestInviteInput): Promise<GuestInviteCreated> {
  return home<GuestInviteCreated>("", { method: "POST", body: JSON.stringify(input) });
}

/** The link for one match — the inviter's own, or null when there is none. */
export async function fetchGuestInvite(matchId: string): Promise<GuestInvite | null> {
  const { invites } = await home<{ invites: GuestInvite[] }>(`?match=${encodeURIComponent(matchId)}`);
  return invites[0] ?? null;
}

export function renewGuestInvite(id: string): Promise<{ invite: GuestInvite; url: string }> {
  return home<{ invite: GuestInvite; url: string }>(`/${encodeURIComponent(id)}/renew`, { method: "POST" });
}

export function revokeGuestInvite(id: string): Promise<{ invite: GuestInvite }> {
  return home<{ invite: GuestInvite }>(`/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * Who can be invited. The home app answers this on its own origin (the same
 * session cookie rides along), which is the one read the contract allows. A
 * standalone development server has no home app, so the games server's made-up
 * family stands in when that answer is not there.
 */
export async function fetchMembers(): Promise<Member[]> {
  try {
    return (await request<{ members: Member[] }>("/api/games/members")).members;
  } catch {
    return (await apiFetch<{ members: Member[] }>("/dev/members")).members;
  }
}
