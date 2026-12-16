// Online matches (docs/plan.md → Phase 2). The server is the authority: it holds
// the move list, replays it through the engine on every read, and accepts a move
// only from the seat whose turn it is. Everything here is a plain function over
// the database so the routes stay thin and the tests need no HTTP.
import { randomInt } from "node:crypto";
import { nanoid } from "nanoid";
import { flagged, getGame, otherPlayer, timeLeft, type AnyGame, type GameEvent, type GameStatus, type PlayerIndex, type TimeControl } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { isGuestId } from "./identity.js";

export type MatchStatus = "invited" | "playing" | "finished" | "declined" | "cancelled";

export interface MatchRow {
  id: string;
  game: string;
  options: string;
  blue_id: string;
  red_id: string;
  created_by: string;
  status: MatchStatus;
  moves: string;
  move_count: number;
  turn: number | null;
  finish_reason: string | null;
  winner: number | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
  move_times: string;
  turn_started_at: string | null;
  draw_offer: number | null;
  draw_offers: string;
  takeback_offer: number | null;
  takeback_offers: string;
  takebacks: string;
}

export interface Member {
  id: string;
  name: string;
  /** Someone the home server let in by guest link, not a member of the household. */
  guest?: boolean;
}

/** What a list shows: enough to name the match and say whether it waits on you. */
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

/** A line said in the match's Comms panel. */
export interface MatchMessage {
  id: number;
  by: PlayerIndex;
  text: string;
  /** The move count when it was said. */
  afterMove: number;
  at: string;
}

/** How long a message may be: a line, not a letter. */
export const MESSAGE_MAX = 120;

export interface MatchDetail extends MatchSummary {
  state: { status: GameStatus };
  /** What every move did, in order (GameDefinition.narrate). */
  feed: GameEvent[];
  messages: MatchMessage[];
  /** The legal moves, when asked for (the TV app, which holds no rules) and it
   *  is the asker's move; absent otherwise. */
  legalMoves?: unknown[];
  /** A game on the clock: each side's time left as of this answer, in ms, and
   *  whose is running. The client counts down from when it received it. */
  clock?: MatchClock;
  /** Draw offers, in a game that has them (chess) while it is played: who has
   *  offered one that stands, and whether the asker may offer one now. */
  draw?: { offeredBy: PlayerIndex | null; canOffer: boolean };
  /** Takeback requests, in a game that has them (chess) while it is played:
   *  who has asked to take back that stands, and whether the asker may ask now. */
  takeback?: { offeredBy: PlayerIndex | null; canOffer: boolean };
  /** The takebacks agreed in this match, in order: who took back, and the move
   *  count the game went back to. Absent in a game without them. */
  takebacks?: Takeback[];
}

/** One agreed takeback: the seat that asked, and the move count it left. */
export interface Takeback {
  by: PlayerIndex;
  toMove: number;
}

/** Moves that must be played after a seat's offer before it may offer again. */
export const DRAW_OFFER_GAP = 2;

/** The games whose online matches take draw offers. */
const DRAWABLE = new Set(["chess"]);

function canOfferDraw(row: MatchRow, seat: PlayerIndex): boolean {
  if (row.status !== "playing" || !DRAWABLE.has(row.game) || row.draw_offer !== null) return false;
  const last = (JSON.parse(row.draw_offers) as (number | null)[])[seat];
  return last === null || last === undefined || row.move_count - last >= DRAW_OFFER_GAP;
}

/** Moves that must be played after a seat's takeback request before it may ask again. */
export const TAKEBACK_GAP = 2;

/** The games whose online matches take takeback requests. */
const TAKEBACKS = new Set(["chess"]);

/** How many moves a takeback asked by `seat` removes: back to that seat's own
 *  turn — its last move, and the reply to it if one was played. 0: nothing of
 *  its own to take back. */
function takebackPlies(row: MatchRow, seat: PlayerIndex): number {
  if (row.turn === null) return 0;
  const plies = row.turn === seat ? 2 : 1;
  return row.move_count >= plies ? plies : 0;
}

