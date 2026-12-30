import { TODAY } from "../airline/years.js";
import { LIMITS, OWN, TEMPLATES, engineOf, enginesIn } from "./catalog.js";
import { craftOf, futureThere, materialsIn, teethThere, tipThere } from "./craft.js";
import type { Design, Look } from "./types.js";

// Shapes nobody has flown passengers in. Their figures follow what studies
// expect, with no real airliner to hold them against.

export type Future = "blended" | "strut" | "open" | "buried";

/** The future technology a design uses. */
export function futureOf(design: Design): Future[] {
  const used: Future[] = [];
  if (design.body === "blended") used.push("blended");
  if (design.strut) used.push("strut");
  if (engineOf(design).open) used.push("open");
  if (design.place === "buried") used.push("buried");
  return used;
}

const nearest = (year: number, thrust: number): string => enginesIn(year).filter((item) => !item.open).reduce((near, item) => (Math.abs(item.thrust - thrust) < Math.abs(near.thrust - thrust) ? item : near)).id;

function dropLook(design: Design, part: keyof Look): void {
  if (design.look?.[part] === undefined) return;
  const look = { ...design.look };
  delete look[part];
  if (Object.keys(look).length) design.look = look;
  else delete design.look;
}

/** The design as it could be built in a year: a part nobody had then makes place for the
 *  nearest there was. One that could be built stays as it is. */
export function drawnIn(given: Design, year: number): Design {
  const { year: _, ...rest } = given;
  const now = year >= TODAY;
  const design: Design = now ? rest : { ...rest, year };
  if (!futureThere(year)) {
    if (design.body === "blended") {
      const { length, diameter, span, area, sweep, place, businessRows, cruiseMach } = TEMPLATES.wide;
      Object.assign(design, { body: "tube", length, diameter, span, area, sweep, place, businessRows, cruiseMach });
    }
    design.strut = false;
    if (design.place === "buried" || design.place === "top") design.place = "wing";
  }
  const before = engineOf(given).thrust;
  if (design.engine === OWN) design.ownThrust = Math.min(mostThrust(design), design.ownThrust);
  else if (!enginesIn(year).some(({ id }) => id === design.engine)) design.engine = nearest(year, before);
  // Weak engines: four in place of two.
  if (engineOf(design).thrust < before * 0.8) design.engines = 4;
  design.material = materialsIn(year).includes(design.material) ? design.material : materialsIn(year).at(-1)!;
  if (!tipThere(design.tip, year)) {
    design.tip = tipThere("winglet", year) ? "winglet" : "none";
    dropLook(design, "tip");
  }
  if (!teethThere(year)) dropLook(design, "chevrons");
  return design;
}
/** The most an own engine can push in the design's year, kN. */
export const mostThrust = (design: Pick<Design, "year">): number => Math.min(LIMITS.ownThrust[1], Math.floor(craftOf(design).thrust / 5) * 5);

/** Makes the parts fit each other after one of them changed: a blended body has
 *  nowhere else for its engines and no wing to brace, and open blades can't be
 *  sunk into a tail. */
export function settle(design: Design, changed: Partial<Design> = {}): Design {
  const next = { ...design, ...changed };
  if (next.body === "blended") return { ...next, strut: false, place: "top" };
  if (next.place === "top") next.place = "wing";
  const engine = engineOf(next);
  if (next.place === "buried" && engine.open) {
    // Whichever was chosen last stays.
    if (changed.engine) next.place = "wing";
    else next.engine = nearest(next.year ?? TODAY, engine.thrust);
  }
  return next;
}
