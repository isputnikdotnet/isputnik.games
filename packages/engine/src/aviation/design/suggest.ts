import { cabinOf } from "./cabin.js";
import { TODAY } from "../airline/years.js";
import { LIMITS, OWN, TEMPLATES, enginesIn } from "./catalog.js";
import { materialsIn, tipThere } from "./craft.js";
import { futureOf, mostThrust } from "./future.js";
import { fuelled } from "./fuel.js";
import type { Performance } from "./performance.js";
import type { Design, Tech } from "./types.js";

// From what an aircraft is for to aircraft that would do it. Nothing here knows
// a formula: it tries shapes on the flight engine and keeps the best, so a
// suggestion is always one the designer screen agrees with. Same wishes, same
// answer.

export type Comfort = "dense" | "standard" | "roomy";
export type Style = "thrifty" | "fast" | "simple";
export type Kind = "any" | "single" | "twin" | "strut" | "tail" | "blended";
/** Where the engines come from: a maker's name, or how bold an own one is. */
export type Source = { maker: string } | { own: Tech };
export const STYLES: readonly Style[] = ["thrifty", "fast", "simple"];

export type Airport = "small" | "most" | "large";

/** What an airport can take: runway in metres, span at the gate in metres, and
 *  the weight its runway bears in kilograms. Without the last two a giant with a
 *  huge wing would be at home on an island strip. */
export const AIRPORTS: Record<Airport, { runway: number; span: number; weight: number }> = {
  small: { runway: 1500, span: 36, weight: 80_000 },
  most: { runway: 2200, span: 52, weight: 200_000 },
  large: { runway: 3000, span: 80, weight: 650_000 }
};

export interface Wishes {
  kind: Kind;
  passengers: number;
  /** Kilometres, with every seat taken. */
  distance: number;
  /** The smallest airports it must be able to use. */
  airport: Airport;
  comfort: Comfort;
  /** The year it is drawn in; today when it says nothing. */
  year?: number;
}

export const WISH_LIMITS = { passengers: [30, 550], distance: [500, 16000] } as const;

export interface Suggestion {
  style: Style;
  design: Design;
  result: Performance;
  /** What it could not reach: empty when every wish is met. */
  missed: ("passengers" | "distance" | "runway" | "gate" | "weight" | "sound")[];
}

const CABINS: Record<Comfort, { pitch: number; seatWidth: number; business: number }> = {
  dense: { pitch: 29, seatWidth: 17, business: 0 },
  standard: { pitch: 31, seatWidth: 17.5, business: 0.06 },
  roomy: { pitch: 33, seatWidth: 18.5, business: 0.14 }
};

const snap = (value: number, step: number, [low, high]: readonly [number, number]): number =>
  Number(Math.min(high, Math.max(low, Math.round(value / step) * step)).toFixed(3));

/** Fuselages that hold the passengers, from narrow and long to wide and short. */
function fuselages(wishes: Wishes, base: Design): Design[] {
  const found: Design[] = [];
  let before = 0;
  for (let diameter = LIMITS.diameter[0]; diameter <= LIMITS.diameter[1] + 1e-9; diameter += base.body === "blended" ? 0.4 : 0.1) {
    const shape: Design = { ...base, diameter: snap(diameter, 0.05, LIMITS.diameter), length: LIMITS.length[1], businessRows: 1 };
    const full = cabinOf(shape);
    const abreast = Math.max(0, ...full.rows.map((row) => row.blocks.reduce((sum, count) => sum + count, 0)));
    // The first diameter that seats one more across: any wider only drags.
    if ((wishes.kind === "single" && full.aisles !== 1) || (wishes.kind === "twin" && full.aisles === 1)) continue;
    if (base.body === "tube" && abreast <= before) continue;
    before = abreast;
    const share = CABINS[wishes.comfort].business * wishes.passengers;
    shape.businessRows = snap(share / Math.max(1, full.business), 1, LIMITS.businessRows);
    // The cabin grows with length: close in on the shortest that holds everyone.
    let low = LIMITS.length[0] * 2;
    let high = LIMITS.length[1] * 2;
    const seats = (halves: number): number => cabinOf({ ...shape, length: halves / 2 }).seats;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (seats(middle) >= wishes.passengers) high = middle;
      else low = middle + 1;
    }
    found.push({ ...shape, length: low / 2 });
  }
  // Sound proportions first, then the least skin to push through the air.
  const cost = (design: Design): number => {
    const slender = design.length / design.diameter;
    const short = Math.max(0, wishes.passengers - cabinOf(design).seats);
    // A blended body wants to be about two and a half times as long as wide.
    if (design.body === "blended") return design.length * design.diameter + Math.abs(slender - 7.6) * 12 + short * 20;
    return design.length * design.diameter + Math.max(0, slender - 13) * 60 + Math.max(0, 8 - slender) * 60 + short * 20;
  };
  return found.sort((a, b) => cost(a) - cost(b)).slice(0, 3);
}

