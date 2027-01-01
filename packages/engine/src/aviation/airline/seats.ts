import type { Cabin, CabinClass } from "./cabins.js";

// The seats that can be had, by class, and how they look. What a seat is like changes
// flights and money; its colours are for the eye only and the same in the whole airline.

export const SEAT_IDS = ["slim", "usual", "soft", "premium", "recliner", "bed", "suite", "first"] as const;
export type SeatId = (typeof SEAT_IDS)[number];
/** Millions for one, and how heavy it is, kilograms. */
export const SEAT_KINDS: Record<SeatId, { of: CabinClass; cost: number; kg: number }> = {
  slim: { of: "economy", cost: 0.007, kg: 10.5 }, usual: { of: "economy", cost: 0.006, kg: 12.5 }, soft: { of: "economy", cost: 0.011, kg: 14.5 },
  premium: { of: "plus", cost: 0.013, kg: 19 },
  recliner: { of: "business", cost: 0.05, kg: 31 }, bed: { of: "business", cost: 0.12, kg: 46 }, suite: { of: "business", cost: 0.19, kg: 58 },
  first: { of: "first", cost: 0.32, kg: 76 }
};
/** The seat a class has in a cabin. */
export const seatIn = ({ seat, beds, doors }: Pick<Cabin, "seat" | "beds" | "doors">, kind: CabinClass): SeatId =>
  kind === "first" ? "first" : kind === "plus" ? "premium" : kind === "business" ? (beds ? (doors ? "suite" : "bed") : "recliner") : seat ?? "usual";
/** What a cabin must say to have that seat in its class. */
export const SEAT_PATCH: Record<SeatId, Partial<Cabin>> = {
  slim: { seat: "slim" }, usual: { seat: undefined }, soft: { seat: "soft" }, premium: {}, first: {},
  recliner: { beds: false, doors: undefined }, bed: { beds: true, doors: undefined }, suite: { beds: true, doors: true }
};

type Counts = { economy: number; business: number; first?: number; plus?: number };
/** Of the fuel, for each kilogram more on every seat than the usual seat weighs. */
const PER_KG = 0.003;
/** How much heavier the seats are than as many usual ones, kilograms. */
export const heavier = (cabin: Pick<Cabin, "seat" | "beds" | "doors">, { economy, business, first = 0, plus = 0 }: Counts): number =>
  ([["economy", economy], ["business", business], ["first", first], ["plus", plus]] as const).reduce((all, [kind, count]) => all + count * (SEAT_KINDS[seatIn(cabin, kind)].kg - SEAT_KINDS.usual.kg), 0);
export const weightBurn = (kg: number, seats: number): number => (PER_KG * kg) / seats;

export const SHELLS = ["light", "white", "sand", "dark"] as const;
export interface SeatLook {
  /** The airline's own colours, whatever else is chosen. */
  own: boolean;
  fabric: string; accent: string;
  shell: (typeof SHELLS)[number];
  /** The airline's sign on the headrest. */
  logo: boolean;
}
export type SeatLooks = Partial<Record<CabinClass, SeatLook>>;
export const PLAIN_LOOK: SeatLook = { own: true, fabric: "#1f3157", accent: "#1fb5c4", shell: "light", logo: true };
const COLOUR = /^#[0-9a-f]{6}$/;
const KINDS: readonly CabinClass[] = ["first", "business", "plus", "economy"];
export function soundLook(value: unknown): SeatLook | null {
  const look = value as Partial<SeatLook> | null | undefined;
  if (!look || typeof look !== "object" || typeof look.own !== "boolean" || typeof look.logo !== "boolean") return null;
  const { own, fabric, accent, shell, logo } = look;
  return typeof fabric === "string" && COLOUR.test(fabric) && typeof accent === "string" && COLOUR.test(accent) && (SHELLS as readonly unknown[]).includes(shell) ? { own, fabric, accent, shell: shell!, logo } : null;
}
export function soundLooks(value: unknown): SeatLooks {
  const looks: SeatLooks = {};
  if (value && typeof value === "object") for (const kind of KINDS) { const look = soundLook((value as SeatLooks)[kind]); if (look) looks[kind] = look; }
  return looks;
}
export const lookOf = (looks: SeatLooks, kind: CabinClass): SeatLook => looks[kind] ?? PLAIN_LOOK;
export const sameLook = (one: SeatLook, two: SeatLook): boolean => one.own === two.own && one.logo === two.logo && one.shell === two.shell && (one.own || (one.fabric === two.fabric && one.accent === two.accent));
