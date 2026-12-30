import { cabinOf, type Cabin } from "./cabin.js";
import { MATERIAL_FACTOR, engineOf } from "./catalog.js";
import { craftOf } from "./craft.js";
import { TAPER, layoutOf, type Layout } from "./layout.js";
import type { Design, Finding } from "./types.js";

// What the aircraft would do. Textbook first-draft methods (Raymer's weight
// equations, Torenbeek's tank volume, Breguet's range, Korn's drag rise), set
// against real airliners in test/engine.test.ts. A game's estimate, not
// engineering. Bump MODEL when a formula changes.
export const MODEL = "aviation-5";

const G = 9.81;
const LB = 0.45359237;
const FT = 0.3048;
const FUEL_DENSITY = 803;
/** A passenger with bags, kg. */
export const PASSENGER = 98;

export interface Weights {
  fuselage: number;
  wing: number;
  tail: number;
  gear: number;
  engines: number;
  systems: number;
  cabin: number;
}

export interface Performance {
  model: string;
  layout: Layout;
  cabin: Cabin;
  /** False when no weight closes the loop: the figures that need one are null. */
  closes: boolean;
  weights: Weights | null;
  emptyWeight: number | null;
  payload: number;
  fuel: number;
  tank: number;
  takeoffWeight: number | null;
  range: number | null;
  runway: number | null;
  thrust: number;
  liftToDrag: number | null;
  /** Fuel for one passenger over 100 km, litres. */
  fuelPerSeat: number | null;
  cruiseSpeed: number;
  cruiseAltitude: number | null;
  /** The airport gate it needs: C up to 36 m of span, D 52, E 65, F 80. */
  gate: "A–B" | "C" | "D" | "E" | "F";
  findings: Finding[];
}

function tankOf(design: Design, layout: Layout): number {
  const tau = 0.75;
  const shape = (1 + TAPER * Math.sqrt(tau) + TAPER * TAPER * tau) / (1 + TAPER) ** 2;
  return 0.54 * ((design.area * design.area) / design.span) * layout.thickness * shape * FUEL_DENSITY;
}

function wettedFuselage(design: Design, layout: Layout): number {
  if (layout.bodyArea) return layout.bodyArea * 2.06;
  const slender = Math.max(design.length / design.diameter, 3);
  return Math.PI * design.diameter * design.length * (1 - 2 / slender) ** (2 / 3) * (1 + 1 / slender ** 2);
}

/** Every part's weight for an aircraft that takes off at `takeoff` kg. */
function weigh(design: Design, layout: Layout, cabin: Cabin, takeoff: number): Weights {
  const factor = MATERIAL_FACTOR[design.material] * craftOf(design).weight;
  const engine = engineOf(design);
  const loads = (takeoff / LB) * 3.75;
  const cos = Math.cos((design.sweep * Math.PI) / 180);
  const area = design.area / FT ** 2;
  const onTail = design.place === "tail" || design.place === "buried";
  // A strut carries much of the bending; a blended body's lift sits where its
  // weight does, and part of the wing is the body itself.
  const held = design.strut ? 0.72 : layout.bodyArea ? 0.66 : 1;
  const relief = held * (onTail || design.place === "top" ? 1.06 : design.engines === 4 ? 0.94 : 1);
  const tips = design.tip === "none" ? 1 : 1.02;
  const wing =
    0.0051 * loads ** 0.557 * area ** 0.649 * layout.aspect ** 0.5 * (layout.thickness * 1.08) ** -0.4 *
    (1 + TAPER) ** 0.1 * cos ** -1 * (area * 0.16) ** 0.1 * LB * factor * relief * tips;
  // A wide flat cabin must hold its pressure without a tube's round shape.
  const fuselage = layout.bodyArea ? layout.bodyArea * 44 * (takeoff / 250000) ** 0.25 * factor :
    0.328 * 1.12 * loads ** 0.5 * (design.length / FT) ** 0.25 * (wettedFuselage(design, layout) / FT ** 2) ** 0.302 *
    1.04 * (design.length / design.diameter) ** 0.1 * LB * factor * (onTail ? 1.07 : 1) * (design.strut ? 1.03 : 1);
  return {
    fuselage,
    wing,
    tail: (layout.finArea * 27 + layout.stabArea * 27) * factor * (layout.tTail ? 1.12 : 1),
    gear: takeoff * 0.041,
    engines: design.engines * engine.weight * 1.42,
    systems: 1700 + takeoff * 0.062 + wettedFuselage(design, layout) * 5,
    cabin: cabin.economy * 38 + cabin.business * 95 + cabin.lavatories * 160 + wettedFuselage(design, layout) * 7
  };
}

const total = (weights: Weights): number => Object.values(weights).reduce((sum, part) => sum + part, 0);

