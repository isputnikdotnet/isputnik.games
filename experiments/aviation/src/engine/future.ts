import { ENGINES, engineOf } from "./catalog.ts";
import type { Design } from "./types.ts";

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
    else next.engine = ENGINES.filter((item) => !item.open).reduce((near, item) => (Math.abs(item.thrust - engine.thrust) < Math.abs(near.thrust - engine.thrust) ? item : near)).id;
  }
  return next;
}
