import { begin as first } from "../../src/aviation/airline/game.ts";
import type { Factory } from "../../src/aviation/airline/factory.ts";
import { STEP_IDS } from "../../src/aviation/airline/progress.ts";

export const FACTORY: Factory = { since: 0, owed: 0, given: 0, own: [], working: [], use: { engines: "usual", wings: "usual", body: "usual", systems: "usual" } };
/** An airline that may do everything from its first day, for tests that are not about its progress. */
export const OPEN = [...STEP_IDS].filter((id) => !["local", "crews", "taxes"].includes(id));
export const begin: typeof first = (...choice) => { const made = first(...choice); return made && { ...made, state: { ...made.state, steps: OPEN, factory: FACTORY } }; };
