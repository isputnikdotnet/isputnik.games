import { TODAY } from "../airline/years.js";
import { EARLIER_ENGINES, ENGINES_FROM, craftOf } from "./craft.js";
import type { Design, EngineSpec, Material, Tech } from "./types.js";

// Made-up makers and engines, spread over the sizes real ones come in. Halden and
// Vantor sell the thriftiest, Northgate older and cheaper ones, Corvane a future
// nobody has flown yet. Those of earlier years are in craft.ts.
export const ENGINES: readonly EngineSpec[] = [
  { id: "k70", name: "Kestrel K70", maker: "Halden", thrust: 70, fan: 1.4, weight: 1450, sfc: 0.55, price: 6.1 },
  { id: "k105", name: "Kestrel K105", maker: "Halden", thrust: 105, fan: 1.88, weight: 2250, sfc: 0.52, price: 8.4 },
  { id: "m130", name: "Magpie M130", maker: "Halden", thrust: 130, fan: 2.0, weight: 2950, sfc: 0.51, price: 10 },
  { id: "m150", name: "Magpie M150", maker: "Halden", thrust: 150, fan: 2.08, weight: 3150, sfc: 0.51, price: 11.2 },
  { id: "c220", name: "Condor C220", maker: "Vantor", thrust: 220, fan: 2.45, weight: 4600, sfc: 0.51, price: 16 },
  { id: "c320", name: "Condor C320", maker: "Vantor", thrust: 320, fan: 2.85, weight: 6000, sfc: 0.505, price: 21.5 },
  { id: "a380", name: "Albatross A380", maker: "Vantor", thrust: 380, fan: 3.0, weight: 7200, sfc: 0.49, price: 24.7 },
  { id: "a470", name: "Albatross A470", maker: "Vantor", thrust: 470, fan: 3.4, weight: 8900, sfc: 0.485, price: 29.3 },
  { id: "h75", name: "Heron H75", maker: "Northgate", thrust: 75, fan: 1.35, weight: 1550, sfc: 0.585, price: 4.4 },
  { id: "h110", name: "Heron H110", maker: "Northgate", thrust: 110, fan: 1.7, weight: 2350, sfc: 0.56, price: 6 },
  { id: "h140", name: "Heron H140", maker: "Northgate", thrust: 140, fan: 1.75, weight: 2850, sfc: 0.55, price: 7.2 },
  { id: "h230", name: "Heron H230", maker: "Northgate", thrust: 230, fan: 2.3, weight: 4750, sfc: 0.545, price: 11.4 },
  { id: "h330", name: "Heron H330", maker: "Northgate", thrust: 330, fan: 2.65, weight: 6200, sfc: 0.535, price: 15.2 },
  { id: "h450", name: "Heron H450", maker: "Northgate", thrust: 450, fan: 3.0, weight: 8700, sfc: 0.52, price: 19.5 },
  // Great slow blades with no cowl round them.
  { id: "o75", name: "Swift S75 open fan", maker: "Corvane", thrust: 75, fan: 2.7, weight: 2000, sfc: 0.45, price: 8.7, open: true },
  { id: "o130", name: "Swift S130 open fan", maker: "Corvane", thrust: 130, fan: 3.5, weight: 3500, sfc: 0.425, price: 13.5, open: true },
  { id: "o200", name: "Swift S200 open fan", maker: "Corvane", thrust: 200, fan: 4.2, weight: 5300, sfc: 0.42, price: 19, open: true }
];
export const MAKERS = ["Halden", "Vantor", "Northgate", "Corvane"] as const;

