// How good a player is at a position, and where each formation puts its
// eleven. A rating is computed from the attributes that matter at the
// position and never stored, so no single "overall" drives the engine.
import type { Attribute, Attributes, Formation, Player, Position } from "./types.js";

type Weights = Partial<Record<Attribute, number>>;

export const POSITION_WEIGHTS: Record<Position, Weights> = {
  GK: { goalkeeping: 6, positioning: 2, composure: 1, strength: 0.5, passing: 0.5 },
  CB: { tackling: 3, heading: 2.5, positioning: 2.5, strength: 2, pace: 1, composure: 1, passing: 0.5 },
  FB: { tackling: 2, pace: 2, positioning: 1.5, crossing: 1.5, stamina: 1.5, workRate: 1, passing: 0.5, dribbling: 0.5 },
  DM: { tackling: 2.5, positioning: 2, passing: 2, workRate: 1.5, stamina: 1, strength: 1, vision: 1 },
  CM: { passing: 3, vision: 2, stamina: 1.5, workRate: 1.5, tackling: 1, dribbling: 1, composure: 1, shooting: 0.5 },
  WM: { crossing: 2, pace: 2, stamina: 1.5, passing: 1.5, dribbling: 1.5, workRate: 1, tackling: 0.5 },
  AM: { passing: 2.5, vision: 2.5, dribbling: 2, shooting: 1.5, composure: 1.5 },
  W: { pace: 2.5, dribbling: 2.5, crossing: 2, shooting: 1, composure: 1 },
  ST: { shooting: 3, composure: 2, positioning: 2, pace: 1.5, heading: 1.5, strength: 1, dribbling: 1 }
};

/** What playing out of position costs, by familiarity (2 natural, 1 can play, 0 poor). */
const FAMILIARITY_COST = [4, 1.5, 0];

export function weightedRating(attrs: Attributes, position: Position): number {
  const weights = POSITION_WEIGHTS[position];
  let sum = 0;
  let total = 0;
  for (const key in weights) {
    const w = weights[key as Attribute]!;
    sum += attrs[key as Attribute] * w;
    total += w;
  }
  return sum / total;
}

/** A player's rating at a position, 1–20, out-of-position cost included. */
export function positionRating(player: Player, position: Position): number {
  const familiarity = player.positions[position] ?? 0;
  const cost = position === "GK" || player.positions.GK ? (familiarity ? FAMILIARITY_COST[familiarity] : 9) : FAMILIARITY_COST[familiarity];
  return Math.max(1, weightedRating(player.attrs, position) - cost);
}

/** The best rating a player has anywhere, and where. */
export function bestPosition(player: Player): { position: Position; rating: number } {
  let best: { position: Position; rating: number } = { position: "ST", rating: -1 };
  for (const key in player.positions) {
    const position = key as Position;
    const rating = positionRating(player, position);
    if (rating > best.rating) best = { position, rating };
  }
  return best;
}

export function playerLevel(player: Player): number {
  return bestPosition(player).rating;
}

/** 0 left, 1 centre, 2 right. */
export type Lane = 0 | 1 | 2;
/** D defence, M midfield, A attack. */
export type Unit = "GK" | "D" | "M" | "A";

export interface Slot {
  position: Position;
  lane: Lane;
  unit: Unit;
  /** 0 own goal line … 1 the opponent's, for drawing the shape. */
  depth: number;
  /** 0 left touchline … 1 right, for drawing the shape. */
  across: number;
}

const s = (position: Position, lane: Lane, unit: Unit, depth: number, across: number): Slot => ({ position, lane, unit, depth, across });

export const FORMATION_SLOTS: Record<Formation, readonly Slot[]> = {
  "4-4-2": [
    s("GK", 1, "GK", 0.04, 0.5),
    s("FB", 0, "D", 0.22, 0.12), s("CB", 1, "D", 0.18, 0.38), s("CB", 1, "D", 0.18, 0.62), s("FB", 2, "D", 0.22, 0.88),
    s("WM", 0, "M", 0.48, 0.12), s("CM", 1, "M", 0.45, 0.38), s("CM", 1, "M", 0.45, 0.62), s("WM", 2, "M", 0.48, 0.88),
    s("ST", 1, "A", 0.72, 0.4), s("ST", 1, "A", 0.72, 0.6)
  ],
  "4-3-3": [
    s("GK", 1, "GK", 0.04, 0.5),
    s("FB", 0, "D", 0.22, 0.12), s("CB", 1, "D", 0.18, 0.38), s("CB", 1, "D", 0.18, 0.62), s("FB", 2, "D", 0.22, 0.88),
    s("CM", 1, "M", 0.45, 0.3), s("DM", 1, "M", 0.36, 0.5), s("CM", 1, "M", 0.45, 0.7),
    s("W", 0, "A", 0.7, 0.15), s("ST", 1, "A", 0.75, 0.5), s("W", 2, "A", 0.7, 0.85)
  ],
  "4-2-3-1": [
    s("GK", 1, "GK", 0.04, 0.5),
    s("FB", 0, "D", 0.22, 0.12), s("CB", 1, "D", 0.18, 0.38), s("CB", 1, "D", 0.18, 0.62), s("FB", 2, "D", 0.22, 0.88),
    s("DM", 1, "M", 0.36, 0.38), s("DM", 1, "M", 0.36, 0.62),
    s("W", 0, "A", 0.6, 0.15), s("AM", 1, "M", 0.58, 0.5), s("W", 2, "A", 0.6, 0.85),
    s("ST", 1, "A", 0.78, 0.5)
  ],
  "3-5-2": [
    s("GK", 1, "GK", 0.04, 0.5),
    s("CB", 1, "D", 0.18, 0.28), s("CB", 1, "D", 0.16, 0.5), s("CB", 1, "D", 0.18, 0.72),
    s("WM", 0, "M", 0.45, 0.08), s("CM", 1, "M", 0.46, 0.32), s("DM", 1, "M", 0.36, 0.5), s("CM", 1, "M", 0.46, 0.68), s("WM", 2, "M", 0.45, 0.92),
    s("ST", 1, "A", 0.72, 0.4), s("ST", 1, "A", 0.72, 0.6)
  ],
  "5-3-2": [
    s("GK", 1, "GK", 0.04, 0.5),
    s("FB", 0, "D", 0.26, 0.08), s("CB", 1, "D", 0.18, 0.3), s("CB", 1, "D", 0.16, 0.5), s("CB", 1, "D", 0.18, 0.7), s("FB", 2, "D", 0.26, 0.92),
    s("CM", 1, "M", 0.44, 0.3), s("CM", 1, "M", 0.42, 0.5), s("CM", 1, "M", 0.44, 0.7),
    s("ST", 1, "A", 0.72, 0.4), s("ST", 1, "A", 0.72, 0.6)
  ]
};
