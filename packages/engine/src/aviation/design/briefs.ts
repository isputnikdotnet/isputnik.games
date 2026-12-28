import { BEST } from "./brief-best.js";
import { OWN, TEMPLATES } from "./catalog.js";
import { costOf } from "./cost.js";
import { fuelled } from "./fuel.js";
import { futureOf } from "./future.js";
import { evaluate, type Performance } from "./performance.js";
import type { Design } from "./types.js";

// An airline's request: limits to meet and one figure to do best on. Codes and
// figures only; the airlines and their wishes are put into words by the screen.

export type Limit =
  /** At least so many seats, business seats, inches between rows, inches of seat, km/h. */
  | { kind: "seats" | "business" | "pitch" | "seatWidth" | "speed"; least: number; most?: never }
  /** At most so many metres of runway, metres of span at the gate, millions for one,
   *  litres for a seat over 100 km. */
  | { kind: "runway" | "gate" | "price" | "fuel"; most: number; least?: never }
  /** Metal only, nothing nobody has flown yet, an engine that is on sale. */
  | { kind: "metal" | "known" | "bought"; least?: never; most?: never };

/** What is measured: as many seats as can be, as little as can be of the rest. */
export type Goal = "fuel" | "seatCost" | "price" | "seats";

export interface Brief {
  id: string;
  /** 1 easy to 3 hard. */
  level: 1 | 2 | 3;
  /** Kilometres with every seat taken, and how many the airline orders. */
  distance: number;
  fleet: number;
  limits: readonly Limit[];
  goal: Goal;
  /** The aircraft a player sets out from. */
  start: keyof typeof TEMPLATES;
}

export const BRIEFS: readonly Brief[] = [
  { id: "islands", level: 1, distance: 800, fleet: 200, goal: "fuel", start: "regional",
    limits: [{ kind: "seats", least: 50 }, { kind: "price", most: 36 }, { kind: "runway", most: 1400 }, { kind: "gate", most: 28 }, { kind: "pitch", least: 30 }, { kind: "known" }] },
  { id: "beach", level: 1, distance: 4000, fleet: 600, goal: "seatCost", start: "narrow",
    limits: [{ kind: "seats", least: 189 }, { kind: "runway", most: 2300 }, { kind: "gate", most: 36 }, { kind: "known" }] },
  { id: "metal", level: 1, distance: 2000, fleet: 300, goal: "price", start: "regional",
    limits: [{ kind: "seats", least: 100 }, { kind: "runway", most: 1700 }, { kind: "fuel", most: 1.7 }, { kind: "pitch", least: 31 }, { kind: "metal" }, { kind: "bought" }, { kind: "known" }] },
  { id: "shuttle", level: 2, distance: 1000, fleet: 400, goal: "seatCost", start: "wide",
    limits: [{ kind: "seats", least: 260 }, { kind: "runway", most: 2000 }, { kind: "gate", most: 52 }, { kind: "pitch", least: 30 }, { kind: "known" }] },
  { id: "north", level: 2, distance: 8500, fleet: 300, goal: "fuel", start: "narrow",
    limits: [{ kind: "seats", least: 120 }, { kind: "business", least: 16 }, { kind: "runway", most: 2300 }, { kind: "gate", most: 36 }, { kind: "pitch", least: 32 }, { kind: "bought" }, { kind: "known" }] },
  { id: "ocean", level: 2, distance: 14000, fleet: 300, goal: "fuel", start: "wide",
    limits: [{ kind: "seats", least: 300 }, { kind: "business", least: 40 }, { kind: "runway", most: 2800 }, { kind: "gate", most: 65 }, { kind: "price", most: 155 }, { kind: "pitch", least: 32 }, { kind: "speed", least: 880 }, { kind: "known" }] },
  { id: "express", level: 2, distance: 7000, fleet: 300, goal: "seatCost", start: "wide",
    limits: [{ kind: "seats", least: 200 }, { kind: "business", least: 40 }, { kind: "runway", most: 2500 }, { kind: "gate", most: 52 }, { kind: "pitch", least: 31 }, { kind: "speed", least: 950 }, { kind: "known" }] },
  { id: "crowd", level: 3, distance: 5000, fleet: 250, goal: "seats", start: "jumbo",
    limits: [{ kind: "runway", most: 2400 }, { kind: "gate", most: 65 }, { kind: "price", most: 180 }, { kind: "pitch", least: 31 }, { kind: "seatWidth", least: 17.5 }, { kind: "speed", least: 820 }, { kind: "known" }] },
  { id: "green", level: 3, distance: 5000, fleet: 800, goal: "fuel", start: "strut",
    limits: [{ kind: "seats", least: 180 }, { kind: "runway", most: 1900 }, { kind: "gate", most: 36 }, { kind: "price", most: 65 }, { kind: "pitch", least: 30 }, { kind: "speed", least: 820 }] },
  { id: "giant", level: 3, distance: 13000, fleet: 300, goal: "fuel", start: "blended",
    limits: [{ kind: "seats", least: 450 }, { kind: "price", most: 240 }, { kind: "business", least: 40 }, { kind: "runway", most: 2300 }, { kind: "gate", most: 80 }, { kind: "pitch", least: 32 }, { kind: "seatWidth", least: 18 }, { kind: "speed", least: 860 }] }
];

