import { BEST } from "../../src/aviation/design/brief-best.ts";
import { ENGINES, LIMITS, OWN, TEMPLATES } from "../../src/aviation/design/catalog.ts";
import { forBrief, mark, type Brief, type Mark } from "../../src/aviation/design/briefs.ts";
import { fuelled } from "../../src/aviation/design/fuel.ts";
import { settle } from "../../src/aviation/design/future.ts";
import type { Design } from "../../src/aviation/design/types.ts";

// A search that may touch everything a player can. It knows nothing about
// aircraft: it changes a few things at random and keeps what scores better.

export interface Found { design: Design; mark: Mark }

const STEP: Partial<Record<keyof typeof LIMITS, number>> = {
  length: 0.5, diameter: 0.05, span: 0.5, area: 1, sweep: 1, cruiseMach: 0.01, businessRows: 1, pitch: 1, seatWidth: 0.5, ownThrust: 5
};

function worth(brief: Brief, { limits, flies, sound, value }: Mark, range: number | null): number {
  if (value === null) return 1000;
  let off = 0;
  for (const { limit, met, value: has } of limits) {
    if (met) continue;
    if (has === null) off += 0.5;
    else off += 0.05 + (limit.least !== undefined ? 1 - has / limit.least : has / (limit.most ?? has) - 1) * 5;
  }
  if (!flies) off += 0.05 + (1 - (range ?? 0) / brief.distance) * 5;
  if (!sound) off += 0.4;
  const best = BEST[brief.id]!;
  const more = brief.goal === "seats";
  return (more ? best / value : value / best) + off * 4;
}

export function search(brief: Brief, rounds: number, seed: number): Found {
  let state = seed;
  const random = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const known = brief.limits.some(({ kind }) => kind === "known");
  const starts = known ? [TEMPLATES.regional, TEMPLATES.narrow, TEMPLATES.wide] : [TEMPLATES.strut, TEMPLATES.blended, TEMPLATES.tail, TEMPLATES.narrow];
  const tryOut = (design: Design): Found & { worth: number } => {
    const ready = fuelled(forBrief(brief, design));
    const marked = mark(brief, ready.design, ready.result);
    return { design: ready.design, mark: marked, worth: worth(brief, marked, ready.result.range) };
  };
  type Tried = ReturnType<typeof tryOut>;
  const walk = (from: Tried, count: number, stride: number): Tried => {
    let here = from;
    let best = from;
    for (let round = 0; round < count; round += 1) {
      const left = 1 - round / count;
      const wide = stride * left + 0.008;
      let next = { ...here.design };
      for (let count = 1 + Math.floor(random() * 3); count > 0; count -= 1) {
        if (random() < 0.22) {
          const change = Math.floor(random() * 6);
          if (change === 0) next = settle(next, { engine: random() < 0.3 ? OWN : pick(ENGINES).id });
          else if (change === 1) next = settle(next, { engines: pick([2, 4] as const) });
          else if (change === 2) next = settle(next, { tip: pick(["none", "winglet", "raked"] as const) });
          else if (change === 3) next = settle(next, { material: pick(["aluminium", "lithium", "composite"] as const) });
          else if (change === 4) next = settle(next, { ownTech: pick(["proven", "modern", "bold"] as const) });
          else next = settle(next, { place: pick(known ? ["wing", "tail"] as const : ["wing", "tail", "buried"] as const) });
        } else {
          const key = pick(Object.keys(STEP) as (keyof typeof LIMITS)[]);
          const [low, high] = LIMITS[key];
          const step = STEP[key]!;
          const by = (random() - 0.5) * 2 * wide * (high - low) + Math.sign(random() - 0.5) * step;
          next[key] = Number(Math.min(high, Math.max(low, Math.round((next[key] + by) / step) * step)).toFixed(3));
        }
      }
      const tried = tryOut(next);
      // Early on, a small step back is allowed: it may lead somewhere better.
      if (tried.worth < here.worth + (random() < 0.1 ? 0.04 * left : 0)) here = tried;
      if (here.worth < best.worth) best = here;
    }
    return best;
  };
  // Many short walks from different aircraft and engines, then the leaders are
  // polished: one long walk stays in the valley it started in.
  const first: Tried[] = [];
  const buys = brief.limits.some(({ kind }) => kind === "bought");
  for (const start of starts) for (let each = 0; each < 6; each += 1) {
    const engine = !buys && each >= 3 ? OWN : pick(ENGINES).id;
    const from = settle(start, { engine, engines: pick([2, 4] as const), ownTech: pick(["modern", "bold"] as const), ownThrust: pick([100, 200, 300]) });
    first.push(walk(tryOut(from), Math.floor(rounds / 2 / starts.length / 6), 0.25));
  }
  first.sort((one, two) => one.worth - two.worth);
  return first.slice(0, 3).map((from) => walk(from, Math.floor(rounds / 6), 0.06)).sort((one, two) => one.worth - two.worth)[0]!;
}