function canOfferTakeback(row: MatchRow, seat: PlayerIndex): boolean {
  if (row.status !== "playing" || !TAKEBACKS.has(row.game) || row.takeback_offer !== null) return false;
  if (takebackPlies(row, seat) === 0) return false;
  const last = (JSON.parse(row.takeback_offers) as (number | null)[])[seat];
  return last === null || last === undefined || row.move_count - last >= TAKEBACK_GAP;
}

export interface MatchClock {
  control: TimeControl;
  left: [number, number];
  running: PlayerIndex | null;
}

/** What waits on one member — shown by the home app, not by the games client. */
export interface MatchActivity {
  invitations: { id: string; game: string; from: Member; createdAt: string }[];
  yourMove: { id: string; game: string; opponent: Member; updatedAt: string }[];
  counts: { invitations: number; yourMove: number };
}

export class MatchError extends Error {
  /**
   * @param event The event the refusal leaves in the log (events.ts), for the
   *   ones worth a record: "move.illegal" (the client sent a move the rules
   *   refuse — a legitimate client checks first) and "move.refused" (not your
   *   turn, the match moved on, not being played: a stale page, a double tap).
   */
  constructor(public status: number, message: string, public event: "move.illegal" | "move.refused" | null = null) {
    super(message);
    this.name = "MatchError";
  }
}

/** How long an unanswered invitation lives. */
const INVITATION_DAYS = 14;

export function rememberMember(db: Db, member: Member): void {
  db.prepare(`
    INSERT INTO members (id, name, last_seen_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, last_seen_at = excluded.last_seen_at
  `).run(member.id, member.name);
}

/** A name for someone who has not visited yet: kept only if nobody else is on record. */
function rememberIfUnknown(db: Db, member: Member): void {
  db.prepare("INSERT OR IGNORE INTO members (id, name) VALUES (?, ?)").run(member.id, member.name);
}

function memberOf(db: Db, id: string): Member {
  const row = db.prepare("SELECT id, name FROM members WHERE id = ?").get(id) as Member | undefined;
  const member = row ?? { id, name: id };
  return isGuestId(id) ? { ...member, guest: true } : member;
}

function gameOf(row: MatchRow): AnyGame {
  const game = getGame(row.game);
  if (!game) throw new MatchError(500, `Unknown game "${row.game}"`);
  return game;
}

interface Replay {
  state: { status: GameStatus };
  feed: GameEvent[];
}

/** The seed the match was dealt from; undefined for a game that deals nothing
 *  (or a match from before seeds were kept). Never leaves this module. */
function seedOf(db: Db, id: string): number | undefined {
  const row = db.prepare("SELECT seed FROM match_secrets WHERE match_id = ?").get(id) as { seed: number } | undefined;
  return row?.seed;
}

function replay(db: Db, row: MatchRow): Replay {
  const game = gameOf(row);
  let state = game.createGame(JSON.parse(row.options), seedOf(db, row.id));
  const feed: GameEvent[] = [];
  for (const move of JSON.parse(row.moves) as unknown[]) {
    const next = game.applyMove(state, move);
    const event = game.narrate?.(state, move, next);
    if (event) feed.push(event);
    state = next;
  }
  if (row.status === "finished" && state.status.kind === "playing" && (row.finish_reason === "agreed" || row.finish_reason === "resigned")) {
    state = game.finish(state, row.finish_reason, row.winner === null ? undefined : otherPlayer(row.winner as PlayerIndex));
  }
  // On time no move was made: the side that ran out is the side to move.
  if (row.status === "finished" && state.status.kind === "playing" && row.finish_reason === "timeout" && game.timeout) {
    state = game.timeout(state, state.status.turn);
  }
  return { state, feed };
}

// ── The clock (chess on the clock; engine clock.ts) ────────────────────────
// The server's own timestamps are the only ones believed: each move's time is
// measured here, from when its turn began to when the move arrived.

function controlOf(row: MatchRow): TimeControl | null {
  return gameOf(row).clockOf?.(JSON.parse(row.options)) ?? null;
}

function turnStartOf(row: MatchRow): number {
  return Date.parse(row.turn_started_at ?? row.updated_at);
}

