import type { Future } from "../engine/future.ts";
import type { Finding, FindingCode, Tech } from "../engine/types.ts";

// English only while this is an experiment; the engine sends codes and figures,
// so Russian is one more table like this.
export const whole = (value: number): string => Math.round(value).toLocaleString("en-GB");
/** To the nearest ten: these are estimates. */
export const tens = (value: number): string => whole(Math.round(value / 10) * 10);

export const FUTURE: Record<Future, { name: string; about: string }> = {
  blended: { name: "Blended wing body", about: "Body and wing in one shape, and all of it lifts. Saves fuel when it's big; when it's small it is only heavy." },
  strut: { name: "Strut-braced wing", about: "A strut takes the load, so the wing can be longer and thinner. The tips fold up at the gate. Best below Mach 0.8." },
  open: { name: "Open-fan engines", about: "Huge blades with no cowl round them. They burn much less, but lose their bite above Mach 0.79 and need room." },
  buried: { name: "Engines set into the tail", about: "They swallow the slow air along the fuselage and burn about 6% less. The tail gets heavier and only small fans fit." }
};

/** Millions of dollars, said as people say them. */
export const money = (millions: number): string => millions >= 1000 ? `$${(millions / 1000).toFixed(1)} billion` : `$${millions.toFixed(millions < 20 ? 1 : 0)} million`;

export const TECH: Record<Tech, { name: string; about: string }> = {
  proven: { name: "Proven", about: "Known technology. Cheapest to develop, burns a little more." },
  modern: { name: "Modern", about: "As good as the best on sale, or a little better." },
  bold: { name: "Bold", about: "Burns the least of any engine with a cowl, and costs three times as much to develop as a proven one." }
};

const FINDINGS: Record<FindingCode, (values: Record<string, number>) => string> = {
  cannotFly: () => "No such aircraft can be built: every extra tonne needs more structure than it carries. Make it smaller or give it a bigger wing.",
  noRange: ({ range }) => `It can barely leave the airport: ${whole(range!)} km with every seat taken. Enlarge the wing or lighten it.`,
  tooShort: ({ range, distance }) => `Even with full tanks it flies ${tens(range!)} km, not ${tens(distance!)} km. Enlarge the wing, carry fewer or choose a thriftier engine.`,
  lowThrust: ({ needed, thrust }) => `Too little thrust: ${whole(thrust!)} kN, and this weight needs about ${whole(needed!)} kN. Choose a bigger engine or carry less.`,
  longRunway: ({ runway }) => `It needs ${whole(runway!)} m of runway, more than most airports have. Add wing area or thrust.`,
  tooFast: ({ mach, limit }) => `Mach ${mach!.toFixed(2)} is too fast for this wing, which is good to about ${limit!.toFixed(2)}. Sweep it back or slow down.`,
  slender: ({ ratio }) => `The fuselage is ${ratio!.toFixed(1)} times as long as it is wide. It would flex and scrape its tail: widen or shorten it.`,
  stubby: ({ ratio }) => `Only ${ratio!.toFixed(1)} times as long as wide: a short fat fuselage drags. Lengthen it.`,
  tailEngines: ({ fan }) => `A ${fan!.toFixed(1)} m fan is too big for the tail. Hang the engines under the wing.`,
  bigGate: ({ span, limit }) => `At ${span!.toFixed(1)} m of span it just misses the ${limit} m gates. A slightly shorter wing would fit many more airports.`,
  fanTooBig: ({ height }) => `The engines are large for this fuselage: it stands ${height!.toFixed(1)} m off the ground on long, heavy gear.`,
  highWingLoad: ({ loading }) => `The wing carries ${whole(loading!)} kg on every square metre. Take-offs and landings will be fast: enlarge it.`,
  heavyLift: ({ each }) => `${whole(each!)} kg of aircraft for each passenger. Fine for very long routes, dear on short ones.`,
  noSeats: () => "There is no room for a single row of seats.",
  narrowWing: ({ aspect }) => `The wing is very long and thin (aspect ratio ${aspect!.toFixed(1)}). It would bend too much: add area or cut the span.`,
  openTooFast: ({ mach }) => `Open-fan blades lose their bite at Mach ${mach!.toFixed(2)}. Slow down to 0.79 or choose engines with a cowl.`,
  buriedTooBig: ({ fan, limit }) => `A ${fan!.toFixed(1)} m fan won't sink into this tail, which takes about ${limit!.toFixed(1)} m. Choose smaller engines or a wider fuselage.`
};

export const wordsOf = (finding: Finding): string => FINDINGS[finding.code](finding.values);
