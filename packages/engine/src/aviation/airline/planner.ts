import { suggest, type Comfort, type Kind } from "../design/suggest.js";
import { soundDesign } from "../design/sound.js";
import type { Design, Look } from "../design/types.js";
import { study } from "./makers.js";
import { TODAY } from "./years.js";

// Draws an aircraft from a few plain wishes, for a player who doesn't want to measure
// wings: how many people, how far, what shape and how much room for each.

export const SIZES = ["small", "medium", "large"] as const;
export type Size = (typeof SIZES)[number];
export const SHAPES = ["classic", "modern", "strut", "blended"] as const;
export type Shape = (typeof SHAPES)[number];
export const isBold = (shape: Shape): boolean => shape === "strut" || shape === "blended";
export const PLANS: Record<Size, { seats: readonly number[]; distances: readonly number[]; shapes: readonly Shape[] }> = {
  small: { seats: [80, 100], distances: [1500, 2500, 3500], shapes: ["classic", "modern", "strut"] },
  medium: { seats: [130, 160, 190], distances: [3000, 4500, 6000], shapes: ["classic", "modern", "strut"] },
  large: { seats: [260, 320, 380], distances: [7000, 9500, 12000], shapes: ["classic", "modern", "blended"] }
};
export interface Plane { size: Size; seats: number; distance: number; shape: Shape; comfort: Comfort }

const KIND: Record<Shape, Kind> = { classic: "single", modern: "single", strut: "strut", blended: "blended" };
const MODERN: Look = { nose: "smooth", tip: "curl", chevrons: true };
const drawn = new Map<string, Design | null>();
/** The aircraft for these wishes, or null when nobody could build it that year. */
export function drawPlane({ size, seats, distance, shape, comfort }: Plane, year = TODAY): Design | null {
  const key = [size, seats, distance, shape, comfort, year].join(" ");
  const had = drawn.get(key);
  if (had !== undefined) return had;
  const kind = size === "large" && !isBold(shape) ? "twin" : KIND[shape];
  const { design } = suggest({ kind, passengers: seats, distance, comfort, year, airport: size === "large" ? "large" : "most" }, "thrifty");
  const made = soundDesign({ ...design, name: "New", ...(shape === "modern" ? { look: MODERN } : {}) });
  // A shape of tomorrow that was not thought of that year comes back as a plain one.
  const bold = made && (made.strut || made.body === "blended");
  const found = made && bold === isBold(shape) && typeof study(made, "", year) !== "string" ? made : null;
  if (drawn.size > 400) drawn.clear();
  drawn.set(key, found);
  return found;
}
/** The nearest distance to the one that is asked for which can be flown that year. */
export function reachable(plane: Plane, year = TODAY): Plane | null {
  const near = [...PLANS[plane.size].distances].sort((one, two) => Math.abs(one - plane.distance) - Math.abs(two - plane.distance));
  const distance = near.find((each) => drawPlane({ ...plane, distance: each }, year));
  return distance === undefined ? null : { ...plane, distance };
}
