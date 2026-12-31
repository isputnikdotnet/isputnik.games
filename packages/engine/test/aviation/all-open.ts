import { begin as first } from "../../src/aviation/airline/game.ts";
import type { Factory } from "../../src/aviation/airline/factory.ts";
import { drawPlane } from "../../src/aviation/airline/planner.ts";
import type { Design } from "../../src/aviation/design/types.ts";
import { STEP_IDS } from "../../src/aviation/airline/progress.ts";

export const FACTORY: Factory = { since: 0, ready: 0, name: "Testwing", owed: 0, given: 0, own: [], known: [], engines: [], size: 1, paid: 0, queue: 0 };
export const PLANES = {
  small: { size: "small", seats: 100, distance: 2500, shape: "classic", comfort: "standard" },
  medium: { size: "medium", seats: 190, distance: 4500, shape: "classic", comfort: "standard" },
  large: { size: "large", seats: 320, distance: 7000, shape: "classic", comfort: "standard" },
  future: { size: "medium", seats: 160, distance: 3000, shape: "strut", comfort: "standard" }
} as const;
export const planned = (kind: keyof typeof PLANES, year?: number): Design => ({ ...drawPlane(PLANES[kind], year)!, name: `Test ${kind}` });
/** An airline that may do everything from its first day, for tests that are not about its progress. */
export const OPEN = [...STEP_IDS];
export const begin: typeof first = (...choice) => { const made = first(...choice); return made && { ...made, state: { ...made.state, steps: OPEN, factory: FACTORY } }; };
