import { Chess, type ChessState } from "@isputnik/games-engine";

// How long the computer takes over a move. Its search is done in a blink, and
// an answer that lands with the player's own piece still in the air is hard to
// follow and feels like a machine; so it takes about as long as a person would:
// less in the opening or when there is only one move, more when there is much
// to choose from, and never the same twice.

/** The part of its time left the computer spends on one move, on the clock. */
const CLOCK_SHARE = 0.03;
const CLOCK_LEAST = 250;

/** The pause before the computer's move, in ms. `left` is its time left in a
 *  game on the clock, which it must not think away; null without one. */
export function thinkTime(state: ChessState, left: number | null, random: () => number): number {
  const choices = Chess.legalMoves(state).length;
  let ms: number;
  if (choices <= 1) ms = 900;
  else if (state.moves.length < 6) ms = 1200 + random() * 700;
  else ms = 1400 + Math.min(choices, 40) * 25 + random() * 1000;
  if (left !== null) ms = Math.min(ms, Math.max(CLOCK_LEAST, left * CLOCK_SHARE));
  return Math.round(ms);
}