const GATES = ["A–B", "C", "D", "E", "F"];

/** Lower is better. A missed wish outweighs anything gained by missing it. */
function scoreOf(style: Style, wishes: Wishes, { design, result }: { design: Design; result: Performance }): number {
  if (!result.closes) return 1000;
  let score = style === "simple"
    ? 0.6 * (result.emptyWeight! / Math.max(1, result.cabin.seats) / 230) + 0.4 * ((result.fuelPerSeat ?? 20) / 2)
    : (result.fuelPerSeat ?? 20) / 2;
  score += GATES.indexOf(result.gate) * 0.03;
  score += Math.max(0, 1 - result.range! / wishes.distance) * 40;
  const airport = AIRPORTS[wishes.airport];
  score += Math.max(0, result.runway! / airport.runway - 1) * 40;
  score += Math.max(0, result.layout.gateSpan / airport.span - 1) * 40;
  score += Math.max(0, result.takeoffWeight! / airport.weight - 1) * 40;
  score += Math.max(0, 1 - result.cabin.seats / wishes.passengers) * 40;
  for (const { code, severity } of result.findings) if (code !== "tooShort") score += severity === "error" ? 8 : severity === "warning" ? 3   : 0.08;
  if (design.engines === 4) score += 0.03;
  return score;
}

/** How fast each may cruise, and where its search sets out from. Thrift can lie
 *  with a slow straight wing or a fast swept one, so it tries from both. */
const SPEEDS: Record<Style, { from: number; to: number; starts: { mach: number; sweep: number }[] }> = {
  thrifty: { from: 0.72, to: 0.9, starts: [{ mach: 0.77, sweep: 22 }, { mach: 0.86, sweep: 34 }] },
  fast: { from: 0.86, to: 0.9, starts: [{ mach: 0.86, sweep: 34 }] },
  simple: { from: 0.72, to: 0.82, starts: [{ mach: 0.77, sweep: 20 }] }
};

const LOOKS: Record<Style, Design["livery"]> = {
  thrifty: TEMPLATES.wide.livery,
  fast: TEMPLATES.narrow.livery,
  simple: TEMPLATES.regional.livery
};

/** What each kind of aircraft is, whatever its size. */
const KINDS: Record<Kind, Partial<Design>> = {
  any: {}, single: {}, twin: {},
  strut: { strut: true, tip: "raked" },
  tail: { place: "buried" },
  blended: { body: "blended", place: "top" }
};

/** Open fans are for the shapes that leave room for them. */
export const takesOpenFans = (kind: Kind): boolean => kind === "strut" || kind === "blended";

/** The best aircraft for the wishes: with any engine on sale, with one maker's,
 *  or with an engine of its own. */
