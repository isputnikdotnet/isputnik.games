import { factoryWorth } from "./factory.js";
import { resale, type Month, type State } from "./game.js";
import { KEEPS } from "./grand.js";
import { lineWorth, spentOn } from "./makers.js";

// What the airline owns beside its money, each at what it is worth today, in millions.
// What a base, a lounge or a school cost is gone: nobody buys them back.

export type Asset =
  | { kind: "aircraft"; model: string; count: number; worth: number }
  | { kind: "order"; model: string; count: number; worth: number }
  | { kind: "terminal"; city: string; worth: number }
  | { kind: "airline"; name: string; worth: number }
  | { kind: "factory"; worth: number }
  | { kind: "line"; model: string; worth: number }
  | { kind: "project"; worth: number };

export function assetsOf(state: State, country = ""): Asset[] {
  const { fleet, orders, terminals, bought, factory, lines, project } = state;
  return [
    ...fleet.filter(({ owned }) => owned > 0).map(({ model, owned }): Asset => ({ kind: "aircraft", model, count: owned, worth: owned * resale(state, model) })),
    ...orders.map(({ model, count, paid }): Asset => ({ kind: "order", model, count, worth: paid })),
    ...terminals.map(({ city, paid }): Asset => ({ kind: "terminal", city, worth: KEEPS * paid })),
    ...bought.map(({ name, paid }): Asset => ({ kind: "airline", name, worth: KEEPS * paid })),
    ...(factory ? [{ kind: "factory", worth: factoryWorth(state, country) } as const] : []),
    ...lines.map((line): Asset => ({ kind: "line", model: line.model, worth: lineWorth(state, line, country) })),
    ...(project ? [{ kind: "project", worth: spentOn(state, project) } as const] : [])
  ];
}
export const ownedWorth = (state: State, country = ""): number => assetsOf(state, country).reduce((sum, { worth }) => sum + worth, 0);

/** What some months brought together. `once` is what was paid or came in beside them: aircraft
 *  bought and sold, buildings, loans. With it the sum is what the bank has more or less. */
export interface Flows { months: number; total: Omit<Month, "month" | "cash">; once: number; change: number }
export function flowsOf({ history }: Pick<State, "history">, months: number, began: number): Flows | null {
  const last = history.slice(-months);
  if (!last.length) return null;
  const total = last.reduce<Flows["total"]>((sum, each) => {
    const next = { ...sum };
    for (const key of Object.keys(next) as (keyof Flows["total"])[]) next[key] += each[key];
    return next;
  }, { income: 0, sales: 0, flying: 0, rent: 0, office: 0, interest: 0, aid: 0, back: 0, makers: 0, develop: 0, brand: 0, staff: 0, models: 0, rush: 0, shops: 0, airlines: 0, tax: 0, profit: 0, passengers: 0 });
  const change = last.at(-1)!.cash - (history.at(-last.length - 1)?.cash ?? began);
  return { months: last.length, total, change, once: change - total.profit + total.develop };
}
