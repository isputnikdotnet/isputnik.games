// A member's game history: every finished game they played, of every board
// game, newest first. Three sources, each already kept for its own reason:
//   - online matches (matches): every game, moves and all — between the two
//     players only, as every match is;
//   - games played on one device (game_records): moves and all, the member's
//     own — chess since 0.22, the other board games since 0.31;
//   - games against the computer from before their moves were kept
//     (computer_results): the result only, so they are listed but cannot be
//     stepped through.
// Chess rows carry what the game did to the member's chess rating.
import type { AiLevel, PlayerIndex } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { chessRatingChanges, computerChangeKey, matchChangeKey } from "./chess-rating.js";
import { isGuestId } from "./identity.js";

export type HistoryResult = "won" | "lost" | "drawn";

export interface HistoryItem {
  /** match: an online match; record: a game kept from one device;
   *  result: a game against the computer kept as its result only. */
  source: "match" | "record" | "result";
  id: string;
  game: string;
  mode: "online" | "computer" | "local";
  /** Against the computer: its level (its strength, when played at one). */
  level: AiLevel | null;
  strength: number | null;
  /** The other player online: their name, and whether they came by guest link. */
  opponent: string | null;
  opponentGuest: boolean;
  /** The member's seat; null when they played both sides at one screen, or unknown. */
  seat: PlayerIndex | null;
  /** From the member's side; null at one screen, where they were both. */
  result: HistoryResult | null;
  /** The seat that won, when known; null for a draw. */
  winner: PlayerIndex | null;
  reason: string | null;
  moveCount: number | null;
  finishedAt: string;
  /** Chess: what this game did to the member's rating; null when it was not rated. */
  ratingChange: number | null;
  /** Its moves are kept, so it can be stepped through. */
  replayable: boolean;
}

export const HISTORY_LIMIT = 300;

function resultOf(seat: PlayerIndex | null, winner: PlayerIndex | null): HistoryResult | null {
  if (winner === null) return "drawn";
  if (seat === null) return null;
  return winner === seat ? "won" : "lost";
}

/**
 * The member's finished games, newest first, of one game or of all. `only`
 * narrows it to one match: a guest's world is the match their link named.
 */
export function historyFor(db: Db, memberId: string, options: { game?: string; only?: string; limit?: number } = {}): HistoryItem[] {
  const game = options.game ?? null;
  // SQLite reads a negative LIMIT as none: my-stats.ts counts every game.
  const limit = options.limit ?? HISTORY_LIMIT;
  const only = options.only ?? null;
  const names = new Map((db.prepare("SELECT id, name FROM members").all() as { id: string; name: string }[]).map((m) => [m.id, m.name]));
  const changes = chessRatingChanges(db);
  const items: HistoryItem[] = [];

  const matches = db.prepare(`
    SELECT id, game, blue_id, red_id, move_count, finish_reason, winner, finished_at, updated_at FROM matches
    WHERE status = 'finished' AND (blue_id = ? OR red_id = ?) AND (? IS NULL OR game = ?) AND (? IS NULL OR id = ?)
    ORDER BY COALESCE(finished_at, updated_at) DESC LIMIT ?
  `).all(memberId, memberId, game, game, only, only, limit) as {
    id: string; game: string; blue_id: string; red_id: string; move_count: number; finish_reason: string | null;
    winner: PlayerIndex | null; finished_at: string | null; updated_at: string;
  }[];
  for (const row of matches) {
    const seat: PlayerIndex = row.blue_id === memberId ? 0 : 1;
    const other = seat === 0 ? row.red_id : row.blue_id;
    items.push({
      source: "match", id: row.id, game: row.game, mode: "online", level: null, strength: null,
      opponent: names.get(other) ?? other, opponentGuest: isGuestId(other), seat,
      result: resultOf(seat, row.winner), winner: row.winner, reason: row.finish_reason, moveCount: row.move_count,
      finishedAt: row.finished_at ?? row.updated_at,
      ratingChange: row.game === "chess" ? changes.get(matchChangeKey(row.id, memberId)) ?? null : null,
      replayable: true
    });
  }
  // A guest has no games of their own beyond the one match.
  if (only !== null) return items;

  const keptKeys = new Set<string>();
  const records = db.prepare(`
    SELECT id, game, game_key, mode, level, seat, moves, finish_reason, winner, finished_at,
      (SELECT strength FROM computer_results r
      WHERE r.member_id = game_records.member_id AND r.game = game_records.game AND r.game_key = game_records.game_key) AS strength
    FROM game_records
    WHERE member_id = ? AND (? IS NULL OR game = ?)
    ORDER BY finished_at DESC LIMIT ?
  `).all(memberId, game, game, limit) as {
    id: string; game: string; game_key: string; mode: "computer" | "local"; level: AiLevel | null; seat: PlayerIndex | null;
    strength: number | null; moves: string; finish_reason: string; winner: PlayerIndex | null; finished_at: string;
  }[];
  for (const row of records) {
    keptKeys.add(`${row.game}:${row.game_key}`);
    items.push({
      source: "record", id: row.id, game: row.game, mode: row.mode, level: row.level, strength: row.strength,
      opponent: null, opponentGuest: false, seat: row.seat,
      result: resultOf(row.seat, row.winner), winner: row.winner, reason: row.finish_reason,
      moveCount: (JSON.parse(row.moves) as unknown[]).length, finishedAt: row.finished_at,
      ratingChange: row.mode === "computer" ? changes.get(computerChangeKey(memberId, row.game_key)) ?? null : null,
      replayable: true
    });
  }

  // Results of games against the computer whose moves were never kept: those
  // from before their game's moves were.
  const results = db.prepare(`
    SELECT id, game, game_key, level, strength, result, finished_at FROM computer_results
    WHERE member_id = ? AND (? IS NULL OR game = ?)
    ORDER BY finished_at DESC LIMIT ?
  `).all(memberId, game, game, limit) as {
    id: number; game: string; game_key: string; level: AiLevel; strength: number | null; result: HistoryResult; finished_at: string;
  }[];
  for (const row of results) {
    if (keptKeys.has(`${row.game}:${row.game_key}`)) continue;
    items.push({
      source: "result", id: String(row.id), game: row.game, mode: "computer", level: row.level, strength: row.strength,
      opponent: null, opponentGuest: false, seat: null,
      result: row.result, winner: null, reason: null, moveCount: null, finishedAt: row.finished_at,
      ratingChange: row.game === "chess" ? changes.get(computerChangeKey(memberId, row.game_key)) ?? null : null,
      replayable: false
    });
  }

  return items.sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)).slice(0, limit < 0 ? undefined : limit);
}
