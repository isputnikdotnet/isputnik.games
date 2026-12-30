import { bareOf, cabinIn, couldHave } from "./cabins.js";
import type { Design } from "../design/types.js";
import type { StyleKind, Zone } from "./brand.js";
import type { Founding } from "./founding.js";
import { NO_WORK, answer, borrow, buildTerminal, buy, buyOut, buyUsed, develop, forecast, drop, giveUp, keepRoute, leaveBase, lounge, openBase, partner, pause, takeOver, setStyle, savePlan, dropPlan, usePlan, routePlan, order, part, pass, plan, refit, rent, repay, saveCabin, share, type News, type Outcome, type State } from "./game.js";
import { manage, reply } from "./manager.js";
import { makersNow, partOf } from "./makers.js";
import { isModel, soldNow } from "./market.js";
import type { Flight, Menus } from "./service.js";
import type { Place } from "./places.js";
import { yearNow } from "./years.js";

// Everything a player can do, as plain data. The screen plays a decision at once
// and sends it on; the server plays the same one on the airline it keeps, so no
// figure of the browser's is ever stored.

export type Decision =
  | { do: "buy" | "rent"; model: string; count?: number }
  | { do: "used"; key: string }
  | { do: "refit"; model: string; cabin: string | null; count: number }
  | { do: "saveCabin"; name: string; code: string }
  | { do: "dropCabin"; name: string }
  | { do: "part"; model: string; how: "sell" | "return" }
  | { do: "order"; model: string; count: number }
  | { do: "share"; maker: string; how: "buy" | "sell" }
  | { do: "develop"; design: Design; part: number }
  | { do: "giveUp" }
  /** Lets the building of an aircraft rest, or goes on with it. */
  | { do: "pause"; on: boolean }
  | { do: "terminal"; city: string }
  | { do: "manager"; on: boolean }
  | { do: "shares"; rule: "ask" | "yes" | "no" }
  | { do: "buyOut"; model: string; count: number }
  | { do: "keepRoute"; to: string; from?: string; mine: boolean }
  | { do: "takeOver"; rival: string }
  | { do: "plan"; to: string; model: string; flights: number; price: number; from?: string }
  | { do: "drop"; to: string; from?: string }
  | { do: "base"; city: string }
  | { do: "leaveBase" }
  | { do: "style"; kind: StyleKind; level: number }
  | { do: "lounge"; city: string; open: boolean }
  | { do: "partner"; zone: Zone; join: boolean }
  | { do: "savePlan"; name: string; menus: Menus }
  | { do: "dropPlan"; name: string }
  | { do: "usePlan"; flight: Flight; name: string | null }
  | { do: "routePlan"; to: string; from?: string; name?: string | null }
  | { do: "pass"; months: number;
    /** Goes on through news that asks for nothing: for a whole year. */
    through?: boolean }
  | { do: "answer"; yes: boolean; pick?: number }
  | { do: "repay"; sum: number }
  | { do: "borrow"; sum: number };

/** The ticket, against the usual one. */
export const PRICES = [0.6, 1.6] as const;
export const MOST_MONTHS = 3;
export const YEAR = 12;
/** News that stops even a whole year: something waits to be done. */
const STOPS: readonly News["kind"][] = ["delivered", "unpaid", "finished", "broken", "partnerReady", "halted", "soldOff"];
/** Aircraft bought or rented in one go. */
export const MOST_AT_ONCE = 10;

/** Whether the airline can buy or rent it now: one on sale this year, or its own. */
export const onSale = (state: State, id: string): boolean => isModel(id) && couldHave(cabinIn(id), yearNow(state)) && (soldNow(state).some((model) => model.id === bareOf(id)) || state.lines.some(({ model }) => model === bareOf(id)));
const whole = (value: number, low: number, high: number): boolean => Number.isInteger(value) && value >= low && value <= high;

