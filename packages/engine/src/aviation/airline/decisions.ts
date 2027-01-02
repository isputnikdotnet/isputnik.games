import type { CampaignKind, Where } from "./adverts.js";
import { buildFactory, growFactory } from "./factory.js";
import { CABIN_CLASSES, bareOf, cabinIn, cabinTitle, couldHave, type CabinClass } from "./cabins.js";
import { soundLook, type SeatLook } from "./seats.js";
import type { Design } from "../design/types.js";
import type { StyleKind, Zone } from "./brand.js";
import type { OwnerExtra, SchoolKind, SchoolPart } from "./staff.js";
import type { Founding } from "./founding.js";
import { NO_WORK, addToSchool, answer, basesOf, borrow, campaign, closer, addToTerminal, buildTerminal, buy, buyOut, buyUsed, develop, fillIdle, forecast, drop, giveUp, keepRoute, leaveBase, lounge, openBase, openMore, openSchool, setExtra, setOwners, partner, pause, settleBought, takeOver, setStyle, sign, savePlan, startGroups, dropPlan, usePlan, routePlan, order, part, pass, plan, refit, rent, repay, saveCabin, type News, type Outcome, type State } from "./game.js";
import { fitsOf, manage, reply } from "./manager.js";
import { askFor, study, type Asked } from "./makers.js";
import { buildLock, has, type StepId } from "./progress.js";
import { isModel, soldNow } from "./market.js";
import { planName, type Flight, type Menus } from "./service.js";
import type { Place } from "./places.js";
import { yearNow } from "./years.js";

// Everything a player can do, as plain data. The screen plays a decision at once
// and sends it on; the server plays the same one on the airline it keeps, so no
// figure of the browser's is ever stored.

export type Decision =
  | { do: "buy" | "rent"; model: string; count?: number;
    /** What to call its cabin, if it has no name yet. */
    name?: string }
  | { do: "used"; key: string }
  | { do: "refit"; model: string; cabin: string | null; count: number; name?: string }
  | { do: "saveCabin"; name: string; code: string }
  | { do: "dropCabin"; name: string }
  | { do: "seatLook"; of: CabinClass[]; look: SeatLook }
  /** Opens the routes that suit an idle aircraft best. */
  | { do: "fillIdle"; model: string }
  | { do: "part"; model: string; how: "sell" | "return" }
  | { do: "order"; model: string; count: number; name?: string }
  | { do: "develop"; design: Design; part: number }
  | { do: "giveUp" }
  /** Lets the building of an aircraft rest, or goes on with it. */
  | { do: "pause"; on: boolean }
  | { do: "terminal"; city: string; small?: boolean; /** To one that stands. */ add?: "shops" | "large" }
  | { do: "manager"; on: boolean }
  | { do: "shares"; rule: "ask" | "yes" | "no" }
  | { do: "buyOut"; model: string; count: number }
  | { do: "keepRoute"; to: string; from?: string; mine: boolean }
  | { do: "campaign"; where: Where; kind: CampaignKind }
  | { do: "takeOver"; rival: string; /** It keeps its own name. */ own?: boolean }
  | { do: "bought"; name: string; then: "join" | "sell" }
  | { do: "plan"; to: string; model: string; flights: number; price: number; from?: string }
  | { do: "drop"; to: string; from?: string }
  | { do: "base"; city: string }
  /** Without a city, the second base. */
  | { do: "leaveBase"; city?: string }
  | { do: "style"; kind: StyleKind; level: number }
  | { do: "lounge"; city: string; open: boolean; premium?: boolean }
  | { do: "partner"; zone: Zone; join: boolean; /** Makes one it has a close one. */ close?: boolean }
  | { do: "school"; kind: SchoolKind; open: boolean }
  | { do: "schoolAdd"; kind: SchoolKind; add: SchoolPart }
  /** How much of the company its crews are given; 0 takes it back. */
  | { do: "owners"; level: 0 | 1 | 2 } | { do: "ownersExtra"; extra: OwnerExtra; on: boolean }
  | { do: "savePlan"; name: string; menus: Menus; /** Its name until now, when it gets another. */ was?: string; /** All flights of these kinds get it at once. */ use?: Flight[] }
  | { do: "startGroups"; names: [local: string, far: string] }
  | { do: "dropPlan"; name: string }
  | { do: "usePlan"; flight: Flight; name: string | null }
  | { do: "routePlan"; to: string; from?: string; name?: string | null }
  /** Founds the airline's own aircraft company, and builds its factory. */
  | { do: "factory"; investors: boolean; name: string }
  /** Makes that factory one size bigger. */
  | { do: "grow" }
  /** What others pay for an aircraft that it builds. */
  | { do: "ask"; model: string; asks: Asked }
  /** Flies one of its own aircraft on all routes where it does better. */
  | { do: "flyOwn"; model: string }
  /** Signs the contract that is offered for a city. */
  | { do: "sign"; place: string }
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
const STOPS: readonly News["kind"][] = ["delivered", "unpaid", "finished", "broken", "partnerReady", "halted", "soldOff", "contractLate"];
/** Aircraft bought or rented in one go. */
export const MOST_AT_ONCE = 10;

