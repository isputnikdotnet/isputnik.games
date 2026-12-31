import type { Tab } from "./Menu";

/** The page that was left for the aircraft designer, to come back to it. */
let left: Tab | null = null;
export const leaveFrom = (tab: Tab | null): void => { left = tab; };
export const cameFrom = (): Tab | null => left;