export function suggest(wishes: Wishes, style: Style): Suggestion;
/** Null when the maker sells nothing this kind of aircraft can use. */
export function suggest(wishes: Wishes, style: Style, source: Source): Suggestion | null;
export function suggest(wishes: Wishes, style: Style, source?: Source): Suggestion | null {
  const speeds = SPEEDS[style];
  const tech = source && "own" in source ? source.own : null;
  const cabin = CABINS[wishes.comfort];
  const { year = TODAY } = wishes;
  const base: Design = {
    ...TEMPLATES.narrow, ...(year < TODAY ? { year } : {}), name: "", livery: { ...LOOKS[style] }, pitch: cabin.pitch, seatWidth: cabin.seatWidth,
    material: style === "simple" ? "aluminium" : materialsIn(year).at(-1)!, tip: style === "simple" || !tipThere("winglet", year) ? "none" : "winglet",
    distance: wishes.distance, ...KINDS[wishes.kind]
  };
  const pushes = [LIMITS.ownThrust[0], mostThrust(base)] as const;
  const steps = [
    { key: "area", sizes: [0.16, 0.05, 0.015], limits: LIMITS.area, step: 1 },
    { key: "span", sizes: [0.1, 0.035, 0.012], limits: LIMITS.span, step: 0.5 },
    { key: "sweep", sizes: [6, 3, 1], limits: LIMITS.sweep, step: 1 },
    { key: "cruiseMach", sizes: [0.02, 0.01, 0.01], limits: [speeds.from, speeds.to] as const, step: 0.01 },
    ...(tech ? [{ key: "ownThrust", sizes: [0.12, 0.05, 0.02], limits: pushes, step: 5 }] as const : [])
  ] as const;

  let best: { design: Design; result: Performance } | null = null;
  let bestScore = Infinity;
  const fits = enginesIn(year).filter((engine) => (!engine.open || takesOpenFans(wishes.kind)) && (!source || ("maker" in source && engine.maker === source.maker)));
  if (!fits.length && !tech) return null;
  for (const body of fuselages(wishes, base)) {
    const aspect = body.strut ? 17 : 10.5;
    // A first guess at the weight picks the engines worth trying.
    const seats = Math.max(1, cabinOf(body).seats);
    const guess = seats * (330 + wishes.distance * 0.027);
    const area = guess / (520 + Math.min(120, wishes.distance / 80));
    const wanted = guess * 9.81 / 1000;
    const powers = fits.flatMap((engine) => ([2, 4] as const).map((engines) => ({ engine: engine.id, thrust: engine.thrust, engines, push: (engine.thrust * engines) / wanted })))
      .filter(({ engines, push }) => push > (engines === 4 ? 0.17 : 0.2) && push < 0.55);
    const sized = [...fits].sort((a, b) => a.thrust - b.thrust);
    // Nothing near the right size: the nearest at either end.
    const ends = tech ? [] : [{ engine: sized.at(-1)!.id, thrust: sized.at(-1)!.thrust, engines: 4 as const }, { engine: sized[0]!.id, thrust: sized[0]!.thrust, engines: 2 as const }];
    // An own engine is made to measure, so its size is one more thing to search.
    const made = ([2, 4] as const).map((engines) => ({ engine: OWN, thrust: snap((wanted * (engines === 2 ? 0.31 : 0.26)) / engines, 5, pushes), engines }));
    for (const { engine, thrust, engines } of tech ? made : powers.length ? powers : ends) for (const { mach, sweep } of speeds.starts) {
      const start: Design = {
        ...body, engine, engines, ...(tech ? { ownThrust: thrust, ownTech: tech } : { ownThrust: snap(thrust, 5, LIMITS.ownThrust) }),
        // Small aircraft sit too low for engines under the wing.
        place: KINDS[wishes.kind].place ?? (!body.strut && body.diameter <= 3.05 && thrust <= 80 && engines === 2 ? "tail" : "wing"),
        area: snap(area, 1, LIMITS.area), span: snap(Math.sqrt(area * aspect), 0.5, LIMITS.span),
        sweep, cruiseMach: mach
      };
      let here = fuelled(start);
      let score = scoreOf(style, wishes, here);
      // Walk downhill, first in strides, then in small steps.
      for (let size = 0; size < 3; size += 1) {
        for (let round = 0; round < 6; round += 1) {
          let moved = false;
          for (const { key, sizes, limits, step } of steps) {
            for (const way of [1, -1]) {
              const now = here.design[key];
              const by = key === "area" || key === "span" || key === "ownThrust" ? Math.max(step, now * sizes[size]!) : sizes[size]!;
              const value = snap(now + way * by, step, limits);
              if (value === now) continue;
              const tried = fuelled({ ...here.design, [key]: value });
              const next = scoreOf(style, wishes, tried);
              if (next < score - 1e-6) {
                here = tried;
                score = next;
                moved = true;
                break;
              }
            }
          }
          if (!moved) break;
        }
        // Nowhere near the best so far: don't polish it.
        if (score > bestScore * 1.25 + 0.1) break;
      }
      if (score < bestScore) {
        best = here;
        bestScore = score;
      }
    }
  }
  const { design, result } = best!;
  const missed: Suggestion["missed"] = [];
  if (result.cabin.seats < wishes.passengers) missed.push("passengers");
  if ((result.range ?? 0) < wishes.distance * 0.995) missed.push("distance");
  const airport = AIRPORTS[wishes.airport];
  if ((result.runway ?? Infinity) > airport.runway * 1.005) missed.push("runway");
  if (result.layout.gateSpan > airport.span) missed.push("gate");
  if ((result.takeoffWeight ?? Infinity) > airport.weight * 1.005) missed.push("weight");
  if (result.findings.some((finding) => finding.severity !== "advice" && finding.code !== "tooShort")) missed.push("sound");
  return { style, design: { ...design, name: `Aurora ${year < TODAY ? String(year).slice(2) : futureOf(design).length ? "FX" : "AX"}-${result.cabin.seats}` }, result, missed };
}
