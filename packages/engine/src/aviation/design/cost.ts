import { OWN, TECHS, engineOf } from "./catalog.js";
import { craftOf } from "./craft.js";
import { fuelIn } from "../airline/times.js";
import { TODAY } from "../airline/years.js";
import type { Performance } from "./performance.js";
import type { Design } from "./types.js";

// What it costs, in millions of dollars unless said otherwise. Rough on purpose:
// held to what real programmes and airliners are said to cost in test/cost.test.ts.

export interface Cost {
  /** Designing, testing and certifying the aircraft. */
  airframe: number;
  /** The same for its own engine; 0 when a maker sells it. */
  engine: number;
  /** One aircraft's structure, systems and cabin, and its engines. */
  body: number;
  power: number;
  /** One aircraft's share of the development. */
  share: number;
  /** What each must sell for to earn everything back. */
  price: number;
  /** Dollars to fly one seat 100 km: fuel, and the aircraft wearing out. */
  fuelPerSeat: number;
  ownPerSeat: number;
  perSeat: number;
}

/** Dollars for a litre of jet fuel today. */
const FUEL = 0.65;
/** Hours an airliner flies in its life. */
const LIFE = 60000;
/** Keeping it in order and paying for the loan, on top of the price. */
const UPKEEP = 1.6;

/** Null for an aircraft that can't fly or has nobody to carry. */
export function costOf(design: Design, result: Performance): Cost | null {
  const { emptyWeight, weights, cabin, fuelPerSeat, cruiseSpeed } = result;
  if (emptyWeight === null || !weights || !cabin.seats || fuelPerSeat === null) return null;
  const spec = engineOf(design);
  const own = design.engine === OWN;
  const material = { aluminium: 0.9, lithium: 0.95, composite: 1.05 }[design.material];
  // The first of its kind has everything to prove.
  const novelty = (design.body === "blended" ? 1.8 : 1) * (design.strut ? 1.3 : 1) * (design.place === "buried" ? 1.25 : 1) * (spec.open ? 1.1 : 1);
  const { develop } = craftOf(design);
  const airframe = develop * 5800 * (emptyWeight / 37000) ** 0.8 * material * novelty;
  const engine = own ? develop * 2200 * (spec.thrust / 130) ** 0.55 * TECHS[design.ownTech].develop : 0;
  // Every doubling of the number built makes each a tenth cheaper.
  const practice = (design.fleet / 500) ** Math.log2(0.9);
  const body = ((emptyWeight - weights.engines) / 1000) * 0.72 * material * practice;
  const power = spec.price * design.engines * (own ? practice : 1);
  const share = (airframe + engine) / design.fleet;
  const price = body + power + share;
  const seatFuel = fuelPerSeat * FUEL * fuelIn(design.year ?? TODAY);
  const ownPerSeat = ((price * 1e6 * UPKEEP) / (LIFE * cruiseSpeed) / cabin.seats) * 100;
  return { airframe, engine, body, power, share, price, fuelPerSeat: seatFuel, ownPerSeat, perSeat: seatFuel + ownPerSeat };
}