/** What a player calls an engine and its maker; how it flies stays the same. */
export interface EngineName { id: string; maker: string; name: string }
export const STANDARD_ENGINES: readonly EngineSpec[] = [...ENGINES, ...EARLIER_ENGINES];
/** The years an engine is sold, in a list to look at. */
export function soldIn(id: string): { from: number; until?: number } {
  const early = EARLIER_ENGINES.find((engine) => engine.id === id);
  return early ? { from: early.from, until: early.until } : { from: ENGINES_FROM[id] ?? TODAY };
}
let now = { today: ENGINES, earlier: EARLIER_ENGINES };
/** Puts the player's names in use; engines not on the list keep the game's. */
export function nameEngines(names: readonly EngineName[]): void {
  const called = <Item extends EngineSpec>(engine: Item): Item => { const name = names.find(({ id }) => id === engine.id); return name ? { ...engine, maker: name.maker, name: name.name } : engine; };
  now = names.length ? { today: ENGINES.map(called), earlier: EARLIER_ENGINES.map(called) } : { today: ENGINES, earlier: EARLIER_ENGINES };
}

/** The engines on sale in a year. */
export const enginesIn = (year: number): readonly EngineSpec[] => (year >= TODAY ? now.today
  : [...now.earlier.filter(({ from, until }) => from <= year && until >= year), ...now.today.filter(({ id }) => (ENGINES_FROM[id] ?? TODAY) <= year)]);
/** Who sells engines in a year, always in the same order. */
export function makersIn(year: number): string[] {
  const there = enginesIn(year);
  return [...new Set([...now.today, ...now.earlier].map(({ maker }) => maker))].filter((maker) => there.some((engine) => engine.maker === maker));
}
export const isEngine = (id: unknown): id is string => STANDARD_ENGINES.some((engine) => engine.id === id);

/** The engine a design develops for itself. */
export const OWN = "own";
export const TECHS: Record<Tech, { sfc: number; fan: number; price: number; develop: number }> = {
  proven: { sfc: 1.02, fan: 1, price: 0.9, develop: 0.6 },
  modern: { sfc: 0.96, fan: 1.04, price: 1, develop: 1 },
  bold: { sfc: 0.88, fan: 1.1, price: 1.15, develop: 1.8 }
};

function ownEngine(thrust: number, tech: Tech, year?: number): EngineSpec {
  const { sfc, fan, price } = TECHS[tech];
  const craft = craftOf({ year });
  return {
    id: OWN, name: "Own engine", maker: "Yours", thrust,
    fan: 0.165 * Math.sqrt(thrust) * fan * craft.fan, weight: 21 * thrust,
    sfc: (0.485 + 0.05 * (70 / thrust) ** 1.2) * sfc * craft.sfc,
    // Made at cost, but in far smaller numbers than a maker selling to everyone.
    price: 9.5 * (thrust / 130) ** 0.8 * price
  };
}

export function engineOf(design: Pick<Design, "engine" | "ownThrust" | "ownTech" | "year">): EngineSpec {
  if (design.engine === OWN) return ownEngine(design.ownThrust, design.ownTech, design.year);
  return now.today.find((engine) => engine.id === design.engine) ?? now.earlier.find((engine) => engine.id === design.engine) ?? now.today[2]!;
}

/** Weight of a structure against the same one in ordinary aluminium. */
export const MATERIAL_FACTOR: Record<Material, number> = { aluminium: 1, lithium: 0.96, composite: 0.9 };

export const LIMITS = {
  length: [18, 80],
  diameter: [2.6, 7.2],
  span: [18, 80],
  area: [40, 850],
  sweep: [0, 40],
  cruiseMach: [0.6, 0.92],
  distance: [500, 16000],
  ownThrust: [50, 520],
  fleet: [50, 3000],
  fuelFill: [0.1, 1],
  businessRows: [0, 14],
  pitch: [28, 36],
  seatWidth: [16.5, 19]
} as const satisfies Partial<Record<keyof Design, readonly [number, number]>>;

const AURORA = { base: "#f4f6f8", accent: "#1fb5c4", tail: "#1b2a6b", belly: "#d5dae0", title: "AURORA" };

