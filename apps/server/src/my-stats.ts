// A member's own numbers, for the lobby's "My stats" card and the My stats
// page: every finished board game of theirs (online, against the computer, two
// at one screen — the same games history.ts lists), counted for this month and
// for all time, by game and by way of playing; their runs of wins; their chess
// and puzzle ratings; their best scores at the games for one player; and the
// days of the last weeks they played on, for the activity chart. The lobby's
// family stats (stats.ts) count online matches only; these count everything.
import type { Db } from "./db.js";
import { historyFor, type HistoryItem } from "./history.js";
import { chessRatingOf, type ChessRating } from "./chess-rating.js";
import { puzzleMe, type PuzzleMe } from "./puzzles.js";
import { arcadeStats, type ArcadeRow } from "./arcade.js";
import { monthStart } from "./stats.js";

export interface Tally {
  played: number;
  won: number;
  lost: number;
  drawn: number;
}

export interface GameTally extends Tally {
  game: string;
  /** When the member last finished a game of it. */
  lastPlayed: string;
}

export interface PeriodStats {
  total: Tally;
  byGame: GameTally[];
  byMode: { online: Tally; computer: Tally; local: Tally };
}

export interface MyStats {
  since: string;
  month: PeriodStats;
  all: PeriodStats;
  /** Wins in a row now, and the longest run ever; draws and losses break a run. */
  streak: number;
  bestStreak: number;
  chessRating: ChessRating;
  puzzles: PuzzleMe;
  /** Best scores at the games for one player, all time. */
  arcade: Omit<ArcadeRow, "id" | "name">[];
  /** When each game of the last ACTIVITY_DAYS finished: the page buckets them by the reader's own days. */
  recent: string[];
}

/** Twelve full weeks and today. */
export const ACTIVITY_DAYS = 7 * 13;

const empty = (): Tally => ({ played: 0, won: 0, lost: 0, drawn: 0 });

function count(tally: Tally, item: HistoryItem) {
  tally.played++;
  if (item.result === "won") tally.won++;
  else if (item.result === "lost") tally.lost++;
  else if (item.result === "drawn") tally.drawn++;
}

function period(items: HistoryItem[]): PeriodStats {
  const total = empty();
  const byMode = { online: empty(), computer: empty(), local: empty() };
  const byGame = new Map<string, GameTally>();
  for (const item of items) {
    count(total, item);
    count(byMode[item.mode], item);
    let entry = byGame.get(item.game);
    // Items come newest first: the first one seen is the last played.
    if (!entry) byGame.set(item.game, (entry = { game: item.game, ...empty(), lastPlayed: item.finishedAt }));
    count(entry, item);
  }
  return { total, byMode, byGame: [...byGame.values()].sort((a, b) => b.played - a.played || b.lastPlayed.localeCompare(a.lastPlayed)) };
}

export function myStats(db: Db, memberId: string, since: string = monthStart(), now = new Date()): MyStats {
  const items = historyFor(db, memberId, { limit: -1 });

  // Runs count games with a side: two at one screen, the member was both.
  let streak = 0;
  let bestStreak = 0;
  let run = 0;
  let current = true;
  for (const item of items) {
    if (item.result === null) continue;
    if (item.result === "won") {
      run++;
      bestStreak = Math.max(bestStreak, run);
    } else {
      if (current) streak = run;
      current = false;
      run = 0;
    }
  }
  if (current) streak = run;

  const from = new Date(now.getTime() - ACTIVITY_DAYS * 86_400_000).toISOString();
  const names = new Map<string, string>();
  return {
    since,
    month: period(items.filter((item) => item.finishedAt >= since)),
    all: period(items),
    streak,
    bestStreak,
    chessRating: chessRatingOf(db, memberId),
    puzzles: puzzleMe(db, memberId),
    arcade: arcadeStats(db, names, since).all
      .filter((row) => row.id === memberId)
      .map(({ game, variant, best, played }) => ({ game, variant, best, played })),
    recent: items.filter((item) => item.finishedAt >= from).map((item) => item.finishedAt)
  };
}