/** Whether the airline can buy or rent it now: one on sale this year, or its own. */
export const onSale = (state: State, id: string): boolean => isModel(id) && couldHave(cabinIn(id), yearNow(state)) && (soldNow(state).some((model) => model.id === bareOf(id)) || state.lines.some(({ model }) => model === bareOf(id)));
const whole = (value: number, low: number, high: number): boolean => Number.isInteger(value) && value >= low && value <= high;

/** The step that must be opened first, if there is one. */
export function lockOf(home: Place, state: State, decision: Decision): StepId | null {
  const needs = (id: StepId): StepId | null => (has(state, id) ? null : id);
  switch (decision.do) {
    case "savePlan": case "startGroups": return needs("board");
    case "usePlan": case "routePlan": return decision.name ? needs("board") : null;
    case "style": return decision.level > 1 ? needs("best") : null;
    case "lounge": return decision.open ? needs("lounge") : null;
    case "terminal": return needs("terminal");
    case "partner": return decision.join && !decision.close ? needs("partner") ?? (state.partners.length ? needs("alliance") : null) : null;
    case "schoolAdd": return needs("schools");
    case "school": return decision.open ? needs("schools") : null;
    case "owners": return decision.level ? needs("owners") : null;
    case "base": return needs(state.base ? "third" : "base");
    case "takeOver": return needs("takeOver");
    case "campaign": return decision.kind === "film" ? needs("best") : null;
    case "manager": return decision.on ? needs("manager") : null;
    case "order": return needs("order");
    case "factory": return needs("company");
    case "develop": { const made = study(decision.design, home.country, yearNow(state)); return typeof made === "string" ? null : buildLock(state, made); }
    default: return null;
  }
}