/** Plays a decision. `each` sees the airline after every month that passes. */
export function decide(founding: Founding, home: Place, state: State, decision: Decision, each?: (state: State) => void): Outcome {
  switch (decision.do) {
    case "buy": case "rent": {
      const { model, count = 1 } = decision;
      if (!onSale(state, model) || !whole(count, 1, MOST_AT_ONCE)) return { refused: "nothing" };
      return decision.do === "buy" ? buy(state, model, count) : rent(state, model, count);
    }
    case "used": return buyUsed(home, state, decision.key);
    case "refit": return whole(decision.count, 1, 1000) && couldHave(decision.cabin, yearNow(state)) ? refit(home, state, decision.model, decision.cabin, decision.count) : { refused: "nothing" };
    case "saveCabin": return couldHave(decision.code, yearNow(state)) ? saveCabin(state, decision.name, decision.code) : { refused: "nothing" };
    case "dropCabin": return state.cabins.some(({ name }) => name === decision.name) ? { state: { ...state, cabins: state.cabins.filter(({ name }) => name !== decision.name) } } : { refused: "nothing" };
    case "part": return part(home, state, decision.model, decision.how);
    case "order": return onSale(state, decision.model) && whole(decision.count, 1, 20) ? order(state, decision.model, decision.count) : { refused: "nothing" };
    case "share": return makersNow(state).includes(decision.maker) || partOf(state, decision.maker) ? share(state, decision.maker, decision.how) : { refused: "nothing" };
    case "develop": return develop(home, state, decision.design, decision.part);
    case "giveUp": return state.project && !state.closed ? { state: giveUp(state) } : { refused: "nothing" };
    case "pause": return pause(state, decision.on);
    case "manager": return state.closed ? { refused: "closed" } : (state.manager !== null) === decision.on ? { refused: "nothing" } : { state: { ...state, manager: decision.on ? NO_WORK : null } };
    case "shares": {
      if (!state.manager || state.closed || (state.manager.shares ?? "ask") === decision.rule) return { refused: "nothing" };
      const { shares: _, ...rest } = state.manager;
      return { state: { ...state, manager: decision.rule === "ask" ? rest : { ...rest, shares: decision.rule } } };
    }
    case "buyOut": return onSale(state, decision.model) && whole(decision.count, 1, 1000) ? buyOut(state, decision.model, decision.count) : { refused: "nothing" };
    case "keepRoute": return keepRoute(state, decision.to, decision.from, decision.mine);
    case "terminal": return buildTerminal(home, state, decision.city);
    case "takeOver": return takeOver(founding, home, state, decision.rival);
    case "plan": {
      const { to, model, flights, price, from } = decision;
      const owned = state.fleet.some((had) => had.model === model);
      if (!owned || !whole(flights, 1, 10_000) || !(price >= PRICES[0] && price <= PRICES[1])) return { refused: "nothing" };
      return plan(home, state, { to, model, flights, price, ...(from ? { from } : {}) });
    }
    case "drop": return state.closed ? { refused: "closed" } : { state: drop(state, decision.to, decision.from) };
    case "base": return openBase(home, state, decision.city);
    case "leaveBase": return state.base && !state.closed ? { state: leaveBase(state) } : { refused: "nothing" };
    case "style": return setStyle(state, decision.kind, decision.level);
    case "lounge": return lounge(home, state, decision.city, decision.open);
    case "partner": return partner(state, decision.zone, decision.join);
    case "savePlan": return savePlan(state, decision.name, decision.menus);
    case "dropPlan": return dropPlan(state, decision.name);
    case "usePlan": return usePlan(state, decision.flight, decision.name);
    case "routePlan": return routePlan(state, decision.to, decision.from, decision.name);
    case "pass": {
      if (state.closed) return { refused: "closed" };
      if (state.ask || !whole(decision.months, 1, decision.through ? YEAR : MOST_MONTHS)) return { refused: "nothing" };
      let next = state;
      // Several months stop at the first news; a year only when the player is needed, or before the money is gone.
      const stops = (): boolean => (decision.through
        ? next.news.some(({ month, kind }) => month === next.month && STOPS.includes(kind)) || forecast(founding, home, next).cash < 0
        : next.news.at(-1)?.month === next.month);
      for (let at = 0; at < decision.months && !next.closed && !next.ask && (at === 0 || !stops()); at += 1) {
        next = reply(pass(founding, home, manage(home, next)));
        each?.(next);
      }
      return { state: next };
    }
    case "answer": return state.closed ? { refused: "closed" } : answer(state, decision.yes, decision.pick);
    case "borrow": return whole(decision.sum, 1, 1_000_000) ? borrow(founding, state, decision.sum) : { refused: "nothing" };
    case "repay": return !state.closed && decision.sum > 0 ? repay(state, decision.sum) : { refused: "nothing" };
  }
}