/** The design as the airline would get it: its distance, its order, and fuel
 *  for just that. */
export const forBrief = (brief: Brief, design: Design): Design =>
  design.distance === brief.distance && design.fleet === brief.fleet ? design : fuelled({ ...design, distance: brief.distance, fleet: brief.fleet }).design;

export interface Mark {
  /** Every limit, whether it is met and what the design has; null for a yes or no. */
  limits: { limit: Limit; met: boolean; value: number | null }[];
  /** It flies the distance, and nothing in the design check is worse than advice. */
  flies: boolean;
  sound: boolean;
  /** The goal's figure, once there is one. */
  value: number | null;
  /** 100 matches the best found. Null until everything is met. */
  score: number | null;
}

function goalOf(goal: Goal, design: Design, result: Performance): number | null {
  if (goal === "fuel") return result.fuelPerSeat;
  if (goal === "seats") return result.cabin.seats || null;
  const cost = costOf(design, result);
  return cost && (goal === "price" ? cost.price : cost.perSeat);
}

export function mark(brief: Brief, design: Design, result: Performance): Mark {
  const limits = brief.limits.map((limit): Mark["limits"][number] => {
    if (limit.kind === "metal") return { limit, met: design.material !== "composite", value: null };
    if (limit.kind === "known") return { limit, met: futureOf(design).length === 0, value: null };
    if (limit.kind === "bought") return { limit, met: design.engine !== OWN, value: null };
    if (limit.least !== undefined && limit.most === undefined) {
      const value = { seats: result.cabin.seats, business: result.cabin.business, pitch: design.pitch, seatWidth: design.seatWidth, speed: result.cruiseSpeed }[limit.kind];
      return { limit, met: value >= limit.least, value };
    }
    const value = limit.kind === "runway" ? result.runway : limit.kind === "gate" ? result.layout.gateSpan : limit.kind === "fuel" ? result.fuelPerSeat : costOf(design, result)?.price ?? null;
    return { limit, met: value !== null && value <= limit.most!, value };
  });
  const flies = result.range !== null && result.range >= brief.distance;
  const sound = result.findings.every(({ code, severity }) => severity === "advice" || code === "tooShort");
  const value = goalOf(brief.goal, design, result);
  const all = flies && sound && limits.every(({ met }) => met);
  return { limits, flies, sound, value, score: all && value !== null ? scoreOf(brief, value) : null };
}

/** How far behind the best, in points: a tenth worse costs 25, whichever way
 *  is better. Meeting the limits is always worth something. */
function scoreOf({ id, goal }: Brief, value: number): number {
  const best = BEST[id]!;
  const behind = goal === "seats" ? best / value - 1 : value / best - 1;
  return Math.max(10, Math.min(105, Math.round(100 - 250 * behind)));
}

export const starsOf = (score: number): 1 | 2 | 3 => (score >= 90 ? 3 : score >= 70 ? 2 : 1);

/** Goes up when a formula changes, so that kept scores are worked out again. */
export const BRIEF_RULES = 1;
/** An answer marked as the airline would get it. */
export function markOf(brief: Brief, design: Design): Mark {
  const ready = forBrief(brief, design);
  return mark(brief, ready, evaluate(ready));
}