/** Air pressure and temperature at a height, standard atmosphere. */
function pressureAt(height: number): number {
  return height < 11000 ? 101325 * (1 - 2.25577e-5 * height) ** 5.2559 : 22632 * Math.exp(-(height - 11000) / 6341.6);
}

function heightAt(pressure: number): number {
  return pressure > 22632 ? (1 - (pressure / 101325) ** (1 / 5.2559)) / 2.25577e-5 : 11000 - 6341.6 * Math.log(pressure / 22632);
}

function cruise(design: Design, layout: Layout, weight: number): { ratio: number; height: number; divergence: number } {
  const engine = engineOf(design);
  const craft = craftOf(design);
  const cos = Math.cos((design.sweep * Math.PI) / 180);
  const mach = design.cruiseMach;
  const tips = design.tip === "none" ? 1 : design.tip === "raked" ? 1.07 : 1.05;
  const nacelles = design.engines * Math.PI * engine.fan * (engine.open ? 0.5 : design.place === "buried" ? 0.8 : 1.2) * layout.nacelleLength;
  const area = layout.liftArea;
  const outside = layout.bodyArea ? 1 - (design.diameter * 3) / Math.max(design.span, design.diameter * 3.2) : 0.88;
  const wetted = wettedFuselage(design, layout) * 1.05 + design.area * 2.04 * outside + (design.strut ? design.area * 0.3 : 0) + (layout.finArea + layout.stabArea) * 2.05 + nacelles;
  // One smooth shape has no corners for the air to tumble in, and its long body
  // has less skin drag than a short wing.
  const smooth = layout.bodyArea ? 0.88 : 1;
  const friction = (craft.drag * smooth * 0.00295 * (30 / Math.max(design.length, 15)) ** 0.1 * wetted) / area;
  const induced = 1 / (Math.PI * ((design.span * design.span) / area) * tips * 0.8);
  const best = Math.sqrt(friction / induced);
  // As high as the wing likes, but no higher than airliners are certified for.
  const target = Math.min(best * 0.92, 0.58);
  const wanted = (weight * G) / (area * target * 0.7 * mach * mach);
  const pressure = Math.max(wanted, pressureAt(12500));
  const lift = (weight * G) / (area * 0.7 * mach * mach * pressure);
  const divergence = 0.955 / cos - layout.thickness / cos ** 2 - lift / (10 * cos ** 3) -
    // A body deep enough to stand up in meets the speed of sound sooner.
    (layout.bodyArea ? 0.04 : 0) - craft.mach;
  const onset = divergence - 0.07;
  const wave = mach > onset ? 20 * (mach - onset) ** 4 + (mach > divergence ? 0.35 * (mach - divergence) ** 1.5 : 0) : 0;
  return { ratio: lift / (friction + induced * lift * lift + wave), height: heightAt(pressure), divergence };
}

const AIR = 1.225;

/** Runway to take off, metres. Long enough to speed up, change one's mind at the
 *  last moment and stop again: past a point more thrust hardly helps, because
 *  the stopping stays. Fitted to the airliners in test/engine.test.ts. */
function takeoffRun(loading: number, push: number, sweep: number): number {
  const lift = 2.6 * Math.cos((sweep * Math.PI) / 180);
  const square = (1.44 * 2 * loading * G) / (AIR * lift);
  // Very weak engines would never get there: long, but a number.
  const gain = G * Math.max(0.88 * push - 0.03, 0.01);
  return (0.9 * square) / (2 * gain) + 1.9 * Math.sqrt(square) + (0.9 * square) / (2 * 3.2);
}

/** Runway to land, metres, with the two thirds in hand that airlines keep. */
function landingRun(loading: number, sweep: number): number {
  const lift = 2.9 * Math.cos((sweep * Math.PI) / 180);
  const square = (1.51 * 2 * loading * G) / (AIR * lift);
  return 1.67 * (square / (2 * 4.2) + 320);
}