function clockOf(row: MatchRow, now: number): MatchClock | undefined {
  const control = controlOf(row);
  if (!control) return undefined;
  const spent = JSON.parse(row.move_times) as number[];
  const playing = row.status === "playing" && row.turn !== null;
  const thinking = playing ? Math.max(0, now - turnStartOf(row)) : 0;
  const left = timeLeft(control, spent, thinking);
  const running = playing && spent.length >= 2 ? (row.turn as PlayerIndex) : null;
  return { control, left: [Math.max(0, left[0]), Math.max(0, left[1])], running };
}

/** Ends the match on time when the side to move has run out — whoever asks
 *  first, either player or a list, sees it over. Answers the row as it is now. */
function settle(db: Db, row: MatchRow, now = Date.now()): MatchRow {
  if (row.status !== "playing") return row;
  const control = controlOf(row);
  if (!control) return row;
  const out = flagged(control, JSON.parse(row.move_times) as number[], now - turnStartOf(row));
  if (out === null) return row;
  const game = gameOf(row);
  const state = replay(db, row).state;
  const ended = game.timeout ? game.timeout(state, out) : state;
  if (ended.status.kind !== "finished") return row;
  db.prepare(`
    UPDATE matches SET turn = NULL, status = 'finished', finish_reason = 'timeout', winner = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ? AND status = 'playing'
  `).run(ended.status.winner, row.id);
  return rowOf(db, row.id);
}

function messagesOf(db: Db, row: MatchRow): MatchMessage[] {
  const rows = db.prepare("SELECT id, author_id, text, after_move, at FROM match_messages WHERE match_id = ? ORDER BY id").all(row.id) as
    { id: number; author_id: string; text: string; after_move: number; at: string }[];
  return rows.map((m) => ({ id: m.id, by: m.author_id === row.blue_id ? 0 : 1, text: m.text, afterMove: m.after_move, at: m.at }));
}

/** The whole answer for one seat: the summary, their view, the feed, the talk. */
function detailFor(db: Db, row: MatchRow, replayed: Replay, seat: PlayerIndex): MatchDetail {
  const clock = clockOf(row, Date.now());
  const draw = row.status === "playing" && DRAWABLE.has(row.game)
    ? { offeredBy: row.draw_offer === null ? null : (row.draw_offer as PlayerIndex), canOffer: canOfferDraw(row, seat) }
    : undefined;
  const takeback = row.status === "playing" && TAKEBACKS.has(row.game)
    ? { offeredBy: row.takeback_offer === null ? null : (row.takeback_offer as PlayerIndex), canOffer: canOfferTakeback(row, seat) }
    : undefined;
  return {
    ...summarize(db, row, replayed.state),
    state: viewOf(row, replayed.state, seat),
    feed: replayed.feed,
    messages: messagesOf(db, row),
    ...(clock ? { clock } : {}),
    ...(draw ? { draw } : {}),
    ...(takeback ? { takeback } : {}),
    ...(TAKEBACKS.has(row.game) ? { takebacks: JSON.parse(row.takebacks) as Takeback[] } : {})
  };
}

function summarize(db: Db, row: MatchRow, state?: { status: GameStatus }): MatchSummary {
  const game = gameOf(row);
  const replayed = state ?? replay(db, row).state;
  return {
    id: row.id,
    game: row.game,
    options: JSON.parse(row.options),
    status: row.status,
    players: [memberOf(db, row.blue_id), memberOf(db, row.red_id)],
    createdBy: row.created_by,
    moveCount: row.move_count,
    turn: row.status === "playing" ? (row.turn as PlayerIndex) : null,
    winner: row.winner === null ? null : (row.winner as PlayerIndex),
    finishReason: row.finish_reason,
    score: game.scoreOf ? game.scoreOf(replayed) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    finishedAt: row.finished_at
  };
}

/** The position as one seat may see it: a game with hidden information (Sea
 *  Battle's fleets) redacts the other side's; the rest hand back the whole. */
function viewOf(row: MatchRow, state: { status: GameStatus }, seat: PlayerIndex): { status: GameStatus } {
  const game = gameOf(row);
  return game.viewFor ? game.viewFor(state, seat) : state;
}

function rowOf(db: Db, id: string): MatchRow {
  const row = db.prepare("SELECT * FROM matches WHERE id = ?").get(id) as MatchRow | undefined;
  if (!row) throw new MatchError(404, "Match not found");
  return row;
}

