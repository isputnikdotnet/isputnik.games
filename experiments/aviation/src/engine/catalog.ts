import type { Design, EngineSpec, Material } from "./types.ts";

// Made-up engines, spread over the sizes real ones come in.
export const ENGINES: readonly EngineSpec[] = [
  { id: "k70", name: "Kestrel K70", thrust: 70, fan: 1.4, weight: 1450, sfc: 0.55 },
  { id: "k105", name: "Kestrel K105", thrust: 105, fan: 1.88, weight: 2250, sfc: 0.52 },
  { id: "m130", name: "Merlin M130", thrust: 130, fan: 2.0, weight: 2950, sfc: 0.51 },
  { id: "m150", name: "Merlin M150", thrust: 150, fan: 2.08, weight: 3150, sfc: 0.51 },
  { id: "c220", name: "Condor C220", thrust: 220, fan: 2.45, weight: 4600, sfc: 0.51 },
  { id: "c320", name: "Condor C320", thrust: 320, fan: 2.85, weight: 6000, sfc: 0.505 },
  { id: "a380", name: "Albatross A380", thrust: 380, fan: 3.0, weight: 7200, sfc: 0.49 },
  { id: "a470", name: "Albatross A470", thrust: 470, fan: 3.4, weight: 8900, sfc: 0.485 }
];

export function engineOf(id: string): EngineSpec {
  return ENGINES.find((engine) => engine.id === id) ?? ENGINES[2]!;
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
  fuelFill: [0.1, 1],
  businessRows: [0, 14],
  pitch: [28, 36],
  seatWidth: [16.5, 19]
} as const satisfies Partial<Record<keyof Design, readonly [number, number]>>;

const AURORA = { base: "#f4f6f8", accent: "#1fb5c4", tail: "#1b2a6b", belly: "#d5dae0", title: "AURORA" };

export const TEMPLATES: Record<"regional" | "narrow" | "wide" | "jumbo", Design> = {
  narrow: {
    name: "Aurora AX-220", length: 42, diameter: 4, material: "composite", span: 36, area: 126, sweep: 25, tip: "winglet",
    engine: "m130", engines: 2, place: "wing", cruiseMach: 0.78, fuelFill: 0.95, businessRows: 2, pitch: 30, seatWidth: 17.5, livery: AURORA
  },
  regional: {
    name: "Aurora AX-90", length: 33, diameter: 3, material: "aluminium", span: 27.5, area: 78, sweep: 24, tip: "winglet",
    engine: "k70", engines: 2, place: "tail", cruiseMach: 0.78, fuelFill: 0.85, businessRows: 2, pitch: 31, seatWidth: 17.5,
    livery: { base: "#f4f6f8", accent: "#f2a33a", tail: "#a3262f", belly: "#d9dce0", title: "AURORA CITY" }
  },
  wide: {
    name: "Aurora AX-330", length: 63, diameter: 5.9, material: "composite", span: 60, area: 375, sweep: 32, tip: "raked",
    engine: "c320", engines: 2, place: "wing", cruiseMach: 0.85, fuelFill: 0.95, businessRows: 7, pitch: 31, seatWidth: 17,
    livery: { base: "#f4f6f8", accent: "#58c08a", tail: "#0e4f4a", belly: "#cfd6d8", title: "AURORA" }
  },
  jumbo: {
    name: "Aurora AX-500", length: 74, diameter: 6.8, material: "composite", span: 72, area: 560, sweep: 35, tip: "raked",
    engine: "c320", engines: 4, place: "wing", cruiseMach: 0.85, fuelFill: 0.9, businessRows: 10, pitch: 31, seatWidth: 17,
    livery: { base: "#eef1f6", accent: "#d9b25a", tail: "#3a1d5c", belly: "#cdd0da", title: "AURORA GRAND" }
  }
};
