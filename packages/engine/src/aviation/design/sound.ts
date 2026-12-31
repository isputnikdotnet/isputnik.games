import { TODAY } from "../airline/years.js";
import { LIMITS, OWN, TECHS, TEMPLATES, isEngine } from "./catalog.js";
import { drawnIn, settle } from "./future.js";
import { evaluate } from "./performance.js";
import { equipped } from "./pieces.js";
import type { Design, Look, Nose, TipShape } from "./types.js";

const NOSES: readonly Nose[] = ["round", "wedge", "smooth", "long", "tall"];
const TIPS: readonly TipShape[] = ["plain", "fin", "split", "raked", "curl", "fence"];

/** A stored design made safe to use: anything missing or out of bounds falls
 *  back to the starting aircraft's. */
export function soundDesign(value: unknown): Design | null {
  if (typeof value !== "object" || value === null) return null;
  const given = value as Partial<Design>;
  const base = TEMPLATES.narrow;
  const design: Design = { ...base, livery: { ...base.livery } };
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const number = given[key];
    if (typeof number === "number" && Number.isFinite(number)) design[key] = Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], number));
  }
  if (typeof given.name === "string" && given.name.trim()) design.name = given.name.slice(0, 40);
  if (given.material === "aluminium" || given.material === "lithium" || given.material === "composite") design.material = given.material;
  if (given.tip === "none" || given.tip === "winglet" || given.tip === "raked") design.tip = given.tip;
  if (given.engines === 2 || given.engines === 4) design.engines = given.engines;
  if (given.body === "tube" || given.body === "blended") design.body = given.body;
  if (typeof given.strut === "boolean") design.strut = given.strut;
  if (given.place === "wing" || given.place === "tail" || given.place === "buried" || given.place === "top") design.place = given.place;
  if (typeof given.ownTech === "string" && Object.hasOwn(TECHS, given.ownTech)) design.ownTech = given.ownTech;
  if (given.engine === OWN || isEngine(given.engine)) design.engine = given.engine!;
  for (const key of ["base", "accent", "tail", "belly"] as const) {
    const colour = given.livery?.[key];
    if (typeof colour === "string" && /^#[0-9a-f]{6}$/i.test(colour)) design.livery[key] = colour;
  }
  if (typeof given.livery?.title === "string") design.livery.title = given.livery.title.slice(0, 24);
  // Only what the designer offers; a design without a look keeps none.
  const { nose, tip, chevrons } = given.look ?? {};
  const look: Look = {
    ...(nose && NOSES.includes(nose) ? { nose } : {}), ...(tip && TIPS.includes(tip) ? { tip } : {}), ...(chevrons === true ? { chevrons } : {})
  };
  if (Object.keys(look).length) design.look = look;
  // Nothing newer than the year it says.
  const year = Number.isInteger(given.year) ? Math.min(TODAY, Math.max(1960, given.year!)) : TODAY;
  const whole = settle(drawnIn(design, year));
  // Kept before a design said how far it must fly: as far as it did.
  if (typeof given.distance !== "number") whole.distance = Math.min(LIMITS.distance[1], Math.max(LIMITS.distance[0], Math.floor((evaluate(whole).range ?? 0) / 100) * 100));
  return equipped(whole, given.parts, given.extras, given.power);
}
