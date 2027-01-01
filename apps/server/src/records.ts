// Finished games kept for review. An online match is already on the server,
// moves and all; a board game played on one device (against the computer, or
// two at one screen) is sent here by the browser when it ends, keyed like a
// computer result so a resend changes nothing. Chess since 0.22; Dots,
// Checkers, Dominoes and Star Battle since 0.31. The moves are replayed
// through the rules before they are kept, so a record is always a real game;
// its options (a board size, a fleet, a target) and a deal's seed go with it.
// The member's own games — both kinds — list together, newest first.
import { nanoid } from "nanoid";
import { getGame, type AiLevel, type ChessMove, type GameStatus, type PlayerIndex } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";

export type RecordMode = "computer" | "local";

/** The games kept from one device, and whether each can be two at one screen
 *  (Dominoes and Star Battle here are always against the computer). */
export const RECORD_GAMES: Record<string, { local: boolean }> = {
  chess: { local: true },
  dots: { local: true },
  checkers: { local: true },
  dominoes: { local: false },
  starbattle: { local: false }
};

export interface RecordInput {
  game: string;
  key: string;
  mode: RecordMode;
  /** The game's options as it was played; its defaults when left out. */
  options?: unknown;
  /** The deal's seed, for a game that deals at random (Dominoes). */
  seed?: number;
  /** Against the computer: its level when the game ended, and the person's seat. */
  level?: AiLevel;
  seat?: PlayerIndex;
  moves: unknown[];
  /** How a game the rules did not end was ended: a draw agreed, a resignation,
   *  or a clock run out (`resigning` is then the side whose clock it was). */
  finish?: { reason: "agreed" | "resigned" | "timeout"; resigning?: PlayerIndex };
}

/** One line of "My games". */
export interface ReviewItem {
  source: "record" | "match";
  id: string;
  game: string;
  mode: RecordMode | "online";
  level: AiLevel | null;
  /** The member's seat; null at one screen, where they were both. */
  seat: PlayerIndex | null;
  /** The other side: a member's name online, else null (the computer, or the same screen). */
  opponent: string | null;
  winner: PlayerIndex | null;
  reason: string | null;
  moveCount: number;
  finishedAt: string;
}

export interface ReviewRecord extends ReviewItem {
  /** Chess against the computer: the strength it played at, 0-100, from the game's result. */
  strength: number | null;
  /** Chess moves for a chess game; the game's own moves for the others. */
  moves: ChessMove[];
  options: unknown;
  seed: number | null;
}

export const RECORD_MAX_MOVES = 1000;