export function evaluate(design: Design): Performance {
  const layout = layoutOf(design);
  const cabin = cabinOf(design);
  const engine = engineOf(design);
  const payload = cabin.seats * PASSENGER;
  const tank = tankOf(design, layout);
  const fuel = tank * design.fuelFill;
  const thrust = engine.thrust * design.engines;
  const findings: Finding[] = [];
  const find = (code: Finding["code"], severity: Finding["severity"], values: Finding["values"] = {}): void => {
    findings.push({ code, severity, values });
  };

  // A heavier aircraft needs a stronger structure, which makes it heavier. Go
  // round until it settles; if it runs away, there is no such aircraft.
  let takeoff = (payload + fuel) * 2 + 5000;
  let closes = false;
  for (let round = 0; round < 200; round += 1) {
    const next = total(weigh(design, layout, cabin, takeoff)) + payload + fuel;
    if (!Number.isFinite(next) || next > 2_000_000) break;
    if (Math.abs(next - takeoff) < 1) {
      takeoff = next;
      closes = true;
      break;
    }
    takeoff = next;
  }

  const gate = layout.gateSpan < 24 ? "A–B" : layout.gateSpan <= 36 ? "C" : layout.gateSpan <= 52 ? "D" : layout.gateSpan <= 65 ? "E" : "F";
  const sound = 295.1;
  const cruiseSpeed = design.cruiseMach * sound * 3.6;
  const shared = { model: MODEL, layout, cabin, payload, fuel, tank, thrust, cruiseSpeed, gate, findings } as const;
  if (cabin.seats === 0) find("noSeats", "warning");
  if (!closes) {
    find("cannotFly", "error");
    return {
      ...shared, closes, weights: null, emptyWeight: null, takeoffWeight: null, range: null, runway: null,
      liftToDrag: null, fuelPerSeat: null, cruiseAltitude: null
    };
  }

  const weights = weigh(design, layout, cabin, takeoff);
  const empty = total(weights);
  const flight = cruise(design, layout, takeoff - fuel * 0.45);
  // Kept back: 4% of the landing weight, about half an hour and a diversion.
  const reserve = Math.min(fuel, (empty + payload) * 0.045);
  const trip = Math.max(0, fuel - reserve - takeoff * 0.008);
  const speed = design.cruiseMach * sound;
  // A jet burns more for the same push the faster it goes.
  const burn = engine.sfc * (design.cruiseMach / 0.8) ** 0.7 *
    // Open blades lose their bite as their tips near the speed of sound.
    (engine.open ? 1 + 6 * Math.max(0, design.cruiseMach - 0.79) : 1) *
    // Buried engines re-use the air the body has already slowed.
    (design.place === "buried" ? 0.94 : 1);
  const range = trip > 0 ? (speed * 3.6 * flight.ratio * Math.log(takeoff / (takeoff - trip))) / burn : 0;

  // With no tail to balance them, a blended body can't use big flaps.
  const usable = layout.liftArea * (layout.bodyArea ? 0.74 : 1);
  const loading = takeoff / usable;
  const push = (thrust * 1000) / (takeoff * G);
  // What is on board when it lands at the end of a short flight.
  const landing = Math.min(takeoff, empty + payload + fuel * 0.25);
  const runway = Math.max(takeoffRun(loading, push, design.sweep), landingRun(landing / usable, design.sweep));

  const needed = design.engines === 4 ? 0.21 : 0.255;
  if (push < needed * 0.75) find("lowThrust", "error", { needed: needed * takeoff * G / 1000, thrust });
  else if (push < needed) find("lowThrust", "warning", { needed: needed * takeoff * G / 1000, thrust });
  if (runway > 3500) find("longRunway", "error", { runway });
  else if (runway > 2800) find("longRunway", "warning", { runway });
  if (design.cruiseMach > flight.divergence) find("tooFast", "warning", { mach: design.cruiseMach, limit: Math.max(0, flight.divergence) });
  if (range < 500) find("noRange", "warning", { range });
  else if (range < design.distance * 0.995) find("tooShort", "warning", { range, distance: design.distance });
  if (loading > 850) find("highWingLoad", "warning", { loading });
  const slender = design.length / design.diameter;
  const tube = design.body === "tube";
  if (tube && slender > 13.5) find("slender", "warning", { ratio: slender });
  if (tube && slender < 7) find("stubby", "advice", { ratio: slender });
  if (layout.aspect > (design.strut ? 21 : 13.5)) find("narrowWing", "warning", { aspect: layout.aspect });
  if (design.place === "tail" && engine.fan > (engine.open ? 3.6 : 1.95)) find("tailEngines", "warning", { fan: engine.fan });
  if (design.place === "wing" && !design.strut && -layout.ground > layout.radius * 2.35) find("fanTooBig", "advice", { height: -layout.ground - layout.radius });
  const steps = [36, 52, 65, 80];
  const over = steps.find((step) => layout.gateSpan > step && layout.gateSpan <= step + 2.5);
  if (over !== undefined) find("bigGate", "advice", { span: layout.gateSpan, limit: over });
  if (engine.open && design.cruiseMach > 0.8) find("openTooFast", "warning", { mach: design.cruiseMach });
  if (design.place === "buried" && engine.fan > design.diameter * 0.5) find("buriedTooBig", "warning", { fan: engine.fan, limit: design.diameter * 0.5 });
  if (cabin.seats > 0 && takeoff / cabin.seats > 1100) find("heavyLift", "advice", { each: takeoff / cabin.seats });
  const order = { error: 0, warning: 1, advice: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    ...shared, closes, weights, emptyWeight: empty, takeoffWeight: takeoff, range, runway,
    liftToDrag: flight.ratio,
    fuelPerSeat: range > 0 && cabin.seats > 0 ? ((trip / 0.803) / cabin.seats / range) * 100 : null,
    cruiseAltitude: flight.height
  };
}
