import { LIMITS } from "./catalog.js";
import { evaluate, type Performance } from "./performance.js";
import type { Design } from "./types.js";

/** Fills the tanks just enough for the distance the design must fly, with every
 *  seat taken: fuel for further is weight carried for nothing. Full tanks when
 *  even those fall short. */
export function fuelled(design: Design): { design: Design; result: Performance } {
  const at = (fuelFill: number): { design: Design; result: Performance } => {
    const next = { ...design, fuelFill };
    return { design: next, result: evaluate(next) };
  };
  const reaches = ({ range }: Performance): boolean => range !== null && range >= design.distance;
  let best = at(1);
  // Too heavy to fly on full tanks may still fly on less.
  if (best.result.range !== null && !reaches(best.result)) return best;
  let low: number = LIMITS.fuelFill[0];
  let high = 1;
  for (let round = 0; round < 7; round += 1) {
    const middle = (low + high) / 2;
    const tried = at(middle);
    if (reaches(tried.result)) {
      high = middle;
      best = tried;
    } else if (tried.result.closes) low = middle;
    else high = middle;
  }
  return at(Math.min(1, Math.ceil(best.design.fuelFill * 100) / 100));
}