/** Keeps a finished local game; false when this member already sent it. */
export function saveRecord(db: Db, memberId: string, input: RecordInput): { recorded: boolean; id: string } {
  if (input.mode === "computer" && (input.level === undefined || input.seat === undefined)) {
    throw new MatchError(400, "A game against the computer needs its level and the player's seat");
  }
  if (input.moves.length > RECORD_MAX_MOVES) throw new MatchError(400, "Too many moves");
  const kept = RECORD_GAMES[input.game];
  const game = getGame(input.game);
  if (!kept || !game) throw new MatchError(400, `Games of ${input.game} are not kept`);
  if (input.mode === "local" && !kept.local) throw new MatchError(400, `${input.game} is not played two at one screen`);
  const dealt = input.game === "dominoes";
  if (dealt && input.seed === undefined) throw new MatchError(400, "A dealt game needs its seed");
  let moves: unknown[];
  let options: unknown;
  let state: { status: GameStatus };
  try {
    options = game.parseOptions(input.options ?? game.defaultOptions);
    moves = input.moves.map((move) => game.parseMove(move));
    state = game.createGame(options, dealt ? input.seed : undefined);
    for (const move of moves) state = game.applyMove(state, move);
    const finish = input.finish;
    if (state.status.kind === "playing" && finish) {
      if (finish.reason === "timeout") {
        if (!game.timeout) throw new Error("This game has no clock");
        state = game.timeout(state, finish.resigning ?? state.status.turn);
      } else {
        state = game.finish(state, finish.reason, finish.resigning);
      }
    }
  } catch (error) {
    throw new MatchError(400, `Not a legal game: ${(error as Error).message}`);
  }
  const status = state.status;
  if (status.kind !== "finished") throw new MatchError(400, "The game is not over");

  const existing = db.prepare("SELECT id FROM game_records WHERE member_id = ? AND game_key = ?").get(memberId, input.key) as { id: string } | undefined;
  if (existing) return { recorded: false, id: existing.id };
  const id = nanoid(16);
  db.prepare(`
    INSERT INTO game_records (id, member_id, game, game_key, mode, level, seat, moves, finish_reason, winner, options, seed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, memberId, input.game, input.key, input.mode,
    input.mode === "computer" ? input.level : null,
    input.mode === "computer" ? input.seat : null,
    JSON.stringify(moves), status.reason, status.winner,
    // Chess has no options; its records have always gone without.
    input.game === "chess" ? null : JSON.stringify(options), dealt ? input.seed : null
  );
  return { recorded: true, id };
}

interface RecordRow {
  id: string;
  game: string;
  mode: RecordMode;
  level: AiLevel | null;
  seat: PlayerIndex | null;
  moves: string;
  finish_reason: string;
  winner: PlayerIndex | null;
  finished_at: string;
  options: string | null;
  seed: number | null;
  strength?: number | null;
}

function recordItem(row: RecordRow): ReviewRecord {
  const moves = JSON.parse(row.moves) as ChessMove[];
  return {
    source: "record", id: row.id, game: row.game, mode: row.mode, level: row.level, seat: row.seat,
    opponent: null, winner: row.winner, reason: row.finish_reason, moveCount: moves.length, finishedAt: row.finished_at, moves,
    options: row.options === null ? null : JSON.parse(row.options), seed: row.seed,
    strength: row.strength ?? null
  };
}

interface MatchRow {
  id: string;
  game: string;
  blue_id: string;
  red_id: string;
  move_count: number;
  finish_reason: string | null;
  winner: PlayerIndex | null;
  finished_at: string | null;
  updated_at: string;
}

/** The member's finished games of `game`, online and local, newest first. */
export function listReviews(db: Db, memberId: string, game: string, limit = 50): ReviewItem[] {
  const names = new Map((db.prepare("SELECT id, name FROM members").all() as { id: string; name: string }[]).map((m) => [m.id, m.name]));
  const records = (db.prepare(
    "SELECT * FROM game_records WHERE member_id = ? AND game = ? ORDER BY finished_at DESC LIMIT ?"
  ).all(memberId, game, limit) as RecordRow[]).map((row): ReviewItem => {
    const { moves: _moves, strength: _strength, ...item } = recordItem(row);
    return item;
  });
  const matches = (db.prepare(`
    SELECT id, game, blue_id, red_id, move_count, finish_reason, winner, finished_at, updated_at FROM matches
    WHERE status = 'finished' AND game = ? AND (blue_id = ? OR red_id = ?)
    ORDER BY COALESCE(finished_at, updated_at) DESC LIMIT ?
  `).all(game, memberId, memberId, limit) as MatchRow[]).map((row): ReviewItem => {
    const seat: PlayerIndex = row.blue_id === memberId ? 0 : 1;
    const other = seat === 0 ? row.red_id : row.blue_id;
    return {
      source: "match", id: row.id, game: row.game, mode: "online", level: null, seat,
      opponent: names.get(other) ?? other, winner: row.winner, reason: row.finish_reason,
      moveCount: row.move_count, finishedAt: row.finished_at ?? row.updated_at
    };
  });
  return [...records, ...matches].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)).slice(0, limit);
}

/** One of the member's own local games, moves and all; null for anyone else's. */
export function getRecord(db: Db, memberId: string, id: string): ReviewRecord | null {
  const row = db.prepare(`
    SELECT *, (SELECT strength FROM computer_results r
      WHERE r.member_id = game_records.member_id AND r.game = game_records.game AND r.game_key = game_records.game_key) AS strength
    FROM game_records WHERE id = ? AND member_id = ?
  `).get(id, memberId) as RecordRow | undefined;
  return row ? recordItem(row) : null;
}