function seatOf(row: MatchRow, userId: string): PlayerIndex {
  if (row.blue_id === userId) return 0;
  if (row.red_id === userId) return 1;
  throw new MatchError(404, "Match not found");
}

export interface CreateMatchInput {
  game: string;
  options: unknown;
  opponent: Member;
  /** The seat the creator takes; the opponent gets the other. */
  seat: PlayerIndex;
}

export function createMatch(db: Db, me: Member, input: CreateMatchInput): MatchSummary {
  const game = getGame(input.game);
  if (!game) throw new MatchError(400, "Unknown game");
  if (input.opponent.id === me.id) throw new MatchError(400, "You cannot invite yourself");
  // Only what the game reads is kept: the client may have sent more, and both
  // players would download it with every poll.
  // Every match gets a seed; a game that deals nothing ignores it.
  const seed = randomInt(0, 0x100000000);
  let options: unknown;
  try {
    options = game.parseOptions(input.options);
    game.createGame(options, seed);
  } catch (err) {
    throw new MatchError(400, err instanceof Error ? err.message : "Invalid options");
  }
  rememberIfUnknown(db, input.opponent);
  const id = nanoid(16);
  const [blue, red] = input.seat === 0 ? [me.id, input.opponent.id] : [input.opponent.id, me.id];
  db.transaction(() => {
    db.prepare(`
      INSERT INTO matches (id, game, options, blue_id, red_id, created_by, status)
      VALUES (?, ?, ?, ?, ?, ?, 'invited')
    `).run(id, input.game, JSON.stringify(options), blue, red, me.id);
    db.prepare("INSERT INTO match_secrets (match_id, seed) VALUES (?, ?)").run(id, seed);
  })();
  return summarize(db, rowOf(db, id));
}

export function getMatch(db: Db, userId: string, id: string, withLegalMoves = false): MatchDetail {
  const seat = seatOf(rowOf(db, id), userId);
  const row = settle(db, rowOf(db, id));
  const replayed = replay(db, row);
  const detail = detailFor(db, row, replayed, seat);
  // From the whole state: the moves of the seat to move are that seat's own to know.
  const status = replayed.state.status;
  if (withLegalMoves && row.status === "playing" && status.kind === "playing" && status.turn === seat) {
    detail.legalMoves = gameOf(row).legalMoves(replayed.state);
  }
  return detail;
}

/** `only` narrows the list to one match: a guest's world is the match their link named. */
export function listMatches(db: Db, userId: string, only?: string): MatchSummary[] {
  expireInvitations(db);
  const rows = db.prepare(`
    SELECT * FROM matches
    WHERE (blue_id = ? OR red_id = ?) AND status IN ('invited', 'playing', 'finished')
      AND (? IS NULL OR id = ?)
    ORDER BY updated_at DESC, rowid DESC
    LIMIT 100
  `).all(userId, userId, only ?? null, only ?? null) as MatchRow[];
  return rows.map((row) => summarize(db, settle(db, row)));
}

/** Invitations sent to the member and matches waiting on their move. */
export function summaryFor(db: Db, userId: string, only?: string): MatchActivity {
  expireInvitations(db);
  const other = (row: MatchRow) => memberOf(db, row.blue_id === userId ? row.red_id : row.blue_id);
  const invited = db.prepare(`
    SELECT * FROM matches
    WHERE (blue_id = ? OR red_id = ?) AND status = 'invited' AND created_by != ?
      AND (? IS NULL OR id = ?)
    ORDER BY created_at DESC, rowid DESC
  `).all(userId, userId, userId, only ?? null, only ?? null) as MatchRow[];
  const playing = (db.prepare(`
    SELECT * FROM matches
    WHERE status = 'playing' AND ((blue_id = ? AND turn = 0) OR (red_id = ? AND turn = 1))
      AND (? IS NULL OR id = ?)
    ORDER BY updated_at DESC, rowid DESC
  `).all(userId, userId, only ?? null, only ?? null) as MatchRow[]).map((row) => settle(db, row)).filter((row) => row.status === "playing");
  const invitations = invited.map((row) => ({ id: row.id, game: row.game, from: other(row), createdAt: row.created_at }));
  const yourMove = playing.map((row) => ({ id: row.id, game: row.game, opponent: other(row), updatedAt: row.updated_at }));
  return { invitations, yourMove, counts: { invitations: invitations.length, yourMove: yourMove.length } };
}

