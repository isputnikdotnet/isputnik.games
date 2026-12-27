import { TEMPLATES } from "../engine/catalog.ts";
import { costOf } from "../engine/cost.ts";
import { fuelled } from "../engine/fuel.ts";
import { evaluate } from "../engine/performance.ts";
import type { Design, Livery } from "../engine/types.ts";

// What invented makers sell. Each is a design like the player's own, so its seats,
// range, runway, fuel and price come from the designer's formulas.

export interface Model {
  id: string;
  maker: string;
  name: string;
  /** The country it is built in. */
  country: string;
  design: Design;
  seats: number;
  business: number;
  economy: number;
  aisles: number;
  /** Kilometres with a full cabin. */
  range: number;
  /** Metres of runway. */
  runway: number;
  /** Litres to take one seat 100 km. */
  fuel: number;
  /** Kilometres an hour. */
  speed: number;
  /** Tonnes at take-off. */
  weight: number;
  /** Millions of dollars. */
  price: number;
  /** Millions of dollars a month. */
  lease: number;
}

/** What a maker adds to what an aircraft costs it. */
const MARGIN = 1.12;
/** Renting costs more in the end than owning, but asks for no money first. */
export const LEASE = 0.0095;
/** Paid when an aircraft is rented, in months of rent. Given up when it goes back. */
export const DEPOSIT = 3;

const PLAIN: Livery = { base: "#f4f6f8", accent: "#8fa3ad", tail: "#5d7480", belly: "#d5dae0", title: "" };

function model(id: string, maker: string, name: string, country: string, base: keyof typeof TEMPLATES, over: Partial<Design>): Model {
  const design = fuelled({ ...TEMPLATES[base], fleet: 700, ...over, name, livery: PLAIN }).design;
  const result = evaluate(design);
  const cost = costOf(design, result);
  if (!cost || result.range === null || result.runway === null || result.fuelPerSeat === null || result.takeoffWeight === null) throw new Error(`${name} can't fly`);
  const price = cost.price * MARGIN;
  return {
    id, maker, name, country, design, price, lease: price * LEASE,
    seats: result.cabin.seats, business: result.cabin.business, economy: result.cabin.economy, aisles: result.cabin.aisles,
    range: result.range, runway: result.runway, fuel: result.fuelPerSeat, speed: result.cruiseSpeed, weight: result.takeoffWeight / 1000
  };
}

export const MODELS: readonly Model[] = [
  model("p50", "Prairie", "Prairie P50", "us", "regional", { length: 26, diameter: 2.7, span: 27, area: 68, sweep: 6, tip: "winglet", engine: "h75", place: "wing", cruiseMach: 0.74, distance: 1400, businessRows: 0, pitch: 31, seatWidth: 17 }),
  model("p100", "Prairie", "Prairie P100", "us", "regional", { length: 32, diameter: 2.75, span: 29, area: 72, sweep: 8, tip: "winglet", engine: "h75", place: "wing", cruiseMach: 0.75, distance: 2600, businessRows: 0, pitch: 31, seatWidth: 17 }),
  model("ax90", "Aurora", "Aurora AX-90", "fr", "regional", {}),
  model("ax220", "Aurora", "Aurora AX-220", "fr", "narrow", {}),
  model("p240", "Prairie", "Prairie P240", "us", "narrow", { length: 48, diameter: 3.7, material: "aluminium", span: 40, area: 165, sweep: 24, engine: "h140", cruiseMach: 0.79, distance: 4200, businessRows: 0, pitch: 30, seatWidth: 16.5 }),
  model("ax150", "Aurora", "Aurora AX-150LR", "fr", "narrow", { length: 40, diameter: 3.65, span: 36, area: 138, sweep: 25, tip: "raked", engine: "m130", cruiseMach: 0.8, distance: 7300, businessRows: 4, pitch: 31, seatWidth: 16.5 }),
  model("ax330", "Aurora", "Aurora AX-330", "fr", "wide", {}),
  model("ax500", "Aurora", "Aurora AX-500", "fr", "jumbo", {}),
  model("t95", "Taiga", "Taiga T95", "ru", "regional", { length: 33, diameter: 3.2, material: "aluminium", span: 30, area: 84, sweep: 20, engine: "h75", place: "wing", distance: 3000, businessRows: 2 }),
  model("t210", "Taiga", "Taiga T210", "ru", "narrow", { length: 43, diameter: 4, material: "lithium", span: 38, area: 142, engine: "h140", distance: 5500 }),
  model("l190", "Long River", "Long River L190", "cn", "narrow", { length: 40.5, diameter: 3.95, material: "aluminium", span: 36, area: 134, engine: "h140", distance: 4600, fleet: 1000 }),
  model("l290", "Long River", "Long River L290", "cn", "wide", { length: 57, diameter: 5.7, material: "lithium", span: 58, area: 340, engine: "h330", distance: 9500, businessRows: 5, fleet: 500 })
];
export const modelOf = (id: string): Model => MODELS.find((each) => each.id === id)!;