export const TEMPLATES: Record<"regional" | "narrow" | "wide" | "jumbo" | "strut" | "blended" | "tail", Design> = {
  narrow: {
    name: "Aurora AX-220", distance: 5300, fleet: 500, ownThrust: 130, ownTech: "modern", length: 42, diameter: 4, body: "tube", strut: false, material: "composite", span: 36, area: 126, sweep: 25, tip: "winglet",
    engine: "m130", engines: 2, place: "wing", cruiseMach: 0.78, fuelFill: 0.95, businessRows: 2, pitch: 30, seatWidth: 17.5, livery: AURORA
  },
  regional: {
    name: "Aurora AX-90", distance: 3800, fleet: 500, ownThrust: 70, ownTech: "modern", length: 33, diameter: 3, body: "tube", strut: false, material: "aluminium", span: 27.5, area: 78, sweep: 24, tip: "winglet",
    engine: "k70", engines: 2, place: "tail", cruiseMach: 0.78, fuelFill: 0.85, businessRows: 2, pitch: 31, seatWidth: 17.5,
    livery: { base: "#f4f6f8", accent: "#f2a33a", tail: "#a3262f", belly: "#d9dce0", title: "AURORA CITY" }
  },
  wide: {
    name: "Aurora AX-330", distance: 13600, fleet: 500, ownThrust: 320, ownTech: "modern", length: 63, diameter: 5.9, body: "tube", strut: false, material: "composite", span: 60, area: 375, sweep: 32, tip: "raked",
    engine: "c320", engines: 2, place: "wing", cruiseMach: 0.85, fuelFill: 0.95, businessRows: 7, pitch: 31, seatWidth: 17,
    livery: { base: "#f4f6f8", accent: "#58c08a", tail: "#0e4f4a", belly: "#cfd6d8", title: "AURORA" }
  },
  jumbo: {
    name: "Aurora AX-500", distance: 15000, fleet: 500, ownThrust: 380, ownTech: "modern", length: 74, diameter: 6.8, body: "tube", strut: false, material: "composite", span: 72, area: 560, sweep: 35, tip: "raked",
    engine: "c320", engines: 4, place: "wing", cruiseMach: 0.85, fuelFill: 0.9, businessRows: 10, pitch: 31, seatWidth: 17,
    livery: { base: "#eef1f6", accent: "#d9b25a", tail: "#3a1d5c", belly: "#cdd0da", title: "AURORA GRAND" }
  },
  strut: {
    name: "Aurora FX-180", distance: 5000, fleet: 500, ownThrust: 130, ownTech: "modern", length: 41, diameter: 3.9, body: "tube", strut: true, material: "composite", span: 48, area: 128, sweep: 14, tip: "raked",
    engine: "o130", engines: 2, place: "wing", cruiseMach: 0.77, fuelFill: 0.95, businessRows: 2, pitch: 30, seatWidth: 17.5,
    livery: { base: "#f4f6f8", accent: "#7ed957", tail: "#14532d", belly: "#d3dcd6", title: "AURORA NEXT" }
  },
  blended: {
    name: "Aurora FX-330", distance: 10500, fleet: 500, ownThrust: 320, ownTech: "modern", length: 46, diameter: 5.8, body: "blended", strut: false, material: "composite", span: 64.5, area: 380, sweep: 30, tip: "winglet",
    engine: "c320", engines: 2, place: "top", cruiseMach: 0.8, fuelFill: 0.6, businessRows: 3, pitch: 31, seatWidth: 17.5,
    livery: { base: "#eef2f6", accent: "#35c9d6", tail: "#22314f", belly: "#c7d0d8", title: "AURORA NEXT" }
  },
  tail: {
    name: "Aurora FX-150", distance: 5500, fleet: 500, ownThrust: 105, ownTech: "modern", length: 37, diameter: 4.4, body: "tube", strut: false, material: "composite", span: 36, area: 116, sweep: 20, tip: "winglet",
    engine: "k105", engines: 2, place: "buried", cruiseMach: 0.77, fuelFill: 0.9, businessRows: 2, pitch: 30, seatWidth: 17.5,
    livery: { base: "#f4f6f8", accent: "#f28a5b", tail: "#43235c", belly: "#dbd5e0", title: "AURORA NEXT" }
  }
};