/** Plays a decision, and opens what that brings. `each` sees the airline after every month that passes. */
export function decide(founding: Founding, home: Place, state: State, decision: Decision, each?: (state: State) => void): Outcome {
  const outcome = play(founding, home, state, decision, each);
  return outcome.state ? { state: openMore(home, outcome.state) } : outcome;
}
/** Keeps the cabin under a name that is still free, unless it has one or there is no room. */
function named(outcome: Outcome, code: string | null, wish: unknown): Outcome {
  const { state } = outcome;
  const title = cabinTitle(wish);
  if (!state || code === null || !title || state.cabins.some((each) => each.code === code)) return outcome;
  const free = (name: string): boolean => !state.cabins.some((each) => each.name === name);
  const name = free(title) ? title : [2, 3, 4, 5, 6, 7, 8, 9].map((number) => `${title.slice(0, 22)} ${number}`).find(free);
  return name ? { state: saveCabin(state, name, code).state ?? state } : outcome;
}
function play(founding: Founding, home: Place, state: State, decision: Decision, each?: (state: State) => void): Outcome {
  if (lockOf(home, state, decision)) return { refused: "locked" };
  switch (decision.do) {
    case "factory": {
      if (state.closed) return { refused: "closed" };
      const next = buildFactory(state, home.country, decision.investors, decision.name);
      return typeof next === "string" ? { refused: next } : { state: next };
    }
    case "grow": {
      if (state.closed) return { refused: "closed" };
      const next = growFactory(state, home.country);
      return typeof next === "string" ? { refused: next } : { state: next };
    }
    case "ask": {
      const next = state.closed ? null : askFor(state, decision.model, decision.asks);
      return next ? { state: next } : { refused: state.closed ? "closed" : "nothing" };
    }
    case "flyOwn": {
      if (state.closed) return { refused: "closed" };
      const next = state.lines.some(({ model }) => model === decision.model) ? fitsOf(home, state, decision.model).best?.state : undefined;
      return next ? { state: next } : { refused: "nothing" };
    }
    case "sign": return sign(state, decision.place);
    case "buy": case "rent": {
      const { model, count = 1 } = decision;
      if (!onSale(state, model) || !whole(count, 1, MOST_AT_ONCE)) return { refused: "nothing" };
      return named(decision.do === "buy" ? buy(state, model, count) : rent(state, model, count), cabinIn(model), decision.name);
    }
    case "used": return buyUsed(home, state, decision.key);
    case "refit": return whole(decision.count, 1, 1000) && couldHave(decision.cabin, yearNow(state)) ? named(refit(home, state, decision.model, decision.cabin, decision.count), decision.cabin, decision.name) : { refused: "nothing" };
    case "saveCabin": return couldHave(decision.code, yearNow(state)) ? saveCabin(state, decision.name, decision.code) : { refused: "nothing" };
    case "seatLook": {
      const look = soundLook(decision.look);
      const of = CABIN_CLASSES.filter((kind) => decision.of.includes(kind));
      return look && of.length ? { state: { ...state, seats: { ...state.seats, ...Object.fromEntries(of.map((kind) => [kind, look])) } } } : { refused: "nothing" };
    }
    case "dropCabin": return state.cabins.some(({ name }) => name === decision.name) ? { state: { ...state, cabins: state.cabins.filter(({ name }) => name !== decision.name) } } : { refused: "nothing" };
    case "part": return part(home, state, decision.model, decision.how);
    case "order": return onSale(state, decision.model) && whole(decision.count, 1, 20) ? named(order(state, decision.model, decision.count), cabinIn(decision.model), decision.name) : { refused: "nothing" };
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
    case "terminal": return decision.add ? addToTerminal(state, decision.city, decision.add) : buildTerminal(home, state, decision.city, decision.small ? "small" : "large");
    case "campaign": return campaign(home, state, decision.where, decision.kind);
    case "takeOver": return takeOver(founding, home, state, decision.rival, decision.own);
    case "bought": return settleBought(state, decision.name, decision.then);
    case "plan": {
      const { to, model, flights, price, from } = decision;
      const owned = state.fleet.some((had) => had.model === model);
      if (!owned || !whole(flights, 1, 10_000) || !(price >= PRICES[0] && price <= PRICES[1])) return { refused: "nothing" };
      return plan(home, state, { to, model, flights, price, ...(from ? { from } : {}) });
    }
    case "fillIdle": return fillIdle(home, state, decision.model);
    case "drop": return state.closed ? { refused: "closed" } : { state: drop(state, decision.to, decision.from) };
    case "base": return openBase(home, state, decision.city);
    case "leaveBase": return state.closed || !basesOf(state).includes(decision.city ?? state.base ?? "") ? { refused: "nothing" } : { state: leaveBase(state, decision.city) };
    case "style": return setStyle(state, decision.kind, decision.level);
    case "lounge": return lounge(home, state, decision.city, decision.open, decision.premium);
    case "school": return openSchool(state, decision.kind, decision.open);
    case "schoolAdd": return addToSchool(state, decision.kind, decision.add);
    case "owners": return setOwners(state, home.country, decision.level);
    case "ownersExtra": return setExtra(state, decision.extra, decision.on);
    case "partner": return decision.join && decision.close ? closer(state, decision.zone) : partner(state, decision.zone, decision.join);
    case "savePlan": return (decision.use ?? []).reduce((now: Outcome, flight) => (now.state ? usePlan(home, now.state, flight, planName(decision.name)) : now), savePlan(state, decision.name, decision.menus, decision.was));
    case "startGroups": return startGroups(home, state, decision.names);
    case "dropPlan": return dropPlan(state, decision.name);
    case "usePlan": return usePlan(home, state, decision.flight, decision.name);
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