/** An invitation nobody answered for INVITATION_DAYS is cancelled. */
export function expireInvitations(db: Db): number {
  const result = db.prepare(`
    UPDATE matches SET status = 'cancelled', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE status = 'invited' AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', ?)
  `).run(`-${INVITATION_DAYS} days`);
  return result.changes;
}

export function answerInvitation(db: Db, userId: string, id: string, answer: "accept" | "decline"): MatchSummary {
  const row = rowOf(db, id);
  seatOf(row, userId);
  if (row.status !== "invited") throw new MatchError(409, "This invitation has already been answered");
  if (row.created_by === userId) throw new MatchError(403, "You sent this invitation; the other player answers it");
  if (answer === "accept") {
    // Seat 0 moves first in most games; in Dominoes the deal decides (the lowest double leads).
    const start = replay(db, row).state.status;
    const turn = start.kind === "playing" ? start.turn : 0;
    db.prepare(`
      UPDATE matches SET status = 'playing', turn = ?, turn_started_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(turn, id);
  } else {
    db.prepare("UPDATE matches SET status = 'declined', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(id);
  }
  return summarize(db, rowOf(db, id));
}

export function cancelInvitation(db: Db, userId: string, id: string): MatchSummary {
  const row = rowOf(db, id);
  seatOf(row, userId);
  if (row.status !== "invited") throw new MatchError(409, "Only an unanswered invitation can be withdrawn");
  if (row.created_by !== userId) throw new MatchError(403, "Only the sender can withdraw an invitation");
  db.prepare("UPDATE matches SET status = 'cancelled', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(id);
  return summarize(db, rowOf(db, id));
}

/**
 * One move. `expectedCount` is the move count the client saw; a mismatch means
 * the client is behind (the other player moved, or this is a double submit)
 * and answers 409 rather than applying a move to a position the player never saw.
 */
export function playMove(db: Db, userId: string, id: string, move: unknown, expectedCount: number): MatchDetail {
  return db.transaction(() => {
    const now = Date.now();
    const seat = seatOf(rowOf(db, id), userId);
    // A move that arrives after the flag fell is not played: the match is over on time.
    const row = settle(db, rowOf(db, id), now);
    if (row.status === "finished" && row.finish_reason === "timeout" && row.move_count === expectedCount) {
      return detailFor(db, row, replay(db, row), seat);
    }
    if (row.status !== "playing") throw new MatchError(409, "This match is not being played", "move.refused");
    if (row.turn !== seat) throw new MatchError(409, "It is not your turn", "move.refused");
    if (row.move_count !== expectedCount) throw new MatchError(409, "The match has moved on; reload it", "move.refused");

    const game = gameOf(row);
    const before = replay(db, row);
    let state = before.state;
    let event: GameEvent | null = null;
    try {
      // The move as the game reads it, not as the client sent it (see createMatch).
      move = game.parseMove(move);
      state = game.applyMove(state, move);
      event = game.narrate?.(before.state, move, state) ?? null;
    } catch (err) {
      throw new MatchError(400, err instanceof Error ? err.message : "Illegal move", "move.illegal");
    }
    const moves = [...(JSON.parse(row.moves) as unknown[]), move];
    const times = [...(JSON.parse(row.move_times) as number[]), Math.max(0, now - turnStartOf(row))];
    db.prepare("UPDATE matches SET move_times = ?, turn_started_at = ? WHERE id = ?").run(JSON.stringify(times), new Date(now).toISOString(), id);
    // Playing on instead of answering declines the other side's draw offer.
    if (row.draw_offer !== null && row.draw_offer !== seat) db.prepare("UPDATE matches SET draw_offer = NULL WHERE id = ?").run(id);
    // Any move ends a takeback request: the other side's declines it, and the
    // asker's own would change what it takes back.
    if (row.takeback_offer !== null) db.prepare("UPDATE matches SET takeback_offer = NULL WHERE id = ?").run(id);
    if (state.status.kind === "finished") {
      db.prepare(`
        UPDATE matches SET moves = ?, move_count = ?, turn = NULL, status = 'finished', finish_reason = ?, winner = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `).run(JSON.stringify(moves), moves.length, state.status.reason, state.status.winner, id);
    } else {
      db.prepare(`
        UPDATE matches SET moves = ?, move_count = ?, turn = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `).run(JSON.stringify(moves), moves.length, state.status.turn, id);
    }
    const updated = rowOf(db, id);
    return detailFor(db, updated, { state, feed: event ? [...before.feed, event] : before.feed }, seat);
  })();
}

/** A line in the match's Comms panel, from either player, while it is being
 *  played or once it is over — not before the other side has even accepted. */
export function postMessage(db: Db, userId: string, id: string, text: string): MatchDetail {
  const seat = seatOf(rowOf(db, id), userId);
  const row = settle(db, rowOf(db, id));
  if (row.status !== "playing" && row.status !== "finished") throw new MatchError(409, "This match is not being played");
  const line = text.replace(/\s+/g, " ").trim();
  if (!line) throw new MatchError(400, "Say something");
  if (line.length > MESSAGE_MAX) throw new MatchError(400, `A message is at most ${MESSAGE_MAX} characters`);
  db.prepare("INSERT INTO match_messages (match_id, author_id, text, after_move) VALUES (?, ?, ?, ?)").run(id, userId, line, row.move_count);
  return detailFor(db, row, replay(db, row), seat);
}

export type DrawAction = "offer" | "accept" | "decline" | "withdraw";

/**
 * A draw offer in an online match (chess): offered by either side at any time
 * while it is played, it stands until the other side accepts or declines it —
 * or plays a move, which declines it — or the side that made it withdraws it.
 * Accepting ends the match drawn by agreement. A side may offer again only
 * DRAW_OFFER_GAP moves after its last offer, so an offer cannot be repeated
 * into a nag.
 */
export function answerDraw(db: Db, userId: string, id: string, action: DrawAction): MatchDetail {
  return db.transaction(() => {
    const seat = seatOf(rowOf(db, id), userId);
    const row = settle(db, rowOf(db, id));
    if (row.status !== "playing") throw new MatchError(409, "This match is not being played");
    if (!DRAWABLE.has(row.game)) throw new MatchError(400, "This game has no draw offers");
    const offer = row.draw_offer;
    if (action === "offer") {
      if (offer === seat) throw new MatchError(409, "You have offered a draw already");
      if (offer !== null) throw new MatchError(409, "The other player has offered a draw: answer it");
      if (!canOfferDraw(row, seat)) throw new MatchError(409, "Play a few moves before offering a draw again");
      const offers = JSON.parse(row.draw_offers) as (number | null)[];
      offers[seat] = row.move_count;
      db.prepare("UPDATE matches SET draw_offer = ?, draw_offers = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
        .run(seat, JSON.stringify(offers), id);
    } else if (action === "withdraw") {
      if (offer !== seat) throw new MatchError(409, "You have no draw offer to withdraw");
      db.prepare("UPDATE matches SET draw_offer = NULL WHERE id = ?").run(id);
    } else {
      if (offer === null || offer === seat) throw new MatchError(409, "There is no draw offer to answer");
      if (action === "decline") {
        db.prepare("UPDATE matches SET draw_offer = NULL WHERE id = ?").run(id);
      } else {
        db.prepare(`
          UPDATE matches SET draw_offer = NULL, turn = NULL, status = 'finished', finish_reason = 'agreed', winner = NULL,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ?
        `).run(id);
      }
    }
    const updated = rowOf(db, id);
    return detailFor(db, updated, replay(db, updated), seat);
  })();
}

/**
 * A takeback request in an online match (chess): a player asks to take back
 * their last move (and the reply to it, if one was played), so it is their
 * turn again. It stands until the other side accepts or declines it, a move is
 * played, or the asker withdraws it. Accepting removes those moves and the time
 * they took, and the turn's clock starts again. Both sides agree to it, so the
 * match stays rated. A side may ask again only TAKEBACK_GAP moves after its
 * last request.
 */
export function answerTakeback(db: Db, userId: string, id: string, action: DrawAction): MatchDetail {
  return db.transaction(() => {
    const seat = seatOf(rowOf(db, id), userId);
    const row = settle(db, rowOf(db, id));
    if (row.status !== "playing") throw new MatchError(409, "This match is not being played");
    if (!TAKEBACKS.has(row.game)) throw new MatchError(400, "This game has no takebacks");
    const offer = row.takeback_offer;
    if (action === "offer") {
      if (offer === seat) throw new MatchError(409, "You have asked to take back already");
      if (offer !== null) throw new MatchError(409, "The other player has asked to take back: answer it");
      if (takebackPlies(row, seat) === 0) throw new MatchError(409, "You have no move to take back");
      if (!canOfferTakeback(row, seat)) throw new MatchError(409, "Play a few moves before asking again");
      const offers = JSON.parse(row.takeback_offers) as (number | null)[];
      offers[seat] = row.move_count;
      db.prepare("UPDATE matches SET takeback_offer = ?, takeback_offers = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
        .run(seat, JSON.stringify(offers), id);
    } else if (action === "withdraw") {
      if (offer !== seat) throw new MatchError(409, "You have no takeback request to withdraw");
      db.prepare("UPDATE matches SET takeback_offer = NULL WHERE id = ?").run(id);
    } else {
      if (offer === null || offer === seat) throw new MatchError(409, "There is no takeback request to answer");
      if (action === "decline") {
        db.prepare("UPDATE matches SET takeback_offer = NULL WHERE id = ?").run(id);
      } else {
        const asker = offer as PlayerIndex;
        const plies = takebackPlies(row, asker);
        if (plies === 0) throw new MatchError(409, "There is no move to take back");
        const count = row.move_count - plies;
        const moves = (JSON.parse(row.moves) as unknown[]).slice(0, count);
        const times = (JSON.parse(row.move_times) as number[]).slice(0, count);
        // An offer made at a move now taken back must not stall the next one.
        const clamp = (list: (number | null)[]) => list.map((at) => (at === null ? null : Math.min(at, count)));
        const draws = clamp(JSON.parse(row.draw_offers) as (number | null)[]);
        const asks = clamp(JSON.parse(row.takeback_offers) as (number | null)[]);
        asks[asker] = count;
        const log = [...(JSON.parse(row.takebacks) as Takeback[]), { by: asker, toMove: count }];
        db.prepare(`
          UPDATE matches SET moves = ?, move_count = ?, move_times = ?, turn = ?, takeback_offer = NULL,
            takeback_offers = ?, takebacks = ?, draw_offer = NULL, draw_offers = ?,
            turn_started_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ?
        `).run(JSON.stringify(moves), count, JSON.stringify(times), asker, JSON.stringify(asks), JSON.stringify(log), JSON.stringify(draws), id);
      }
    }
    const updated = rowOf(db, id);
    return detailFor(db, updated, replay(db, updated), seat);
  })();
}

/** A finished match, to step through (History): its options, its moves, and —
 *  for a game dealt at random — the seed, which no longer hides anything once
 *  the game is over. Only for the two players, and only once it is finished. */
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

export function replayOf(db: Db, userId: string, id: string): MatchReplay {
  const seat = seatOf(rowOf(db, id), userId);
  const row = settle(db, rowOf(db, id));
  if (row.status !== "finished") throw new MatchError(409, "This match is not over");
  return {
    id: row.id,
    game: row.game,
    options: JSON.parse(row.options),
    seed: seedOf(db, row.id) ?? null,
    moves: JSON.parse(row.moves) as unknown[],
    players: [memberOf(db, row.blue_id), memberOf(db, row.red_id)],
    seat,
    winner: row.winner === null ? null : (row.winner as PlayerIndex),
    finishReason: row.finish_reason,
    finishedAt: row.finished_at ?? row.updated_at
  };
}

export function resign(db: Db, userId: string, id: string): MatchDetail {
  return db.transaction(() => {
    const seat = seatOf(rowOf(db, id), userId);
    const row = settle(db, rowOf(db, id));
    if (row.status !== "playing") throw new MatchError(409, "This match is not being played");
    db.prepare(`
      UPDATE matches SET draw_offer = NULL, turn = NULL, status = 'finished', finish_reason = 'resigned', winner = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(otherPlayer(seat), id);
    const updated = rowOf(db, id);
    return detailFor(db, updated, replay(db, updated), seat);
  })();
}
