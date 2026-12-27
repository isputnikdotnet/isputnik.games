import type { Finding, FindingCode } from "../engine/types.ts";

// English only while this is an experiment; the engine sends codes and figures,
// so Russian is one more table like this.
export const whole = (value: number): string => Math.round(value).toLocaleString("en-GB");
/** To the nearest ten: these are estimates. */
export const tens = (value: number): string => whole(Math.round(value / 10) * 10);

const FINDINGS: Record<FindingCode, (values: Record<string, number>) => string> = {
  cannotFly: () => "No such aircraft can be built: every extra tonne needs more structure than it carries. Make it smaller or give it a bigger wing.",
  noRange: ({ range }) => `It can barely leave the airport: ${whole(range!)} km with every seat taken. Fill the tanks or enlarge the wing.`,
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
  narrowWing: ({ aspect }) => `The wing is very long and thin (aspect ratio ${aspect!.toFixed(1)}). It would bend too much: add area or cut the span.`
};

export const wordsOf = (finding: Finding): string => FINDINGS[finding.code](finding.values);
