import { distance } from "./places.js";
import { OFFERED_AGE, TOLD, rentedAge, usedNow, valueAt, wearAt, type Used } from "./ageing.js";
import { cabinIn, couldHave, MOST_SAVED, bareOf, cabinOf, cabinTitle, codeOf, presetsIn, readCabin, refitCost, withCabin, FIRST_SEATS, LEGROOM, PLUS_SHARES, RENTED_PART, SEATS, SHARES, type Cabin, type SavedCabin } from "./cabins.js";
import { chance, seedOf } from "./chance.js";
import { ASKS, LOCAL_MONTHS, CHARTER_HOURS, CHARTER_MONTHS, CONTRACT_MONTHS, KNOWN, OFFERS, RAISES, SCHOOL, SOUR_MONTHS, SPONSOR_MONTHS, ABROAD, conditionsOf, flying as flyingPart, happen, offer, question, soundEvent, supportOf, worldNow, type Ask, type EventKind, type Happening, type Offer } from "./events.js";
import { found, type Choice, type Founding } from "./founding.js";
import { FLIGHTS, MOST_PLANS, NO_SERVICE, flightOf, planName, planOf, readyMenus, soundMenus, soundService, type Flight, type Service } from "./service.js";
import { CAMPAIGN, MOST_CAMPAIGNS, TIRED, campaignAt, campaignCost, routesTo, runs, soundCampaigns, whereTo, type Campaign, type CampaignKind, type Where } from "./adverts.js";
import { HURT, ZONES, CLOSE_AFTER, DEALS, MOST_PARTNERS, NEUTRAL, PARTNER_NAME, PARTNER_ROUTES, PARTNER_SLACK, PLAIN_STYLE, brandCost, closeIn, isStyle, isZone, nameAhead, nameNext, soundStyle, styleEach, LEVELS, type Style, type StyleKind, type Zone } from "./brand.js";
import { CONTRACT_LASTS, CONTRACT_NAME, BEGIN_MONTHS, MISSED_MOST, MOST_CONTRACTS, OFFER_MONTHS, BUSINESS_SEATS, isFlown, offersNow, soundOffer, soundSigned, type ContractKind, type Offered, type Signed } from "./contracts.js";
import { FIRST_STEPS, TAX_EASE, grown, has, newMarks, soundProgress, type StepId } from "./progress.js";
import { goalsFor, keepsOf, openGoal, readyForGoal, soundGoal, type Goal } from "./goals.js";
import { CHOOSES, HOURS, fly, hoursOf, knownAt, marketIn, marketOf, type Market, type RouteResult } from "./economy.js";
import { BUILDS, FIRST, MOST_ORDERED, WAITS, builtOf, costFor, PARTS, START, isOwn, mayTake, taken, leaseOf, lineNow, isKnown, orderPrice, priceOf, setback, spentOn, study, type Line, type Order, type Project, type Study } from "./makers.js";
import { VERSION, factoryNow, nextFactory, isVersion, learned, newWork, powerEarly, soundFactory, tooEarly, type Factory } from "./factory.js";
import { soundDesign } from "../design/sound.js";
import type { Design } from "../design/types.js";
import { DEPOSIT, followed, isModel, lastIn, modelOf, newIn, saleOf, soldIn, soldNow, type Model } from "./market.js";
import { PLACES, mayFly, placeOf, type Place } from "./places.js";
import { AWAY, GROWN, LARGEST, LEAVES, MOVES, PEACE, PUSH_MONTHS, REBORN, SETTLED, SHARED, TEMPTING, flightsOf, heirOf, strengthOf, holdsOf, joined, losing, patienceOf, LOW, MISJUDGES, SAVES, rivalOf, rivalsNow, seeker, strongIn, type Fares, type Foe, type Gone, type Rival } from "./rivals.js";
import { UNION, UNION_FROM, mayBase, type Pledge } from "./world.js";
import { sizeThen, MOST_BOUGHT, joinCost, ownIncome, ownMonth, rivalCost, sellsFor, soundBought, type Bought } from "./grand.js";
import { GROW_MONTHS, TERMINALS, growCost, grownNow, shopsCost, shopsIncome, sizeOfTerminal, soundTerminals, terminalCost, type Size, type Terminal } from "./terminals.js";
import { ownedWorth } from "./assets.js";
import { costOfLounge, isLarge, isPremium, loungeCost, loungesMonthly, loungesOf, upgradeCost } from "./lounges.js";
import { EXTRA_BACK, OWNERS_PART, PART_MONTHS, SEAT_CALMS, SEAT_FROM, SCHOOLS, SCHOOL_MONTHS, SCHOOL_PARTS, bonusOf, noStrikes, ownedPart, ownersNext, partCost, repairSaves, schoolCost, schoolOpen, soundOwners, soundSchools, staffCost, staffLater, takenBack, type OwnerExtra, type Owners, type School, type SchoolKind, type SchoolPart } from "./staff.js";
import { rushCost, trainedNext } from "./rush.js";
import { newModelCost, varietyCost } from "./variety.js";
import { soundLooks, type SeatLooks } from "./seats.js";
import { NOVELTIES, SINCE, TALKED, cheapFrom, fuelIn, type Novelty } from "./times.js";
import { TODAY, isStart, yearNow } from "./years.js";
import { enginesIn } from "../design/catalog.js";
import { advancesOf, type Advance } from "../design/craft.js";

// The airline as months pass. Money is in millions of dollars. Every order gives a
// new state or says why not. Chance comes from the airline's seed, so a test can play it.

export interface Fleet { model: string; owned: number; rented: number;
  /** What the owned ones cost: nobody sells them for more. */
  paid?: number;
  /** The month they were bought, on average. */
  since?: number }
export interface Route { to: string;
  /** The second base, when it starts there and not at home. */
  from?: string;
  model: string; flights: number; price: number; opened: number;
  /** The rival that came to take its passengers. */
  foe?: Foe;
  /** Until this month no rival dares to come. */
  safe?: number;
  /** A service plan of its own, or null for none; without one the plan for such flights. */
  service?: string | null;
  /** The route manager leaves it alone. */
  mine?: boolean }
/** Somebody who looks after flights, tickets and rented aircraft, and what was done this year. */
export interface Manager { changed: number; rented: number; returned: number; sold: number;
  /** What it answers when a rival offers to share a route; without it the player is asked. */
  shares?: "yes" | "no";
  /** Such offers it answered this year. */
  answered?: number }
export const NO_WORK: Manager = { changed: 0, rented: 0, returned: 0, sold: 0 };
export interface Month {
  month: number;
  income: number;
  /** The part of it that people pay aboard. */
  sales: number;
  /** Fuel, crew, upkeep, fees and service of all flights. */
  flying: number;
  rent: number;
  office: number;
  interest: number;
  /** Support from the government and from cities. */
  aid: number;
  /** Money going back to the backers after a broken promise. */
  back: number;
  /** From parts of makers and aircraft of your own. */
  makers: number;
  /** Paid for developing an aircraft. Like buying one it is no loss, but the money is gone. */
  develop: number;
  /** Uniforms, service, adverts, lounges and partners. */
  brand: number;
  /** Schools for crews, and the shares they are given. */
  staff: number;
  /** Pilots and parts for every model after the first. */
  models: number;
  /** Crews hired because aircraft came too fast. */
  rush: number;
  /** What shops in its own terminals take. */
  shops: number;
  /** What bought airlines under their own names bring. */
  airlines: number;
  /** The state's part of a large profit. */
  tax: number;
  profit: number;
  cash: number;
  passengers: number;
}
export interface State {
  /** Months gone by: 0 on the first day. */
  month: number;
  /** The year of month 0. */
  began: number;
  cash: number;
  loan: number;
  /** Percent a year on it, once the airline borrowed more than it began with. */
  rate?: number;
  fleet: Fleet[];
  /** Aircraft whose crews know their work: those that came too fast need time. */
  trained: number;
  routes: Route[];
  /** A second city to fly from. */
  base: string | null;
  /** The month it opened: people there get to know the airline with time. */
  since: number;
  /** A third one, and the month it opened. */
  third?: { city: string; since: number };
  /** What people think of the airline, 0 to 100; 50 is one nobody minds. */
  regard: number;
  style: Style;
  /** Lounges at home and at its bases, and in other cities. */
  lounges: string[];
  outposts: string[];
  /** Those of them that are premium ones. */
  premium: string[];
  /** Terminals of its own, those still being built as well. */
  terminals: Terminal[];
  /** Adverts for a while in one part of the world, and where they ended not long ago. */
  campaigns: Campaign[];
  /** Airlines it bought. */
  bought: Bought[];
  /** Parts of the world an airline from there is its partner. */
  partners: Zone[];
  /** Those of them that are close ones, and the month each joined. */
  close: Zone[];
  joined: Partial<Record<Zone, number>>;
  /** Schools of its own, those still being built as well. */
  schools: School[];
  /** The part of the company that its crews own. */
  owners: Owners | null;
  history: Month[];
  /** Months in a row with less than nothing in the bank. */
  red: number;
  closed: boolean;
  seed: number;
  events: Happening[];
  news: News[];
  /** Promises whose year is over, kept or not, by `keyOf`. */
  judged: Record<string, boolean>;
  /** What the backers still want back, millions. */
  claim: number;
  /** Crew pay against the usual. */
  wages: number;
  /** Months in which each ends: the crews' strike, the fuel contract, the sponsoring. */
  strike: number;
  contract: number;
  sponsor: number;
  /** Until this month crews that were refused more pay work without joy. */
  sour: number;
  /** The month in which crews last asked for more pay. */
  crews: number;
  ask: Ask | null;
  /** What it aimed for after its first promises. */
  goals: Goal[];
  /** What it was offered in its first year. */
  offered: Offer[];
  /** Rivals it drove out, and the month until which each stays away. */
  beaten: Record<string, number>;
  /** Rivals that went bankrupt: they never come back, but a new airline takes the place. */
  gone: Record<string, Gone>;
  orders: Order[];
  project: Project | null;
  /** Aircraft of your own that are on sale. */
  lines: Line[];
  /** Cabins the player gave a name, to be used again. */
  cabins: SavedCabin[];
  /** The colours of the seats in each class, where the player chose some. */
  seats: SeatLooks;
  /** What is free and what costs money aboard, and on which flights. */
  service: Service;
  manager: Manager | null;
  /** Used aircraft it bought of those for sale now, by the key of the offer. */
  taken: string[];
  /** What it may do by now, and what it has reached. */
  steps: StepId[];
  marks: string[];
  /** Contracts it can have now, those it has, and how many it has flown to their end. */
  tenders: Offered[];
  contracts: Signed[];
  finished: number;
  factory: Factory | null;
}

/** Something worth telling the player. */
export interface News {
  month: number;
  kind: EventKind | "over" | "came" | "left" | "quit" | "grew" | "push" | "angry" | "bankrupt" | "founded" | "kept" | "broken" | "reached" | "missed" | "delivered" | "late" | "unpaid" | "setback" | "finished" | "partnerLeft" | "partnerReady" | "partnerCloser" | "advertOver" | "soonSold" | "nowSold" | "lastSold" | "aged" | Novelty | Advance | "engines" | "cheapCome" | "marketOpen" | "halted" | "soldOff" | "terminal" | "terminalGrew" | "fuelUp" | "fuelDown" | "mark" | "opened" | "tender" | "contractLate" | "contractLost" | "contractDone" | "schoolReady" | "noStrikes" | "factoryReady" | "factoryBigger" | "paidOff";
  school?: SchoolKind;
  /** What was added to the school; nothing when the school itself opened. */
  part?: SchoolPart;
  /** What was reached, and what opened. */
  mark?: string;
  step?: StepId;
  contract?: ContractKind;
  /** Where a campaign ended. */
  where?: Where;
  /** The partner that left. */
  zone?: Zone;
  /** Which event is over. */
  what?: EventKind;
  place?: string;
  model?: string;
  rival?: string;
  maker?: string;
  /** Engines that are new this year. */
  names?: string;
  /** Why a rival left by itself: it earned too little, or needs its aircraft on other routes. */
  why?: "poor" | "elsewhere";
  /** Aircraft, months, or the percent of the airline its backers give back. */
  count?: number;
  pledge?: Pledge;
  /** Millions: put in when a promise is kept, asked back when it is broken. */
  sum?: number;
}
const NEWS = 80;

/** The bank waits this many months for a debt to go away. */
export const PATIENCE = 3;
/** It waits longer for an airline that will have paid the debt within so many months. */
const SOON = 12;
export const recovers = ({ profit, cash }: Pick<Month, "profit" | "cash">): boolean => profit > 0 && cash + SOON * profit >= 0;
/** Before it closes an airline it sells the aircraft that is being built, for this part of what was paid. */
const UNFINISHED = 0.5;
/** Months of building that must be in the bank before it goes on. */
export const GOES_ON = 3;
/** An owned aircraft sells for this much of what it is worth. */
const RESALE = 0.85;
/** What closing a route's desk and telling people costs; opening one costs more. */
export const OPENING = 0.35;
/** What a route's desk costs each month, millions. */
export const DESK = 0.02;
/** What the route manager costs each month, and for each route. */
export const MANAGER = 0.05;
export const MANAGER_EACH = 0.01;
export const managerCost = ({ routes }: Pick<State, "routes">): number => MANAGER + MANAGER_EACH * routes.length;

/** A second base: what it costs to open, each month after that, and the routes an
 *  airline must have first. */
export const BASE_COST = 30;
export const BASE_MONTHLY = 0.45;
/** What it costs more to open for each aircraft over the first few, and more a month for
 *  each that flies from there. */
const BASE_LARGE = 2;
const BASE_SMALL = 10;
const BASE_EACH = 0.08;
/** A third one costs so many times as much to open. */
const BASE_THIRD = 1.5;
export const MOST_BASES = 2;
export const baseCost = (state: State): number => (BASE_COST + BASE_LARGE * Math.max(0, sizeOf(state) - BASE_SMALL)) * (state.base ? BASE_THIRD : 1);
export const baseMonthly = (state: State, city: string): number => BASE_MONTHLY + BASE_EACH * aircraftAt(state, city);
/** The cities beside home where routes start, the second base first. */
export const basesOf = ({ base, third }: Pick<State, "base" | "third">): string[] => [...(base ? [base] : []), ...(base && third ? [third.city] : [])];
/** No route goes back to home or to a base that is older: the one that starts there is the same. */
export const isBack = (home: Place, state: Pick<State, "base" | "third">, from: string, to: string): boolean => to === home.id || to === from || (from === state.third?.city && to === state.base);
export const BASE_ROUTES = 5;

export type Refusal = "tooSoon" | "noMoney" | "noHours" | "tooFar" | "runway" | "shut" | "already" | "nothing" | "inUse" | "closed" | "enough" | "unfit" | "busy" | "unknown" | "fewRoutes" | "locked" | "noFactory" | "notYet" | "noneLeft";
export type Outcome = { state: State; refused?: undefined } | { state?: undefined; refused: Refusal };

export const start = ({ year, cash, loan }: Founding, seed: number): State => ({
  month: 0, began: year, cash, loan, fleet: [], trained: 0, routes: [], base: null, since: 0, regard: NEUTRAL, style: PLAIN_STYLE, lounges: [], outposts: [], premium: [], terminals: [], campaigns: [], bought: [], partners: [], close: [], joined: {}, schools: [], owners: null, orders: [], project: null, lines: [], cabins: [], seats: {}, service: NO_SERVICE, manager: null, taken: [], history: [], red: 0, closed: false,
  seed, events: [], news: [], judged: {}, claim: 0, wages: 1, strike: 0, contract: 0, sponsor: 0, sour: 0, crews: -12, ask: null, goals: [], offered: [], beaten: {}, gone: {},
  steps: [...FIRST_STEPS], marks: [], tenders: [], contracts: [], finished: 0, factory: null
});

/** A kept promise brings this part of the backer's first money again. */
const REWARD = 0.12;
/** What a fund asks back of its money after a broken promise. */
const FUND_BACK = 0.25;
/** The claim is paid back over this many months. */
const BACK_MONTHS = 36;
/** What the government pays a national airline each month, of its first money. */
const SUPPORT = 0.0015;
export const keyOf = ({ kind, count, year }: Pledge): string => `${kind}-${count}-${year}`;
export const brokenOf = (state: State): boolean => Object.values(state.judged).includes(false);
export const stateAid = ({ backer, cash }: Founding, state: State): number => (backer.kind === "state" && !brokenOf(state) ? cash * SUPPORT : 0);
/** What keeping a promise brings: nothing any more once one was broken. */
export const rewardOf = ({ backer, cash }: Founding, state: State): number => (backer.kind === "own" || brokenOf(state) ? 0 : Math.round(cash * REWARD));
/** What breaking one costs: the money paid for it, and a fund asks for more. */
export function penaltyOf({ backer, cash, extras }: Founding, pledge: Pledge): number {
  const paid = extras.filter((each) => keyOf(each.pledge) === keyOf(pledge)).reduce((sum, { money }) => sum + money, 0);
  return paid + (backer.kind === "fund" ? Math.round(cash * FUND_BACK) : 0);
}

/** Where a route starts. */
export const startOf = (home: Place, { from }: Pick<Route, "from">): Place => (from ? placeOf(from)! : home);
/** The route between two places, if it is flown. */
export const routeTo = (home: Place, state: State, to: Place, from: Place = home): Route | undefined => state.routes.find((route) => route.to === to.id && startOf(home, route) === from);
export const lengthOf = (home: Place, route: Route): number => marketOf(startOf(home, route), placeOf(route.to)!).distance;

/** A route's market as it is now: the world's events, and the rival on the route. */
export function marketNow(home: Place, state: State, to: Place, from: Place = home, price = 1): Market {
  const market = worldNow(home, state, to, from);
  const foe = routeTo(home, state, to, from)?.foe;
  const rival = foe && rivalOf(home.country, foe.rival);
  return rival ? joined(market, rival, to.id, price, strengthOf(foe, state.month)) : market;
}

export const countOf = (state: State, model: string): number => state.fleet.filter((each) => each.model === model).reduce((sum, { owned, rented }) => sum + owned + rented, 0);
export const sizeOf = (state: State): number => state.fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0);

/** Hours a week the model's aircraft are busy. */
export function busy(home: Place, state: State, model: string, without?: Route): number {
  return state.routes.filter((route) => route.model === model && route !== without)
    .reduce((sum, route) => sum + route.flights * hoursOf(modelOf(model), lengthOf(home, route)), 0)
    + state.events.reduce((sum, event) => sum + (event.kind === "charter" && event.model === model ? CHARTER_HOURS : 0), 0);
}

const bySize = (one: Fleet, two: Fleet): number => modelOf(one.model).seats - modelOf(two.model).seats || one.model.localeCompare(two.model);
const change = (state: State, id: string, owned: number, rented: number, paid = 0, age = 0): Fleet[] => {
  const now = state.fleet.find(({ model }) => model === id) ?? { model: id, owned: 0, rented: 0 };
  const before = now.paid ?? now.owned * modelOf(id).price;
  const next: Fleet = { model: id, owned: now.owned + owned, rented: now.rented + rented,
    paid: owned < 0 ? (before * (now.owned + owned)) / now.owned : before + paid,
    since: owned > 0 ? ((now.since ?? 0) * now.owned + (state.month - age * 12) * owned) / (now.owned + owned) : now.since ?? 0 };
  return [...state.fleet.filter(({ model }) => model !== id), next].filter((each) => each.owned + each.rented > 0).sort(bySize);
};

export function buy(state: State, id: string, count = 1): Outcome {
  const price = priceOf(state, id) * count;
  if (state.closed) return { refused: "closed" };
  if (isOwn(id) && count > mayTake(state, id)) return { refused: "noneLeft" };
  if (state.cash < price) return { refused: "noMoney" };
  return { state: { ...state, ...taken(state, id, count), cash: state.cash - price, fleet: change(state, id, count, 0, price) } };
}

/** Buys new ones in the place of rented ones, which go back: the routes don't notice. */
export function buyOut(state: State, id: string, count: number): Outcome {
  if (state.closed) return { refused: "closed" };
  if (count < 1 || (state.fleet.find(({ model }) => model === id)?.rented ?? 0) < count) return { refused: "nothing" };
  const price = priceOf(state, id) * count;
  return state.cash < price ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - price, fleet: change(state, id, count, -count, price) } };
}

/** What idle money could do: buy rented aircraft of one model, the one that saves the most.
 *  Only those that will be sold for some years yet, and with half of the money left. */
export interface BuyOut { model: string; count: number; cost: number; saves: number; years: number }
const LASTS_YEARS = 3;
export function buyOutOf(state: State): BuyOut | null {
  const year = yearNow(state);
  const sold = new Set([...soldNow(state).filter((model) => saleOf(model).until >= year + LASTS_YEARS).map(({ id }) => id), ...state.lines.map(({ model }) => model)]);
  let best: BuyOut | null = null;
  for (const { model, rented } of state.fleet) {
    if (!sold.has(bareOf(model)) || !couldHave(cabinIn(model), year)) continue;
    const price = priceOf(state, model);
    const count = Math.min(rented, Math.floor((state.cash * 0.5) / price));
    const saves = count * leaseOf(state, model);
    if (count > 0 && saves > (best?.saves ?? 0)) best = { model, count, cost: count * price, saves, years: price / leaseOf(state, model) / 12 };
  }
  return best;
}

export function rent(state: State, id: string, count = 1): Outcome {
  const deposit = leaseOf(state, id) * DEPOSIT * count;
  if (state.closed) return { refused: "closed" };
  if (isOwn(id) && count > mayTake(state, id)) return { refused: "noneLeft" };
  if (state.cash < deposit) return { refused: "noMoney" };
  return { state: { ...state, ...taken(state, id, count), cash: state.cash - deposit, fleet: change(state, id, 0, count) } };
}

/** Buys one of the used aircraft for sale. */
export function buyUsed(home: Place, state: State, key: string): Outcome {
  const offer = usedFor(home, state).find((each) => each.key === key);
  if (state.closed) return { refused: "closed" };
  if (!offer) return { refused: "nothing" };
  if (state.cash < offer.price) return { refused: "noMoney" };
  const turn = `${key.split(".")[0]}.`;
  return { state: { ...state, cash: state.cash - offer.price, taken: [...state.taken.filter((each) => each.startsWith(turn)), key], fleet: change(state, offer.model, 1, 0, offer.price, offer.age) } };
}
export const usedFor = (home: Place, state: State): Used[] => usedNow(state, home.runway);

/** How old the airline's own aircraft of a model are, in years: all of them share one age. */
export function ageOf(state: State, id: string): number {
  const had = state.fleet.find(({ model }) => model === id);
  return had?.owned ? Math.max(0, (state.month - (had.since ?? 0)) / 12) : 0;
}
/** Times the repairs of new aircraft, its own and the rented ones of a model together. */
export function wearOf(state: State, id: string): number {
  const had = state.fleet.find(({ model }) => model === id);
  return had ? (had.owned * wearAt(ageOf(state, id)) + had.rented * wearAt(rentedAge(state, id))) / Math.max(1, had.owned + had.rented) : 1;
}
/** And with what its own mechanics save. */
const repairsOf = (state: State, id: string): number => wearOf(state, id) * (1 - repairSaves(state));
/** What repairs cost more because the aircraft are old, millions a month. */
export function agedCost(home: Place, state: State, id: string): number {
  const wear = wearOf(state, id);
  return wear <= 1 ? 0 : (state.routes.filter(({ model }) => model === id).reduce((sum, route) => sum + resultOf(home, state, route).upkeep, 0) * (1 - 1 / wear)) / 1e6;
}

/** What an owned aircraft sells for now: never more than it cost. */
export function resale(state: State, id: string): number {
  const had = state.fleet.find(({ model }) => model === id);
  const paid = had?.owned && had.paid !== undefined ? had.paid / had.owned : Infinity;
  return Math.min(modelOf(id).price * valueAt(ageOf(state, id)), paid) * RESALE;
}

/** Sells an owned aircraft or gives a rented one back. */
export function part(home: Place, state: State, id: string, how: "sell" | "return"): Outcome {
  const now = state.fleet.find(({ model }) => model === id);
  if (!now || (how === "sell" ? now.owned : now.rented) < 1) return { refused: "nothing" };
  if (busy(home, state, id) > HOURS * (countOf(state, id) - 1) + 1e-6) return { refused: "inUse" };
  return { state: { ...state, cash: state.cash + (how === "sell" ? resale(state, id) : 0), fleet: change(state, id, how === "sell" ? -1 : 0, how === "sell" ? 0 : -1) } };
}

/** Millions to put another cabin into some aircraft of a model: its own come first. In a
 *  rented one it is never dearer than giving it back and renting one with that cabin. */
export function refitPrice(state: State, id: string, code: string | null, count: number): number {
  const owned = Math.min(state.fleet.find(({ model }) => model === id)?.owned ?? 0, count);
  const next = withCabin(id, code);
  const full = refitCost(modelOf(next));
  return owned * full + (count - owned) * Math.min(full * RENTED_PART, leaseOf(state, next) * DEPOSIT);
}

/** Puts another cabin into aircraft the airline has. With all of them go their
 *  routes; when only some are changed, the others must manage those alone. */
export function refit(home: Place, state: State, id: string, code: string | null, count: number): Outcome {
  if (state.closed) return { refused: "closed" };
  const now = state.fleet.find(({ model }) => model === id);
  if (!now || (code !== null && !readCabin(code))) return { refused: "nothing" };
  const next = withCabin(id, code);
  const all = now.owned + now.rented;
  if (next === id || count > all) return { refused: "nothing" };
  const cost = refitPrice(state, id, code, count);
  if (state.cash < cost) return { refused: "noMoney" };
  const owned = Math.min(now.owned, count);
  const there = state.fleet.find(({ model }) => model === next) ?? { model: next, owned: 0, rented: 0 };
  const paidFor = (each: Fleet): number => each.paid ?? each.owned * modelOf(each.model).price;
  const each = now.owned ? paidFor(now) / now.owned : 0;
  const more = Math.max(0, modelOf(next).price - modelOf(id).price);
  const changed: Fleet = { model: next, owned: there.owned + owned, rented: there.rented + count - owned, paid: paidFor(there) + owned * (each + more),
    since: there.owned + owned ? ((there.since ?? 0) * there.owned + (now.since ?? 0) * owned) / (there.owned + owned) : 0 };
  const left: Fleet = { ...now, owned: now.owned - owned, rented: now.rented - (count - owned), paid: each * (now.owned - owned) };
  const fleet = [...state.fleet.filter((had) => had !== now && had !== there), left, changed].filter((had) => had.owned + had.rented > 0).sort(bySize);
  const routes = count === all ? state.routes.map((route) => (route.model === id ? { ...route, model: next } : route)) : state.routes;
  const events = count === all ? state.events.map((event) => (event.kind === "charter" && event.model === id ? { ...event, model: next } : event)) : state.events;
  const after = { ...state, cash: state.cash - cost, fleet, routes, events };
  return [id, next].some((model) => busy(home, after, model) > HOURS * countOf(after, model) + 1e-6) ? { refused: "inUse" } : { state: after };
}

/** Keeps a cabin under a name; the same name again changes it. */
export function saveCabin(state: State, given: string, code: string): Outcome {
  const name = cabinTitle(given);
  if (state.closed) return { refused: "closed" };
  if (!name || !readCabin(code)) return { refused: "nothing" };
  const at = state.cabins.findIndex((each) => each.name === name);
  if (at < 0 && state.cabins.length >= MOST_SAVED) return { refused: "enough" };
  return { state: { ...state, cabins: at < 0 ? [...state.cabins, { name, code }] : state.cabins.map((each, now) => (now === at ? { name, code } : each)) } };
}

export interface Trial { profit: number; flights: number; price: number; load: number; passengers: number }
/** What one aircraft with nothing else to do could earn on a route once it is known,
 *  its rent paid. A used one has an age and no rent. Millions a month. */
export function tryOut(home: Place, given: State, to: Place, id: string, from: Place = home, age?: number): Trial | null {
  const state = ordinary(given);
  if (barred(home, to, id, from)) return null;
  const model = modelOf(id);
  const full = Math.floor(HOURS / hoursOf(model, marketOf(from, to).distance));
  let best: Trial | null = null;
  for (let flights = 1; flights <= full; flights += Math.max(1, Math.floor(full / 12))) for (const price of [0.75, 0.85, 1, 1.15, 1.3, 1.45]) {
    const made = fly(from, to, marketNow(home, state, to, from, price), { model, flights, price }, 1, { ...conditionsOf(state, from.id, to.id), wear: wearAt(age ?? 0) });
    const profit = made.profit / 1e6 - (age === undefined ? leaseOf(state, id) : 0);
    if (!best || profit > best.profit) best = { profit, flights, price, load: made.load, passengers: made.passengers };
  }
  return best;
}

/** Every answer to every question about a cabin. */
const CHOICES: readonly Partial<Cabin>[] = [
  ...SHARES.map((share) => ({ share })), { beds: false, doors: undefined }, { beds: true, doors: undefined }, { beds: true, doors: true as const }, ...LEGROOM.map((legroom) => ({ legroom })),
  ...PLUS_SHARES.map((plus) => ({ plus: plus || undefined })), ...FIRST_SEATS.map((first) => ({ first: first || undefined })), ...SEATS.map((seat) => ({ seat: seat === "usual" ? undefined : seat })),
  ...([0, 1, 2, 3] as const).map((screens) => ({ screens })), { wifi: false }, { wifi: true }, ...([0, 1, 2] as const).flatMap((each) => [{ food: each }, { power: each || undefined }, { light: each || undefined }])
];
/** A cabin that is there already may earn this part less than the best, or so many millions a month. */
const SAME_ENOUGH = 0.08;
const SAME_LEAST = 0.03;
/** Millions a month: for less, nobody fits anything more. */
const WORTH_FITTING = 0.002;
/** The cabin that earns most on one route, and what it earns: from every ready one on,
 *  one thing after another is changed while that brings more. One of those the airline has is
 *  taken when it earns nearly as much: aircraft with the same cabin can share their routes. */
export function bestCabin(home: Place, state: State, to: Place, id: string, from: Place = home, had: readonly (string | null)[] = []): { code: string | null; profit: number } | null {
  const year = yearNow(state);
  const earns = (code: string | null): number => tryOut(home, state, to, withCabin(id, code), from)?.profit ?? -Infinity;
  // Only the cabin that flies there already can join in.
  const flown = routeTo(home, state, to, from);
  if (flown && bareOf(flown.model) === bareOf(id) && had.includes(cabinIn(flown.model))) { const code = cabinIn(flown.model); return { code, profit: earns(code) }; }
  const known = new Map<string, number>();
  const ends = [null, ...presetsIn(year).map(({ code }) => code)].map((start: string | null) => {
    let best = { code: start, profit: earns(start) };
    for (let more = best.profit > -Infinity; more;) {
      more = false;
      for (const choice of CHOICES) {
        const now = cabinOf(modelOf(withCabin(id, best.code)));
        const share = SHARES.reduce<number>((near, each) => (Math.abs(each - now.share) < Math.abs(near - now.share) ? each : near), 0);
        const code = codeOf({ ...now, share, ...choice });
        if (!couldHave(code, year)) continue;
        const profit = known.get(code) ?? earns(code);
        known.set(code, profit);
        if (profit > best.profit + WORTH_FITTING) { best = { code, profit }; more = true; }
      }
    }
    return best;
  });
  const best = ends.reduce((one, two) => (two.profit > one.profit ? two : one));
  if (best.profit === -Infinity) return null;
  const kept = had.map((code) => ({ code, profit: earns(code) })).sort((one, two) => two.profit - one.profit)[0];
  return kept && kept.profit >= best.profit - Math.max(SAME_LEAST, Math.abs(best.profit) * SAME_ENOUGH) ? kept : best;
}

/** The airline in ordinary times: no boom, film or dear fuel, only what is there for good. */
export const ordinary = (state: State): State => ({ ...state, strike: 0, contract: 0, sponsor: 0, sour: 0, campaigns: [], events: state.events.filter((event) => event.kind === "train") });

/** An aircraft worth having, and what fills its week in ordinary times. */
export interface Hint { model: string; profit: number; to: string[];
  /** Where it would start: home, or the second base. */
  from: string;
  /** Flights a week to each: new ones, on top of those there now. */
  flights: number[];
  now: number[];
  pays: number;
  /** What it costs until its routes are known. */
  needs: number;
  /** What it costs to start: the new routes, the rent paid first and that of the slow months. */
  start: number;
  /** That is a large part of the money in the bank. */
  risky: boolean;
  /** Cities with a signed contract that it would fly for first. */
  signed: string[] }
/** Most of the money is left for the months before the routes are known; a risky one leaves less. */
const HINT_COSTS = 0.3;
const HINT_RISK = 0.55;
/** An aircraft is worth a word when it earns back what it costs to start in so many months: one that
 *  hardly earns anything only makes bad times worse. */
const HINT_BACK = 12;
/** One that flies what a contract asks for may take as long as the contract lasts. */
const SIGNED_BACK = 24;
const SLOW_MONTHS = 3;
/** At a new base people get to know the airline slowly: what an aircraft earns there is looked at a year on. */
const soonKnown = (state: State): State => ({ ...state, trained: Math.max(state.trained, sizeOf(state)), since: state.since - 12, ...(state.third ? { third: { ...state.third, since: state.third.since - 12 } } : {}) });
/** Times what the best safe one earns before a risky one is worth a word. */
const HINT_WORTH = 1.25;
/** Flights a week a hint looks at, those it adds to a route that is flown, and tickets. */
const HINT_FLIGHTS = [3, 5, 7, 10, 14, 21];
const HINT_MORE = [2, 4, 7, 11, 14];
const HINT_PRICES = [0.8, 0.9, 1, 1.15, 1.3];
/** The airline once people know its second base as well as they ever will. */
const settled = (state: State): State => ({ ...state, trained: Math.max(state.trained, sizeOf(state)), since: Math.min(state.since, state.month - LOCAL_MONTHS), ...(state.third ? { third: { ...state.third, since: Math.min(state.third.since, state.month - LOCAL_MONTHS) } } : {}) });
/** A cabin the airline already has is kept unless another brings so many times as much: only
 *  aircraft with the same cabin can share a route. */
const HINT_OTHER = 1.15;
/** An airline with fewer aircraft is young: it hears first of what soon earns back its money, if that earns
 *  at least so large a part of the most, and of three ideas that don't fly to the same cities. */
const YOUNG = 3;
const YOUNG_PART = 0.5;
/** Up to three aircraft that would earn the most from home or the second base, each with the ready cabin that
 *  suits it, or one the airline has: it fills its week with as many flights to each city as it is worth, to
 *  new ones and to those the model flies to now. None of a sort that stands idle: that one should fly first. */
export function hints(home: Place, given: State): Hint[] {
  const state = soonKnown(ordinary(given));
  const idle = new Set(idleNow(home, state).map(({ model }) => bareOf(model)));
  const sold = soldNow(state).filter(({ id }) => !idle.has(id));
  const young = sizeOf(state) < YOUNG;
  const found = (taken: readonly string[]): Hint[] => startsOf(home, state).flatMap((from) => {
    const look = looking(home, state, from, false, taken);
    return sold.flatMap(({ id }): Hint[] => {
      const had = look(cabinsHad(state, id).map((code) => withCabin(id, code)));
      const other = look([null, ...presetsIn(yearNow(state)).map(({ code }) => code)].map((code) => withCabin(id, code)));
      const best = had && !(other && (other.signed.length > had.signed.length || (other.signed.length === had.signed.length && other.profit > had.profit * HINT_OTHER))) ? had : other;
      return best ? [best] : [];
    });
  }).sort((one, two) => two.signed.length - one.signed.length || two.profit - one.profit);
  if (young) return ideas(found);
  const all = found([]);
  // Three that differ: not the same size again from the same city.
  const picked: Hint[] = [];
  // One that takes much of the money is shown when it earns clearly more than the safe ones.
  const safe = all.find(({ risky }) => !risky)?.profit ?? 0;
  for (const each of all) if (picked.length < 3 && (!each.risky || (each.profit > safe * HINT_WORTH && !picked.some(({ risky }) => risky))) && picked.every((other) => other.from !== each.from || Math.abs(modelOf(bareOf(other.model)).seats / modelOf(bareOf(each.model)).seats - 1) > 0.12)) picked.push(each);
  return picked;
}

/** Three first steps, each to other cities and with another aircraft. */
function ideas(found: (taken: readonly string[]) => Hint[]): Hint[] {
  const picked: Hint[] = [];
  for (let at = 0; at < 3; at += 1) {
    const all = found(picked.flatMap(({ to }) => to)).filter(({ model }) => picked.every((other) => bareOf(other.model) !== bareOf(model)));
    const safe = all.filter(({ risky }) => !risky);
    const some = safe.length ? safe : picked.length ? [] : all;
    const most = Math.max(0, ...some.map(({ profit }) => profit));
    const next = some.filter(({ profit }) => profit >= most * YOUNG_PART).sort((one, two) => two.signed.length - one.signed.length || one.start / one.profit - two.start / two.profit)[0];
    if (!next) break;
    picked.push(next);
  }
  return picked;
}

/** The cabins the airline has in aircraft of a model, the most used first. */
export const cabinsHad = (state: State, id: string): (string | null)[] =>
  state.fleet.filter(({ model }) => bareOf(model) === bareOf(id)).sort((one, two) => two.owned + two.rented - one.owned - one.rented).map(({ model }) => cabinIn(model));

const startsOf = (home: Place, state: State): Place[] => [home, ...basesOf(state).map((city) => placeOf(city)!)];

/** Aircraft with nothing at all to do. */
export function idleNow(home: Place, state: State): { model: string; count: number }[] {
  return state.fleet.map(({ model, owned, rented }) => ({ model, count: Math.floor(owned + rented - busy(home, state, model) / HOURS + 1e-6) })).filter(({ count }) => count > 0);
}
/** Where one that stands idle could fly, and what that would bring: its rent is paid anyway. */
export function idleHint(home: Place, given: State, model: string): Hint | null {
  const state = soonKnown(ordinary(given));
  return startsOf(home, state).map((from) => looking(home, state, from, true)([model])).reduce((one, two) => (two && (!one || two.signed.length > one.signed.length || (two.signed.length === one.signed.length && two.profit > one.profit)) ? two : one));
}

interface Way { flights: number; hours: number; profit: number }
/** A city and what so many flights more a week would bring; `signed` are those a contract still waits for. */
interface Road { to: string; had: number; ways: Way[]; signed?: number }
/** A contract is flown unless that would lose more than this a month, millions. */
const WORST_CONTRACT = -0.3;
/** The ways to fly to a city with a contract: those with enough flights are paid for. */
function withContract(ways: Way[], { flights, sum }: { flights: number; sum: number }, way: (flights: number) => Way): Way[] {
  const all = ways.some((each) => each.flights === flights) ? ways : [...ways, way(flights)].sort((one, two) => one.flights - two.flights);
  return all.map((each) => (each.flights >= flights ? { ...each, profit: each.profit + sum } : each));
}

/** Looks at aircraft from one city: of those given, the one that would earn the most, if any would. */
function looking(home: Place, state: State, from: Place, had = false, taken: readonly string[] = []): (ids: string[]) => Hint | null {
  // A large airline needs ever more people in the office for one more aircraft.
  const has = from === home ? sizeOf(state) - aircraftAt(state) : aircraftAt(state, from.id);
  const more = staff(has + 1) - staff(has) + styleEach(state);
  const now = conditionsOf(state, from.id);
  const nowTo = (to: Place): typeof now => (state.lounges.includes(to.id) || state.outposts.includes(to.id) ? conditionsOf(state, from.id, to.id) : now);
  const open = PLACES.filter((to) => !taken.includes(to.id) && !isBack(home, state, from.id, to.id) && !routeTo(home, state, to, from));
  const markets = new Map<string, Market>();
  // Contracts that are signed and not flown yet.
  const waiting = state.contracts.filter((each) => each.until > state.month && !isFlown(each, state.routes));
  const promisedAt = (to: string, model: Model, flights: number): { flights: number; sum: number } | null => {
    const each = waiting.find(({ place, kind }) => place === to && (kind !== "business" || model.business >= BUSINESS_SEATS));
    return each ? { flights: Math.max(1, each.flights - flights), sum: each.sum } : null;
  };
  const marketTo = (to: Place): Market => { const known = markets.get(to.id) ?? marketNow(home, state, to, from); markets.set(to.id, known); return known; };
  const look = (model: Model, first: boolean): Hint => {
    const lease = had ? 0 : leaseOf(state, model.id);
    const roads: Road[] = open.filter((to) => !barred(home, to, model.id, from)).flatMap((to) => {
      const market = marketTo(to);
      const hours = hoursOf(model, market.distance);
      const ways = HINT_FLIGHTS.filter((flights) => flights * hours <= HOURS)
        .map((flights) => ({ flights, hours: hours * flights, profit: Math.max(...HINT_PRICES.map((price) => fly(from, to, market, { model, flights, price }, 1, nowTo(to)).profit)) / 1e6 - DESK - OPENING / HINT_BACK }));
      const signed = promisedAt(to.id, model, 0);
      if (signed) return [{ to: to.id, had: 0, ways: withContract(ways, signed, (flights) => ({ flights, hours: hours * flights, profit: Math.max(...HINT_PRICES.map((price) => fly(from, to, market, { model, flights, price }, 1, nowTo(to)).profit)) / 1e6 - DESK - OPENING / HINT_BACK })), signed: signed.flights }];
      return ways.some((way) => way.profit > (lease * way.hours) / HOURS) ? [{ to: to.id, had: 0, ways }] : [];
    });
    for (const route of state.routes) {
      if (startOf(home, route) !== from || route.foe || route.model !== model.id) continue;
      const hours = hoursOf(modelOf(route.model), lengthOf(home, route));
      const best = (flights: number): number => Math.max(...HINT_PRICES.map((price) => resultOf(home, state, { ...route, flights, price }, 1).profit)) / 1e6;
      const today = best(route.flights);
      const ways = HINT_MORE.filter((flights) => flights * hours <= HOURS).map((flights) => ({ flights, hours: hours * flights, profit: best(route.flights + flights) - today }));
      const signed = promisedAt(route.to, model, route.flights);
      if (signed) roads.push({ to: route.to, had: route.flights, ways: withContract(ways, signed, (flights) => ({ flights, hours: hours * flights, profit: best(route.flights + flights) - today })), signed: signed.flights });
      else if (ways.some((way) => way.profit > (lease * way.hours) / HOURS)) roads.push({ to: route.to, had: route.flights, ways });
    }
    // Hour by hour to the city where the next flights bring the most.
    const chosen = new Map<string, { flights: number; hours: number; profit: number }>();
    // What was promised comes first: a contract that isn't flown costs money and the good name.
    let free = HOURS;
    const kept: string[] = [];
    if (first) for (const { to, ways, signed } of roads) {
      const way = signed ? ways.find(({ flights }) => flights === signed) : undefined;
      if (!way || way.hours > free || way.profit < WORST_CONTRACT) continue;
      chosen.set(to, way);
      kept.push(to);
      free -= way.hours;
    }
    for (;;) {
      let best: { to: string; flights: number; hours: number; profit: number; more: number; rate: number } | null = null;
      for (const { to, ways } of roads) {
        const had = chosen.get(to) ?? { hours: 0, profit: 0 };
        for (const way of ways) {
          const more = way.hours - had.hours;
          const rate = (way.profit - had.profit) / more;
          if (more > 1e-9 && more <= free && rate > (best?.rate ?? 0)) best = { to, ...way, more, rate };
        }
      }
      if (!best) break;
      free -= best.more;
      chosen.set(best.to, best);
    }
    const fresh = [...chosen.keys()].filter((id) => !roads.find(({ to }) => to === id)!.had).length;
    return { model: model.id, from: from.id, profit: [...chosen.values()].reduce((sum, each) => sum + each.profit, 0) + (fresh * OPENING) / HINT_BACK - lease - (had ? 0 : more + newModelCost(state, model.id)), start: fresh * OPENING + lease * (DEPOSIT + SLOW_MONTHS), to: [...chosen.keys()], flights: [...chosen.values()].map(({ flights }) => flights), now: [...chosen.keys()].map((id) => roads.find(({ to }) => to === id)!.had), pays: roads.length, needs: lease * (DEPOSIT + 9), risky: lease * (DEPOSIT + 9) > state.cash * HINT_COSTS, signed: kept };
  };
  return (ids) => ids.map(modelOf).filter(({ id, runway }) => runway <= from.runway && (had || leaseOf(state, id) * (DEPOSIT + 9) <= state.cash * HINT_RISK)).flatMap((model) => (waiting.length ? [look(model, true), look(model, false)] : [look(model, false)])).filter(({ profit, start, signed }) => profit * (signed.length ? SIGNED_BACK : HINT_BACK) >= start)
    .reduce<Hint | null>((best, each) => (each.profit > 0 && (!best || each.signed.length > best.signed.length || (each.signed.length === best.signed.length && each.profit > best.profit)) ? each : best), null);
}

/** Orders aircraft early: part of the money now, the rest when they come. */
export function order(state: State, id: string, count: number): Outcome {
  if (state.closed) return { refused: "closed" };
  if (count < 1 || isOwn(id)) return { refused: "nothing" };
  if (state.orders.reduce((sum, each) => sum + each.count, 0) + count > MOST_ORDERED) return { refused: "enough" };
  const price = orderPrice(state, id, count);
  const paid = price * count * FIRST;
  if (state.cash < paid) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - paid, orders: [...state.orders, { model: id, count, price, paid, due: state.month + WAITS }] } };
}

/** What a development costs, which partners share, and what new parts and inventions add,
 *  which they don't; and how long it takes. A new version costs far less. Nothing is ready before the factory is. */
export function workOf(state: State, design: Design, made: Study): { cost: number; extra: number; months: number } {
  const again = isVersion(state, design);
  const more = newWork(state, design);
  const months = Math.round(made.months * (again ? VERSION.months : 1)) + more.months;
  return { cost: costFor(made) * (again ? VERSION.cost : 1), extra: more.cost, months: Math.max(1, months, (state.factory?.ready ?? 0) - state.month + 1) };
}

/** Starts the development of an aircraft of your own; partners pay for the rest. */
export function develop(home: Place, state: State, design: Design, part: number): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!state.factory) return { refused: "noFactory" };
  if (state.project) return { refused: "busy" };
  if (!isKnown(design, yearNow(state))) return { refused: "unfit" };
  if (tooEarly(state, design).length || powerEarly(state, design)) return { refused: "notYet" };
  const made = study(design, home.country, yearNow(state));
  if (typeof made === "string" || !(PARTS as readonly number[]).includes(part)) return { refused: "unfit" };
  if (state.lines.some(({ model }) => model === made.model.id)) return { refused: "already" };
  const { cost, extra, months } = workOf(state, design, made);
  const all = (cost * part) / 100 + extra;
  if (state.cash < all * START) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - all * START, project: { design, model: made.model.id, part, start: all * START, monthly: (all * (1 - START)) / months, since: state.month, until: state.month + months, tested: false } } };
}
/** Gives a development up. What was paid is gone. */
export const giveUp = (state: State): State => ({ ...state, project: null });

/** Lets the work rest, or goes on with it once there is money for some months. */
export function pause(state: State, on: boolean): Outcome {
  const { project } = state;
  if (state.closed) return { refused: "closed" };
  if (!project || (project.paused === true) === on) return { refused: "nothing" };
  if (!on && state.cash < project.monthly * GOES_ON) return { refused: "noMoney" };
  const { paused: _, ...going } = project;
  return { state: { ...state, project: on ? { ...going, paused: true } : going } };
}

/** Why a model can't fly there at all, if it can't. */
export function barred(home: Place, to: Place, id: string, from: Place = home): Refusal | null {
  const { range, runway } = modelOf(id);
  if (!mayFly(home.country, to.country)) return "shut";
  if (marketOf(from, to).distance > range) return "tooFar";
  return runway > Math.min(from.runway, to.runway) ? "runway" : null;
}

/** The most return flights a week the model's free aircraft could make there. */
export function most(home: Place, state: State, to: Place, id: string, from: Place = home): number {
  const free = HOURS * countOf(state, id) - busy(home, state, id, routeTo(home, state, to, from));
  return Math.max(0, Math.floor(free / hoursOf(modelOf(id), marketOf(from, to).distance) + 1e-6));
}

/** Puts an aircraft that stands idle to work as the advice says: new routes with the tickets that earn
 *  most, and more flights on those it flies now. Routes that can't be paid for are left out. */
export function fillIdle(home: Place, state: State, model: string): Outcome {
  if (state.closed) return { refused: "closed" };
  const hint = idleNow(home, state).some((each) => each.model === model) ? idleHint(home, state, model) : null;
  if (!hint) return { refused: "nothing" };
  const calm = settled(ordinary(state));
  let next = state;
  let refused: Refusal = "nothing";
  hint.to.forEach((to, at) => {
    const from = hint.from === home.id ? undefined : hint.from;
    const now = routeTo(home, next, placeOf(to)!, placeOf(hint.from)!);
    const route = { ...now, to, model, flights: (now?.flights ?? 0) + hint.flights[at]!, ...(from ? { from } : {}) };
    const earns = (price: number): number => resultOf(home, calm, { ...route, price, opened: state.month }, 1).profit;
    const price = TICKETS.reduce((best, each) => (earns(each) > earns(best) ? each : best));
    const outcome = plan(home, next, { to, model, flights: route.flights, price, ...(from ? { from } : {}) });
    // The manager still looks after a route that only got more flights.
    if (outcome.state) next = { ...outcome.state, routes: outcome.state.routes.map((each) => (now && each.to === to && each.from === from ? { ...each, mine: now.mine } : each)) };
    else refused = outcome.refused!;
  });
  return next === state ? { refused } : { state: next };
}
const TICKETS = [0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3];

/** Opens a route, or changes one already flown. */
export function plan(home: Place, state: State, route: Pick<Route, "to" | "from" | "model" | "flights" | "price">): Outcome {
  const to = placeOf(route.to);
  if (state.closed) return { refused: "closed" };
  if (!to || route.flights < 1 || (route.from ? !basesOf(state).includes(route.from) || isBack(home, state, route.from, to.id) : to.id === home.id)) return { refused: "nothing" };
  const from = startOf(home, route);
  const bar = barred(home, to, route.model, from);
  if (bar) return { refused: bar };
  if (route.flights > most(home, state, to, route.model, from)) return { refused: "noHours" };
  const now = routeTo(home, state, to, from);
  if (!now && state.cash < OPENING) return { refused: "noMoney" };
  // What the player changes by hand is the player's: the manager would only change it back.
  const next: Route = { ...now, ...route, ...(now && state.manager ? { mine: true } : {}), flights: Math.floor(route.flights), opened: now?.opened ?? state.month };
  return { state: { ...state, cash: state.cash - (now ? 0 : OPENING), routes: now ? state.routes.map((each) => (each === now ? next : each)) : [...state.routes, next] } };
}

export const drop = (state: State, to: string, from?: string): State => ({ ...state, routes: state.routes.filter((route) => route.to !== to || route.from !== from) });

/** Opens a second base, or a third: routes can start there as well as at home. */
export function openBase(home: Place, state: State, id: string): Outcome {
  const at = placeOf(id);
  if (state.closed) return { refused: "closed" };
  if (basesOf(state).length >= MOST_BASES) return { refused: "enough" };
  if (!at || at.id === home.id || at.id === state.base || !mayBase(home.country, at.country, yearNow(state))) return { refused: "nothing" };
  if (state.routes.length < BASE_ROUTES) return { refused: "tooSoon" };
  const cost = baseCost(state);
  // A small lounge it had there becomes the base's own.
  const lounged = state.outposts.includes(id) ? { lounges: [...state.lounges, id], outposts: state.outposts.filter((each) => each !== id) } : {};
  return state.cash < cost ? { refused: "noMoney" } : { state: { ...state, ...lounged, cash: state.cash - cost, ...(state.base ? { third: { city: id, since: state.month } } : { base: id, since: state.month }) } };
}
/** Tells the route manager to leave a route alone, or to look after it again. */
export function keepRoute(state: State, to: string, from: string | undefined, mine: boolean): Outcome {
  const route = state.routes.find((each) => each.to === to && each.from === from);
  if (state.closed) return { refused: "closed" };
  if (!route || (route.mine === true) === mine) return { refused: "nothing" };
  const { mine: _, ...rest } = route;
  return { state: { ...state, routes: state.routes.map((each) => (each === route ? { ...rest, ...(mine ? { mine } : {}) } : each)) } };
}

/** Closes a base, and the routes that start there. The third one becomes the second. */
export function leaveBase({ third, ...state }: State, city = state.base): State {
  const left = { ...state, lounges: state.lounges.filter((each) => each !== city), premium: state.premium.filter((each) => each !== city), terminals: state.terminals.filter((each) => each.city !== city), routes: state.routes.filter(({ from }) => !from || from !== city) };
  return city !== state.base ? left : { ...left, base: third?.city ?? null, ...(third ? { since: third.since } : {}) };
}

export const resultOf = (home: Place, state: State, route: Route, known = knownAt(state.month - route.opened)): RouteResult => {
  const to = placeOf(route.to)!;
  const from = startOf(home, route);
  const flights = route.flights * flyingPart(state, route.to, route.model);
  return fly(from, to, marketNow(home, state, to, from, route.price), { model: modelOf(route.model), flights, price: route.price }, known, { ...conditionsOf(state, from.id, to.id), wear: repairsOf(state, route.model), ...(route.service === undefined ? {} : { menu: route.service }) });
};

/** What it takes to drive a route's rival away with low tickets, millions. */
export interface Fight { months: number; cost: number; gain: number }
export function fightOf(home: Place, state: State, route: Route): Fight | null {
  const rival = route.foe && rivalOf(home.country, route.foe.rival);
  if (!route.foe || !rival) return null;
  const by = (price: number, foe: Route["foe"]): number => { const as = { ...route, foe, price }; return resultOf(home, { ...state, routes: state.routes.map((each) => (each.to === route.to && each.from === route.from ? as : each)) }, as, 1).profit / 1e6; };
  const tickets = [0.85, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5];
  const beside = Math.max(...tickets.map((price) => by(price, route.foe)));
  const alone = Math.max(...[LOW, ...tickets].map((price) => by(price, undefined)));
  const months = Math.max(1, patienceOf(rival, marketIn(startOf(home, route), placeOf(route.to)!, yearNow(state)), route.to) - route.foe.weary);
  return { months, cost: Math.max(0, months * (beside - by(LOW, route.foe))), gain: Math.max(0, alone - beside) };
}

/** Whether this is the strongest airline of the country: flying costs it less. */
export const isStrong = (home: Place, state: State, name: string): boolean => strongIn(rivalsNow(home.country, state.gone, state.month, state.began))?.name === name;

/** The airline as a rival sees it: people who come for its good name, its lounge or its
 *  partner are not there for anybody else. */
export const unnamed = (state: State): State => ({ ...state, regard: NEUTRAL, lounges: [], outposts: [], premium: [], terminals: [], campaigns: [], bought: [], partners: [], close: [], joined: {} });

/** What a route's rival earns there itself, millions a month in ordinary times: it flies the
 *  aircraft on sale that suits the route best, against the player's flights and ticket. */
export function earnsOf(home: Place, state: State, route: Route, times = strengthOf(route.foe!, state.month)): number {
  const rival = rivalOf(home.country, route.foe!.rival)!;
  const [from, to] = [startOf(home, route), placeOf(route.to)!];
  const market = worldNow(home, unnamed(ordinary(state)), to, from);
  const mine = route.flights * (modelOf(route.model).seats / 150) * Math.exp(-CHOOSES * market.thrift * (route.price - 1));
  const costs = isStrong(home, state, rival.name) ? 1 - SAVES : 1;
  const theirs = { ...market, fare: joined(market, rival, route.to).fare, rivals: market.rivals + mine };
  const profits = soldNow(state).filter(({ id }) => !barred(home, to, id, from)).map((model) => {
    const flights = (flightsOf(rival, market) * times * 150) / model.seats;
    const { income, profit } = fly(from, to, theirs, { model, flights, price: 1 });
    return (income - (income - profit) * costs) / 1e6 - (model.lease * costs * flights * hoursOf(model, market.distance)) / HOURS;
  });
  return Math.max(...profits, -99);
}

/** A rival may misjudge a route, but not come where it would lose more than this a month, millions. */
const HOPELESS = -0.1;
/** Below this a month, in millions, more flights are not worth the trouble. */
const WORTHWHILE = 0.05;
/** Earning less than this a month, in millions, is next to nothing. */
export const NOTHING = 0.01;
/** How a route's rival does there: only one that would still earn with more flights brings them. */
export function faresOf(home: Place, state: State, route: Route): Fares {
  if (earnsOf(home, state, route) < NOTHING) return "poor";
  const size = route.foe!.size ?? 1;
  return !route.foe!.deal && size < LARGEST && earnsOf(home, state, route, Math.min(LARGEST, size * GROWN)) > WORTHWHILE ? "well" : "fair";
}

/** What sharing a route brings a month more than living beside all of the rival's flights, millions. */
export function sharingOf(home: Place, state: State, route: Route): number {
  const best = (foe: Foe): number => Math.max(...[0.85, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5].map((price) => { const as = { ...route, foe, price }; return resultOf(home, { ...state, routes: state.routes.map((each) => (each.to === route.to && each.from === route.from ? as : each)) }, as, 1).profit / 1e6; }));
  return Math.max(0, best({ ...route.foe!, push: 0, size: SHARED, deal: true }) - best({ ...route.foe!, push: 0 }));
}

/** A very large airline has offices that look after other offices. */
const [HUGE, HUGE_EACH] = [40, 0.004];
const staff = (aircraft: number): number => 0.05 * aircraft + 0.0018 * aircraft ** 2 + HUGE_EACH * Math.max(0, aircraft - HUGE) ** 2;
/** The aircraft that the routes from a base keep busy, or from all of them. */
export const aircraftAt = (state: State, city?: string): number => Math.min(sizeOf(state), state.routes.reduce((sum, { from, to, model, flights }) => sum + (from && (!city || from === city) ? (flights * hoursOf(modelOf(model), marketOf(placeOf(from)!, placeOf(to)!).distance)) / HOURS : 0), 0));
export { loungeCost, loungeMonthly } from "./lounges.js";
/** What the state takes of the profit over so many millions a month: a small airline pays nothing. */
export const TAX = 0.3;
const TAX_FREE = 8;
/** Aircraft of its own wear out: for so many years an even part of what they cost is not taxed, as rent isn't. */
export const WRITTEN_OFF = 10;
export const untaxedOf = (state: Pick<State, "fleet" | "month">): number => state.fleet.reduce((sum, { model, owned, paid, since }) => sum + (owned && state.month - (since ?? 0) < WRITTEN_OFF * 12 ? (paid ?? owned * modelOf(model).price) / (WRITTEN_OFF * 12) : 0), 0);
export const taxFree = (state: Pick<State, "began" | "month" | "steps">): number => TAX_FREE * sizeThen(state) * (has(state, "taxes") ? TAX_EASE : 1);
/** Desks, managers and computers, millions a month: they grow with the airline. A second
 *  base has an office of its own, and two small ones cost less than a large one. */
export const office = (state: State): number => 0.18 + staff(sizeOf(state) - aircraftAt(state)) + basesOf(state).reduce((sum, city) => sum + staff(aircraftAt(state, city)) + baseMonthly(state, city), 0) + DESK * state.routes.length + (state.manager ? managerCost(state) : 0);
/** What one aircraft more costs the office and the name, millions a month. */
export const staffEach = (state: State): number => staff(sizeOf(state) + 1) - staff(sizeOf(state)) + styleEach(state);

/** All that broken promises have cost so far. */
const claimed = (founding: Founding, state: State): number => founding.pledges.filter((pledge) => state.judged[keyOf(pledge)] === false).reduce((sum, pledge) => sum + penaltyOf(founding, pledge), 0);

/** The rent for the time a route keeps its aircraft busy, millions a month. Aircraft that
 *  are the airline's own cost none, and those of a model share the routes evenly. */
export function rentOf(home: Place, state: State, { to, from, model, flights }: Pick<Route, "to" | "from" | "model" | "flights">): number {
  const had = state.fleet.find((each) => each.model === model);
  if (!had?.rented) return 0;
  const hours = flights * hoursOf(modelOf(model), marketOf(startOf(home, { from }), placeOf(to)!).distance);
  return (leaseOf(state, model) * (hours / HOURS) * had.rented) / (had.rented + had.owned);
}

/** The rent for time in which aircraft stand still, millions a month. */
export const idleRent = (home: Place, state: State): number => Math.max(0, state.fleet.reduce((sum, { rented, model }) => sum + rented * leaseOf(state, model), 0) - state.routes.reduce((sum, route) => sum + rentOf(home, state, route), 0)
  - state.events.reduce((sum, { kind, model }) => sum + (kind === "charter" && state.fleet.some((each) => each.model === model && each.rented) ? (leaseOf(state, model!) * CHARTER_HOURS) / HOURS : 0), 0));

/** How far ahead a warning looks, months. */
const AHEAD = 12;
/** In how many months the money runs out if nothing is changed, or null when it lasts a
 *  year. New routes become known meanwhile, and ordered aircraft must be paid. */
export function lasts(founding: Founding, home: Place, state: State): number | null {
  let next = state;
  for (let months = 1; months <= AHEAD; months += 1) {
    const { cash, month } = forecast(founding, home, next);
    const due = next.orders.filter((order) => order.due <= month).reduce((sum, order) => sum + order.price * order.count - order.paid, 0);
    if (cash < 0) return months;
    // An order that can't be paid is lost; it doesn't close the airline.
    next = { ...next, month, trained: trainedNext(next), cash: Math.max(0, cash - due), orders: next.orders.filter((order) => order.due > month), events: next.events.filter(({ until }) => until > month), project: next.project && next.project.until > month ? next.project : null };
  }
  return null;
}

/** What an airline must be able to live through: hard times and dear fuel at once, for so many months. */
export const HARD_MONTHS = 6;
/** For an airline that has grown past its savings: what a month of hard times with dear fuel would lose,
 *  how long the money would last then, and what it should have in the bank. Null when it has enough. */
export interface Thin { loss: number; months: number; keep: number }
function hardLoss(founding: Founding, home: Place, state: State): number {
  const kinds = ["slump", "dearFuel"] as const;
  const events = [...state.events.filter(({ kind }) => kind === "train" || kind === "support" || kind === "charter"), ...kinds.map((kind) => ({ kind, until: state.month + HARD_MONTHS }))];
  return Math.max(0, state.cash - forecast(founding, home, { ...state, events }).cash);
}
export function thinOf(founding: Founding, home: Place, state: State): Thin | null {
  const loss = hardLoss(founding, home, state);
  if (loss <= 0 || state.cash >= loss * HARD_MONTHS) return null;
  return { loss, months: Math.max(0, Math.floor(state.cash / loss)), keep: loss * HARD_MONTHS };
}

/** What the coming month will bring as things stand. */
export function forecast(founding: Founding, home: Place, state: State): Month {
  const results = state.routes.map((route) => resultOf(home, state, route));
  const income = results.reduce((sum, each) => sum + each.income, 0) / 1e6;
  const flying = results.reduce((sum, each) => sum + each.income - each.profit, 0) / 1e6;
  const rented = state.fleet.reduce((sum, each) => sum + each.rented * leaseOf(state, each.model), 0);
  const interest = (state.loan * rateOf(founding, state)) / 1200;
  const desk = office(state);
  const aid = stateAid(founding, state) + supportOf(state);
  const back = Math.min(state.claim, state.claim > 0 ? Math.max(0.2, claimed(founding, state) / BACK_MONTHS) : 0);
  const made = factoryNow(state, home.country);
  const makers = made.income - made.investors;
  const develop = state.project && !state.project.paused ? state.project.monthly : 0;
  const brand = brandCost(state) + loungesMonthly(home, state);
  const staffed = staffCost(state, results.reduce((sum, each) => sum + each.crew, 0) / 1e6);
  const models = varietyCost(state);
  const rush = rushCost(state);
  const shops = shopsIncome(home, state);
  const airlines = ownIncome(state);
  const earned = income + aid + makers + shops + airlines - flying - rented - desk - brand - staffed - models - rush - interest - back;
  const bonus = bonusOf(state, earned);
  const before = earned - bonus;
  // What goes into an aircraft of its own is not taxed.
  const tax = TAX * Math.max(0, before - develop - untaxedOf(state) - taxFree(state));
  const profit = before - tax;
  return { month: state.month + 1, income, sales: results.reduce((sum, each) => sum + each.sales, 0) / 1e6, flying, rent: rented, office: desk, interest, aid, back, makers, develop, brand, staff: staffed + bonus, models, rush, shops, airlines, tax, profit, cash: state.cash + profit - develop, passengers: results.reduce((sum, each) => sum + each.passengers, 0) };
}

/** What a month brings in ordinary times once every route and the airline's name are as
 *  well known as they will be. */
export const onceKnown = (founding: Founding, home: Place, state: State): number =>
  forecast(founding, home, { ...settled(ordinary(staffLater(state))), regard: nameAhead(settled(staffLater(state))), routes: state.routes.map((route) => ({ ...route, opened: Math.min(route.opened, state.month - 24) })) }).profit;

export function pass(founding: Founding, home: Place, state: State): State {
  if (state.closed || state.ask) return state;
  const month = forecast(founding, home, state);
  const red = month.cash < 0 ? state.red + 1 : 0;
  const lines = state.lines.map((line) => ({ ...line, sold: line.sold + lineNow(state, line, home.country).sold }));
  const last = red >= PATIENCE && !recovers(month);
  const halfBuilt = last && state.project ? spentOn({ ...state, month: month.month - (state.project.paused ? 1 : 0) }, state.project) * UNFINISHED : 0;
  let next: State = { ...state, lines, month: month.month, cash: month.cash + halfBuilt, claim: Math.max(0, state.claim - month.back), regard: nameNext(state), trained: trainedNext(state), owners: ownersNext(state), history: [...state.history, month], red: halfBuilt ? 0 : red, closed: last && !halfBuilt, project: halfBuilt ? null : state.project };
  const paid = factoryNow(state, home.country).investors;
  if (next.factory && paid > 0) next = { ...next, factory: { ...next.factory, owed: Math.max(0, next.factory.owed - paid) } };
  if (next.closed) return next;
  const news: News[] = [];
  const tell = (item: Omit<News, "month">): void => { news.push({ month: next.month, ...item }); };
  if (next.factory) {
    const size = next.factory.size;
    next = { ...next, factory: nextFactory(next.factory, next.month) };
    if (next.factory!.size > size) tell({ kind: "factoryBigger", count: BUILDS[next.factory!.size - 1] });
  }

  if (paid > 0 && next.factory!.owed < 0.0005) {
    tell({ kind: "paidOff" });
    next = { ...next, factory: { ...next.factory!, owed: 0 } };
  }
  if (next.factory?.ready === next.month) tell({ kind: "factoryReady" });
  if (halfBuilt) tell({ kind: "soldOff", model: state.project!.model, sum: halfBuilt });
  // With nothing left in the bank nobody goes on building an aircraft: better late than closed.
  if (next.project?.paused) next = { ...next, project: { ...next.project, until: next.project.until + 1, rested: (next.project.rested ?? 0) + 1 } };
  else if (next.project && next.cash < 0) {
    tell({ kind: "halted", model: next.project.model });
    next = { ...next, project: { ...next.project, paused: true } };
  }
  for (const school of next.schools) {
    if (school.ready === next.month) tell({ kind: "schoolReady", school: school.kind });
    for (const part of SCHOOL_PARTS) if (school[part] === next.month) tell({ kind: "schoolReady", school: school.kind, part });
  }
  if (noStrikes(next) && !noStrikes(state)) tell({ kind: "noStrikes" });
  for (const { city, ready, grows } of next.terminals) {
    if (ready === next.month) tell({ kind: "terminal", place: city });
    if (grows === next.month) tell({ kind: "terminalGrew", place: city });
  }
  next = { ...next, terminals: grownNow(next.terminals, next.month) };

  const over = next.events.filter(({ until }) => until <= next.month);
  for (const { kind, until: _, sum: __, ...about } of over) if (kind !== "weather" && kind !== "strike") tell({ kind: "over", what: kind, ...about });
  next = { ...next, events: next.events.filter((each) => !over.includes(each)) };
  if (next.month % 12 === 0) {
    // The makers show what they have at the turn of the year.
    const year = yearNow(next);
    for (const { id } of newIn(year + 1)) tell({ kind: "soonSold", model: id });
    for (const { id } of lastIn(year)) tell({ kind: "lastSold", model: id });
    for (const { id } of newIn(year)) tell({ kind: "nowSold", model: id });
    for (const what of NOVELTIES) if (SINCE[what] === year) tell({ kind: what });
    for (const what of advancesOf(year)) tell({ kind: what });
    const names = enginesIn(year).filter(({ id }) => !enginesIn(year - 1).some((had) => had.id === id)).map(({ name }) => name);
    if (names.length && year < TODAY) tell({ kind: "engines", names: names.join(", ") });
    if (cheapFrom(home.country) === year) tell({ kind: "cheapCome" });
    if (year === UNION_FROM && UNION.includes(home.country)) tell({ kind: "marketOpen" });
    const dearer = fuelIn(year) / fuelIn(year - 1) - 1;
    if (Math.abs(dearer) >= TALKED) tell({ kind: dearer > 0 ? "fuelUp" : "fuelDown", count: Math.round(Math.abs(dearer) * 100) });
  }
  for (const { model, owned, since = 0 } of next.fleet) for (const years of owned ? TOLD : []) {
    const old = next.month - since - years * 12;
    if (old >= 0 && old < 1) tell({ kind: "aged", model, count: years });
  }
  next = deliver(next, tell);
  next = build(home, next, tell);
  next = judge(founding, home, next, tell);
  next = aim(founding, home, next, tell);
  const said: Omit<News, "month">[] = [];
  next = compete(home, next, (item) => { said.push(item); });
  // Of an airline that went bankrupt nothing else is told, and what it asked for is forgotten.
  const broke = said.flatMap(({ kind, rival }) => (kind === "bankrupt" && rival ? [rival] : []));
  for (const item of said) if (item.kind === "bankrupt" || !item.rival || !broke.includes(item.rival)) tell(item);
  if (next.ask?.rival && broke.includes(next.ask.rival)) next = { ...next, ask: null };
  next = advertised(home, next, tell);
  next = partnersNow(next, tell);
  for (const zone of next.partners) if (!next.close.includes(zone) && next.joined[zone] === next.month - CLOSE_AFTER) tell({ kind: "partnerCloser", zone });
  const wants = PARTNER_NAME[next.partners.length];
  if (wants !== undefined && next.routes.length >= PARTNER_ROUTES && state.regard < wants && next.regard >= wants) tell({ kind: "partnerReady" });
  next = work(home, next, tell);
  const event = happen(home, next);
  if (event) {
    next = { ...next, events: [...next.events, event] };
    const { until: _, ...about } = event;
    tell(about);
  }
  const crew = next.routes.reduce((sum, route) => sum + resultOf(home, next, route).crew, 0) / 1e6;
  const offered = next.ask ? null : offer(next, (model) => HOURS * countOf(next, model) - busy(home, next, model));
  if (offered) next = { ...next, offered: [...next.offered, offered.kind as Offer] };
  const ask = next.ask ?? offered ?? question(next, crew);
  return openMore(home, { ...next, ask, crews: ask?.kind === "pay" ? next.month : next.crews, news: [...next.news, ...news].slice(-NEWS) });
}

type Tell = (item: Omit<News, "month">) => void;

/** Contracts and what was reached, at the end of a month. */
function work(home: Place, state: State, tell: Tell): State {
  const { month } = state;
  let { regard, finished } = state;
  const contracts = state.contracts.flatMap((each): Signed[] => {
    const about = { place: each.place, contract: each.kind };
    const flown = isFlown(each, state.routes);
    if (month >= each.until && flown) {
      tell({ kind: "contractDone", ...about });
      regard = Math.min(100, regard + CONTRACT_NAME.done);
      finished += 1;
      return [];
    }
    if (flown) return [{ ...each, missed: 0 }];
    if (month - each.since < BEGIN_MONTHS) return [each];
    const missed = each.missed + 1;
    if (missed > MISSED_MOST || month >= each.until) {
      tell({ kind: "contractLost", ...about });
      regard = Math.max(0, regard - CONTRACT_NAME.lost);
      return [];
    }
    if (missed === 1) tell({ kind: "contractLate", ...about, count: MISSED_MOST });
    return [{ ...each, missed }];
  });
  let next: State = { ...state, contracts, regard, finished, tenders: state.tenders.filter(({ until }) => until > month) };
  if (month % OFFER_MONTHS === 0) {
    const offers = offersNow(home, next);
    for (const { place, kind } of offers) tell({ kind: "tender", place, contract: kind });
    next = { ...next, tenders: [...next.tenders, ...offers] };
  }
  const marks = newMarks(home, next);
  for (const { id } of marks) tell({ kind: "mark", mark: id });
  return marks.length ? { ...next, marks: [...next.marks, ...marks.map(({ id }) => id)] } : next;
}

/** Opens what the airline has come far enough for. The first offers are there as soon as it may have them. */
export function openMore(home: Place, state: State): State {
  const next = grown(home, state);
  return next === state ? state : { ...next, news: next.news.slice(-NEWS), tenders: [...next.tenders, ...offersNow(home, next)] };
}
/** Whether the aircraft there are have time for all flights of a contract. */
export const hasTimeFor = (home: Place, state: State, { place, kind, flights }: Offered): boolean => {
  const to = placeOf(place)!;
  return state.fleet.some(({ model }) => (kind !== "business" || modelOf(model).business >= BUSINESS_SEATS) && !barred(home, to, model) && most(home, state, to, model) >= flights);
};
/** Signs a contract that is offered. */
export function sign(state: State, place: string): Outcome {
  const offer = state.tenders.find((each) => each.place === place);
  if (state.closed) return { refused: "closed" };
  if (!offer) return { refused: "nothing" };
  if (state.contracts.length >= MOST_CONTRACTS) return { refused: "enough" };
  return { state: { ...state, tenders: state.tenders.filter((each) => each !== offer), contracts: [...state.contracts, { ...offer, since: state.month, missed: 0, until: state.month + CONTRACT_LASTS[offer.kind] }] } };
}

/** The sort of flights a route is, for the groups that take all of a sort. */
export function sortOfRoute(home: Place, { to, from, model }: Pick<Route, "to" | "from" | "model">): Flight {
  const [start, end] = [from ? placeOf(from)! : home, placeOf(to)!];
  return flightOf(start.country, end.country, distance(start, end) / modelOf(model).speed + 0.5);
}
/** The group a route is in: its service plan, or null for none. */
export const groupOf = (home: Place, state: Pick<State, "service">, route: Route): string | null => planOf(state.service, sortOfRoute(home, route), route.service)?.name ?? null;

/** Two groups to begin with: short simple flights, and those abroad where people get more. */
export function startGroups(home: Place, state: State, [local, far]: readonly [string, string]): Outcome {
  if (state.service.plans.length || local === far) return { refused: "already" };
  let next = savePlan(state, local, readyMenus("usual"));
  if (next.state) next = savePlan(next.state, far, readyMenus("far"));
  for (const flight of FLIGHTS) if (next.state) next = usePlan(home, next.state, flight, flight === "home" ? local : far);
  return next;
}

/** Keeps a service plan: one with the same name is changed. With `was` that one gets the new name. */
export function savePlan(state: State, title: string, value: unknown, was?: string): Outcome {
  const name = planName(title);
  const menus = soundMenus(value);
  if (state.closed) return { refused: "closed" };
  if (!name || !menus) return { refused: "nothing" };
  const { plans } = state.service;
  const had = plans.some((each) => each.name === name);
  if (was !== undefined && was !== name) {
    if (had) return { refused: "already" };
    if (!plans.some((each) => each.name === was)) return { refused: "nothing" };
    const { use } = state.service;
    return { state: { ...state, routes: state.routes.map((route) => (route.service === was ? { ...route, service: name } : route)),
      service: { plans: plans.map((each) => (each.name === was ? { name, menus } : each)), use: Object.fromEntries(FLIGHTS.map((flight) => [flight, use[flight] === was ? name : use[flight]])) as Service["use"] } } };
  }
  if (!had && plans.length >= MOST_PLANS) return { refused: "enough" };
  return { state: { ...state, service: { ...state.service, plans: had ? plans.map((each) => (each.name === name ? { name, menus } : each)) : [...plans, { name, menus }] } } };
}
/** Forgets a plan, everywhere it is used. */
export function dropPlan(state: State, name: string): Outcome {
  const { plans, use } = state.service;
  if (!plans.some((each) => each.name === name)) return { refused: "nothing" };
  return { state: { ...state, service: { plans: plans.filter((each) => each.name !== name), use: Object.fromEntries(FLIGHTS.map((flight) => [flight, use[flight] === name ? null : use[flight]])) as Service["use"] },
    routes: state.routes.map((route) => { if (route.service !== name) return route; const { service: _, ...rest } = route; return rest; }) } };
}
/** Uses a plan on all flights of a sort, those that had their own too; null is none. */
export function usePlan(home: Place, state: State, flight: Flight, name: string | null): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!FLIGHTS.includes(flight) || (name !== null && !state.service.plans.some((each) => each.name === name))) return { refused: "nothing" };
  return { state: { ...state, service: { ...state.service, use: { ...state.service.use, [flight]: name } },
    routes: name === null ? state.routes : state.routes.map((route) => { if (route.service === undefined || sortOfRoute(home, route) !== flight) return route; const { service: _, ...rest } = route; return rest; }) } };
}
/** Gives a route a plan of its own; undefined goes back to the one for such flights. */
export function routePlan(state: State, to: string, from: string | undefined, name: string | null | undefined): Outcome {
  if (state.closed) return { refused: "closed" };
  const route = state.routes.find((each) => each.to === to && each.from === from);
  if (!route || (typeof name === "string" && !state.service.plans.some((each) => each.name === name))) return { refused: "nothing" };
  const { service: _, ...rest } = route;
  return { state: { ...state, routes: state.routes.map((each) => (each === route ? { ...rest, ...(name === undefined ? {} : { service: name }) } : each)) } };
}

/** How much more, or less, the airline does for its name. */
export function setStyle(state: State, kind: StyleKind, level: number): Outcome {
  if (state.closed) return { refused: "closed" };
  return isStyle(kind) && (LEVELS as readonly number[]).includes(level) ? { state: { ...state, style: { ...state.style, [kind]: level } } } : { refused: "nothing" };
}
/** Opens a lounge at home, at a base or in a city it flies to, makes it a premium one, or closes it. */
export function lounge(home: Place, state: State, city: string, open: boolean, premium = false): Outcome {
  if (state.closed) return { refused: "closed" };
  const had = loungesOf(state).includes(city);
  const without = (cities: string[]): string[] => cities.filter((each) => each !== city);
  if (!open) return had ? { state: { ...state, lounges: without(state.lounges), outposts: without(state.outposts), premium: without(state.premium) } } : { refused: "nothing" };
  if (had && (!premium || isPremium(state, city))) return { refused: "nothing" };
  const large = isLarge(home, state, city);
  if (!had && !large && !state.routes.some(({ to }) => to === city)) return { refused: "nothing" };
  const cost = had ? upgradeCost(home, state, city) : costOfLounge(home, state, city, premium);
  if (state.cash < cost) return { refused: "noMoney" };
  const place = had ? {} : large ? { lounges: [...state.lounges, city] } : { outposts: [...state.outposts, city] };
  return { state: { ...state, cash: state.cash - cost, ...place, ...(premium ? { premium: [...state.premium, city] } : {}) } };
}
/** Starts to build a terminal of its own at home or at a base. */
export function buildTerminal(home: Place, state: State, city: string, size: Size = "large"): Outcome {
  if (state.closed) return { refused: "closed" };
  if ((city !== home.id && !basesOf(state).includes(city)) || state.terminals.some((each) => each.city === city)) return { refused: "nothing" };
  const paid = terminalCost(state, size);
  return state.cash < paid ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - paid, terminals: [...state.terminals, { city, ready: state.month + TERMINALS[size].months, paid, ...(size === "small" ? { small: true } : {}) }] } };
}
/** Opens shops in one that stands, or begins to make a small one large. */
export function addToTerminal(state: State, city: string, what: "shops" | "large"): Outcome {
  if (state.closed) return { refused: "closed" };
  const had = state.terminals.find((each) => each.city === city && each.ready <= state.month);
  if (!had || (what === "shops" ? had.shops : !had.small || had.grows !== undefined)) return { refused: "nothing" };
  // While the other half is built, its shops are made for the large one.
  const paid = what === "large" ? growCost(state, had) : shopsCost(state, had.grows === undefined ? sizeOfTerminal(had) : "large");
  if (state.cash < paid) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - paid, terminals: state.terminals.map((each) => (each === had ? { ...each, paid: each.paid + paid, ...(what === "shops" ? { shops: true } : { grows: state.month + GROW_MONTHS }) } : each)) } };
}
/** Adds to a school that is open. */
export function addToSchool(state: State, kind: SchoolKind, part: SchoolPart): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!schoolOpen(state, kind) || state.schools.some((each) => each.kind === kind && each[part] !== undefined)) return { refused: "nothing" };
  const cost = partCost(state, kind, part);
  return state.cash < cost ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - cost, schools: state.schools.map((each) => (each.kind === kind ? { ...each, [part]: state.month + PART_MONTHS[part] } : each)) } };
}
/** Builds a school for crews, or closes it. */
export function openSchool(state: State, kind: SchoolKind, open: boolean): Outcome {
  if (state.closed) return { refused: "closed" };
  if (state.schools.some((each) => each.kind === kind) === open) return { refused: "nothing" };
  if (!open) return { state: { ...state, schools: state.schools.filter((each) => each.kind !== kind) } };
  const cost = schoolCost(state, kind);
  return state.cash < cost ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - cost, schools: [...state.schools, { kind, ready: state.month + SCHOOL_MONTHS[kind] }] } };
}
/** What the crews' shares are worth: to take them back the company buys them, and to give less it buys what is too much. */
export const ownersBack = (state: State, country: string, level: 0 | 1 | 2): number => Math.max(0, worth(state, country)) * Math.max(0, ownedPart(state) - (level ? OWNERS_PART[level] : 0));
/** Gives crews a part of the company. Taking all of it back hurts them, and the airline's name. */
export function setOwners(state: State, country: string, level: 0 | 1 | 2): Outcome {
  if (state.closed) return { refused: "closed" };
  if ((state.owners?.level ?? 0) === level) return { refused: "nothing" };
  const cost = ownersBack(state, country, level);
  if (cost > 0 && state.cash < cost) return { refused: "noMoney" };
  if (level) return { state: { ...state, cash: state.cash - cost, owners: { ...state.owners, level, part: Math.min(ownedPart(state), OWNERS_PART[level]) } } };
  return { state: { ...state, cash: state.cash - cost, owners: null, sour: Math.max(state.sour, state.month + SOUR_MONTHS), regard: Math.max(0, state.regard - takenBack(state)) } };
}
/** Gives crews a part of the profit or a seat on the board, or ends it: that hurts the airline's name. */
export function setExtra(state: State, extra: OwnerExtra, on: boolean): Outcome {
  if (state.closed) return { refused: "closed" };
  const { owners } = state;
  if (!owners || Boolean(owners[extra]) === on || (on && extra === "seat" && owners.part < SEAT_FROM - 1e-9)) return { refused: "nothing" };
  if (on) return { state: { ...state, owners: { ...owners, [extra]: true } } };
  const { [extra]: _, ...rest } = owners;
  return { state: { ...state, owners: rest, regard: Math.max(0, state.regard - EXTRA_BACK[extra]) } };
}
/** The airlines that can be bought now, and for how much. */
export function forSale(founding: Founding, home: Place, state: State): { rival: Rival; cost: number; strong: boolean; /** Millions a month in the end, joined to this airline. */ brings: number; /** And under its own name. */ earns: number }[] {
  const now = onceKnown(founding, home, state);
  return rivalsNow(home.country, state.gone, state.month, state.began).map((rival) => {
    const strong = isStrong(home, state, rival.name);
    const [brings, earns] = [{}, { own: ownMonth(rival.kind, strong) }].map((way) => onceKnown(founding, home, { ...state, bought: [...state.bought, { name: rival.name, paid: 0, ...way }], routes: withoutRival(state, rival.name) }) - now) as [number, number];
    return { rival, strong, brings, earns, cost: rivalCost(state, rival, strong, brings) };
  });
}
/** What spare money could do, and in how many years it comes back. */
export interface Use { kind: "base" | "terminal" | "shops" | "takeOver" | "lounge" | "partner" | "closer" | "school" | "buyOut";
  /** The city, the airline, the part of the world or the aircraft. */
  what: string; count?: number; /** A small terminal. */ small?: boolean; /** What to add to a school. */ part?: SchoolPart; cost: number;
  /** Millions a month once people know it. */
  brings: number; years: number;
  /** For a base: what its first five routes cost to start, on top. */
  start?: number;
  /** Millions to save first, so that enough is left for hard times; 0 when it can be done now. */
  short: number }
/** The best of the largest cities where the next base may be, and what its five best routes would bring. */
const LOOKED_AT = 10;
const bases = new Map<string, { at: Place; gain: number; start: number } | null>();
export function bestBase(home: Place, state: Pick<State, "began" | "month" | "base">): { at: Place; gain: number; start: number } | null {
  const year = Math.min(yearNow(state), TODAY);
  const key = `${home.id} ${state.base} ${year}`;
  let best = bases.get(key);
  if (best === undefined) {
    best = PLACES.filter((at) => at.id !== home.id && at.id !== state.base && mayBase(home.country, at.country, year)).sort((one, two) => two.travellers - one.travellers || two.people - one.people).slice(0, LOOKED_AT)
      .map((at) => ({ at, ...bestRoutes(at, year, at.country === home.country ? 1 : ABROAD) })).sort((one, two) => two.gain - one.gain)[0] ?? null;
    bases.set(key, best);
  }
  return best;
}
/** All of them, the quickest to pay back first. What takes longer than an aircraft lives is left out. */
const LONGEST = 20;
/** Buying aircraft pays back slowly: it waits while something quicker can be saved for in so many months. */
const WORTH_WAITING = 24;
/** What spare money could do today, of all that is open to the airline. Millions a month: less is no news for anybody. */
const LEAST = 0.1;
/** Whatever it is spent on, so many months of rent and office work stay in the bank. */
const LEFT_MONTHS = 2;
export function usesOf(founding: Founding, home: Place, state: State): Use[] {
  if (state.closed) return [];
  const now = onceKnown(founding, home, state);
  const more = (change: Partial<State>): number => onceKnown(founding, home, { ...state, ...change }) - now;
  const coming = forecast(founding, home, state);
  // Rent and the office are paid even when nobody flies.
  const keep = Math.max(hardLoss(founding, home, state) * HARD_MONTHS, (coming.rent + coming.office) * LEFT_MONTHS);
  const uses: Omit<Use, "years" | "short">[] = [];
  const second = basesOf(state).length >= MOST_BASES || !has(state, state.base ? "third" : "base") || state.routes.length < BASE_ROUTES ? null : bestBase(home, state);
  if (second) {
    // Five routes need about as many aircraft, and an office.
    const gain = second.gain - BASE_MONTHLY - 5 * BASE_EACH - staff(5);
    uses.push({ kind: "base", what: second.at.id, cost: baseCost(state), start: second.start, brings: gain * (now > taxFree(state) ? 1 - TAX : 1) });
  }
  for (const city of [home.id, ...basesOf(state)]) {
    const terminal = state.terminals.find((each) => each.city === city);
    if (has(state, "terminal") && !terminal) {
      const [small, large] = (["small", "large"] as const).map((size) => ({ kind: "terminal" as const, what: city, small: size === "small", cost: terminalCost(state, size), brings: more({ terminals: [...state.terminals, { city, ready: 0, paid: 0, ...(size === "small" ? { small: true } : {}) }] }) })) as [Omit<Use, "years" | "short">, Omit<Use, "years" | "short">];
      // The large one unless only the small one can be paid.
      uses.push(large.brings < LEAST || large.cost > state.cash && small.cost <= state.cash ? small : large);
    }
    if (terminal && !terminal.shops && terminal.ready <= state.month) uses.push({ kind: "shops", what: city, cost: shopsCost(state, terminal.grows === undefined ? sizeOfTerminal(terminal) : "large"), brings: more({ terminals: state.terminals.map((each) => (each === terminal ? { ...each, shops: true } : each)) }) });
    if (has(state, "lounge") && !state.lounges.includes(city)) uses.push({ kind: "lounge", what: city, cost: loungeCost(state, city), brings: more({ lounges: [...state.lounges, city] }) });
  }
  if (has(state, "schools")) for (const kind of SCHOOLS) if (!state.schools.some((each) => each.kind === kind)) uses.push({ kind: "school", what: kind, cost: schoolCost(state, kind), brings: more({ schools: [...state.schools, { kind, ready: 0 }] }) });
  for (const { kind, ...had } of state.schools) if (schoolOpen(state, kind)) for (const part of SCHOOL_PARTS) if (had[part] === undefined) uses.push({ kind: "school", what: kind, part, cost: partCost(state, kind, part), brings: more({ schools: state.schools.map((each) => (each.kind === kind ? { ...each, [part]: 0 } : each)) }) });
  const rivals = has(state, "takeOver") && state.bought.length < MOST_BOUGHT ? forSale(founding, home, state) : [];
  for (const { rival, cost, brings, earns } of rivals) if (rivals.length > 1 || heirOf(home.country, state.gone, rival, state.began)) uses.push({ kind: "takeOver", what: rival.name, cost, brings: Math.max(brings, earns) });
  if (has(state, state.partners.length ? "alliance" : "partner") && [null, "noMoney"].includes(partnerBar(state))) for (const zone of ZONES) if (!state.partners.includes(zone)) uses.push({ kind: "partner", what: zone, cost: DEALS.usual.cost, brings: more({ partners: [...state.partners, zone] }) });
  for (const zone of state.partners) if (!state.close.includes(zone) && !closeIn(state, zone)) uses.push({ kind: "closer", what: zone, cost: DEALS.close.cost, brings: more({ close: [...state.close, zone] }) });
  const own = buyOutOf(state);
  if (own) uses.push({ kind: "buyOut", what: own.model, count: own.count, cost: own.cost, brings: more({ fleet: change(state, own.model, own.count, -own.count, own.cost) }) });
  const all = uses.filter(({ cost, brings }) => brings >= LEAST && cost / brings / 12 <= LONGEST)
    .map((use) => ({ ...use, years: (use.cost + (use.start ?? 0)) / use.brings / 12, short: Math.max(0, use.cost + (use.start ?? 0) + keep - state.cash) })).sort((one, two) => one.years - two.years);
  const saving = all.some(({ kind, short }) => kind !== "buyOut" && short > 0 && short <= Math.max(0, now) * WORTH_WAITING);
  return saving ? all.filter(({ kind }) => kind !== "buyOut") : all;
}
/** Buys another airline of the country: it leaves every route, and its passengers fly with this
 *  one, or it flies on elsewhere under its own name and pays what it earns. After a year or two a new airline takes its place. */
export function takeOver(founding: Founding, home: Place, state: State, name: string, own = false): Outcome {
  if (state.closed) return { refused: "closed" };
  const all = forSale(founding, home, state);
  const offer = all.find(({ rival }) => rival.name === name);
  if (!offer) return { refused: "nothing" };
  const heir = heirOf(home.country, state.gone, offer.rival, state.began);
  // The last one can't be bought when nobody would take its place.
  if (state.bought.length >= MOST_BOUGHT || (!heir && all.length < 2)) return { refused: "enough" };
  if (state.cash < offer.cost) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - offer.cost, bought: [...state.bought, { name, paid: offer.cost, ...(own ? { own: ownMonth(offer.rival.kind, offer.strong) } : {}) }], gone: { ...state.gone, [name]: heir ? { heir: heir.name, from: reborn(state) } : { heir: name, from: state.month + NEVER } },
    routes: withoutRival(state, name), ask: state.ask?.kind === "share" && state.ask.rival === name ? null : state.ask } };
}
/** One that flies under its own name joins this airline, or is sold to owners abroad and another may be bought. */
export function settleBought(state: State, name: string, then: "join" | "sell"): Outcome {
  if (state.closed) return { refused: "closed" };
  const one = state.bought.find((each) => each.name === name && each.own);
  if (!one) return { refused: "nothing" };
  if (then === "sell") return { state: { ...state, cash: state.cash + sellsFor(one), bought: state.bought.filter((each) => each !== one) } };
  if (state.cash < joinCost(one)) return { refused: "noMoney" };
  return { state: { ...state, cash: state.cash - joinCost(one), bought: state.bought.map((each) => (each === one ? { name, paid: one.paid } : each)) } };
}
/** Months: no airline lasts so long. */
const NEVER = 12_000;
/** The month in which a new airline takes the place of one that is gone. */
const reborn = ({ seed, month }: State): number => month + REBORN[0] + Math.floor(chance(seed, month, 13) * (REBORN[1] - REBORN[0] + 1));
/** The routes once a rival has left all of them. */
export const withoutRival = ({ routes, month }: State, name: string): Route[] => routes.map((route) => (route.foe?.rival === name ? { ...route, foe: undefined, safe: month + PEACE } : route));

/** What a campaign costs there, and what still keeps the airline from it. */
export const campaignFor = (home: Place, state: State, where: Where, kind: CampaignKind): { cost: number; bar: Refusal | null } => {
  const routes = routesTo(home.country, state.routes, where, placeOf);
  const cost = campaignCost(state, kind, routes.reduce((sum, route) => sum + resultOf(home, state, route).income, 0) / 1e6);
  const bar = state.closed ? "closed" : !routes.length ? "fewRoutes" : campaignAt(state, where) ? "nothing" : state.campaigns.filter((each) => runs(state.month, each)).length >= MOST_CAMPAIGNS ? "enough" : state.cash < cost ? "noMoney" : null;
  return { cost, bar };
};
export function campaign(home: Place, state: State, where: Where, kind: CampaignKind): Outcome {
  const { cost, bar } = campaignFor(home, state, where, kind);
  return bar ? { refused: bar } : { state: { ...state, cash: state.cash - cost, campaigns: [...state.campaigns, { where, kind, until: state.month + CAMPAIGN[kind].months }] } };
}
/** What a campaign there brings in all its months as the airline flies now, in millions, before its price. */
export function campaignBrings(founding: Founding, home: Place, state: State, where: Where, kind: CampaignKind): number {
  const others = state.campaigns.filter((each) => each.where !== where);
  const { months } = CAMPAIGN[kind];
  return (forecast(founding, home, { ...state, campaigns: [...others, { where, kind, until: state.month + months }] }).profit - forecast(founding, home, { ...state, campaigns: others }).profit) * months;
}
/** A month of adverts: new routes there are known twice as fast. Long after one has ended there may be another. */
function advertised(home: Place, state: State, tell: (item: Omit<News, "month">) => void): State {
  if (!state.campaigns.length) return state;
  for (const { where, until } of state.campaigns) if (until === state.month) tell({ kind: "advertOver", where });
  const on = state.campaigns.filter((each) => runs(state.month - 1, each)).map(({ where }) => where);
  return { ...state, campaigns: state.campaigns.filter(({ until }) => until + TIRED > state.month),
    routes: on.length ? state.routes.map((route) => (state.month - route.opened > 0 && state.month - route.opened < KNOWN && on.includes(whereTo(home.country, placeOf(route.to)!)) ? { ...route, opened: route.opened - 1 } : route)) : state.routes };
}

/** What still keeps an airline from being a partner, if anything. */
export function partnerBar(state: State): Refusal | null {
  if (state.partners.length >= MOST_PARTNERS) return "enough";
  if (state.routes.length < PARTNER_ROUTES) return "fewRoutes";
  if (state.regard < PARTNER_NAME[state.partners.length]!) return "unknown";
  return state.cash < DEALS.usual.cost ? "noMoney" : null;
}
/** Flies together with an airline from another part of the world, or stops. */
export function partner(state: State, zone: Zone, join: boolean): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!isZone(zone) || state.partners.includes(zone) === join) return { refused: "nothing" };
  if (!join) return { state: parted(state, zone) };
  const bar = partnerBar(state);
  return bar ? { refused: bar } : { state: { ...state, cash: state.cash - DEALS.usual.cost, partners: [...state.partners, zone], joined: { ...state.joined, [zone]: state.month } } };
}
/** Plans its flights together with a partner it has had for a while. */
export function closer(state: State, zone: Zone): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!state.partners.includes(zone) || state.close.includes(zone) || closeIn(state, zone)) return { refused: "nothing" };
  return state.cash < DEALS.close.cost ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - DEALS.close.cost, close: [...state.close, zone] } };
}
function parted(state: State, zone: Zone): State {
  const { [zone]: _, ...joined } = state.joined;
  return { ...state, partners: state.partners.filter((each) => each !== zone), close: state.close.filter((each) => each !== zone), joined };
}
/** The last partner leaves an airline whose name has got worse. */
function partnersNow(state: State, tell: Tell): State {
  const last = state.partners.at(-1);
  if (!last || state.regard >= PARTNER_NAME[state.partners.length - 1]! - PARTNER_SLACK) return state;
  tell({ kind: "partnerLeft", zone: last });
  return parted(state, last);
}

const LATE = 0.2;
/** Aircraft ordered early come, if the rest can be paid. */
function deliver(state: State, tell: Tell): State {
  let next = { ...state, orders: [] as Order[] };
  state.orders.forEach((each, at) => {
    if (each.due > state.month) { next.orders.push(each); return; }
    if (!each.late && chance(state.seed, state.month, 40 + at) < LATE) {
      const months = 2 + Math.floor(chance(state.seed, state.month, 60 + at) * 3);
      next.orders.push({ ...each, due: state.month + months, late: true });
      tell({ kind: "late", model: each.model, count: months });
      return;
    }
    const rest = each.price - each.paid / each.count;
    const count = Math.min(each.count, Math.max(0, Math.floor(next.cash / rest + 1e-9)));
    if (count) {
      next = { ...next, cash: next.cash - rest * count, fleet: change(next, each.model, count, 0, each.price * count) };
      tell({ kind: "delivered", model: each.model, count });
    }
    if (count < each.count) tell({ kind: "unpaid", model: each.model, count: each.count - count, sum: (each.paid / each.count) * (each.count - count) });
  });
  return next;
}

/** An aircraft of your own is tested half-way, and goes on sale when it is done. */
function build(home: Place, state: State, tell: Tell): State {
  const { project, month } = state;
  if (!project) return state;
  const made = study(project.design, home.country);
  if (typeof made === "string") return state;
  if (!project.tested && builtOf(state, project) >= 0.5) {
    const months = setback(state, project, made.risky);
    if (months) tell({ kind: "setback", model: project.model, count: months, sum: months * project.monthly });
    return { ...state, project: { ...project, tested: true, until: project.until + months } };
  }
  if (month < project.until) return state;
  tell({ kind: "finished", model: project.model });
  return { ...state, project: null, factory: state.factory && learned(state.factory, project.design), lines: [...state.lines, { design: project.design, model: project.model, part: project.part, since: month, unit: made.unit, sold: 0 }] };
}

/** Looks at the promises whose year is over. */
function judge(founding: Founding, home: Place, state: State, tell: Tell): State {
  let next = state;
  for (const pledge of founding.pledges) {
    const key = keyOf(pledge);
    if (key in next.judged || next.month < pledge.year * 12) continue;
    const { now, of } = progress(home, next, pledge);
    const kept = now >= of;
    const sum = kept ? rewardOf(founding, next) : penaltyOf(founding, pledge);
    next = { ...next, judged: { ...next.judged, [key]: kept }, cash: next.cash + (kept ? sum : 0), claim: next.claim + (kept ? 0 : sum), regard: Math.max(0, next.regard - (kept ? 0 : HURT.broken)) };
    tell({ kind: kept ? "kept" : "broken", pledge, sum });
  }
  return next;
}

/** Looks at the goal it chose, and at a turn of the year asks for the next one. */
function aim(founding: Founding, home: Place, state: State, tell: Tell): State {
  const goal = openGoal(state);
  let next = state;
  if (goal) {
    const { now, of } = progress(home, state, goal, true);
    const kept = now >= of;
    if (!kept && state.month < goal.year * 12) return state;
    next = { ...state, goals: state.goals.map((each) => (each === goal ? { ...goal, kept } : each)) };
    tell({ kind: kept ? "reached" : "missed", pledge: { kind: goal.kind, count: goal.count, year: goal.year }, count: keepsOf(founding, next) - keepsOf(founding, state) });
  }
  if (!readyForGoal(next)) return next;
  // Every route as well known as it will be: what is opened already is no step up.
  const usual = forecast(founding, home, { ...settled(ordinary(next)), routes: next.routes.map((route) => ({ ...route, opened: Math.min(route.opened, next.month - 24) })) });
  const goals = goalsFor(home, next, (each) => progress(home, next, each).now, usual);
  return goals.length ? { ...next, ask: { kind: "goal", sum: 0, goals } } : next;
}

/** How long crews are unhappy when they don't get more pay. */
export const sourMonths = ({ owners }: Pick<State, "owners">): number => Math.round(SOUR_MONTHS * (owners?.seat ? SEAT_CALMS : 1));
/** What each answer to the crews costs, millions: more pay every month for good, or half a
 *  month's flights now and fewer passengers for a while. */
export function payWays(home: Place, state: State): { pay: number; strike: number; sour: number } {
  const profit = (as: State): number => as.routes.reduce((sum, route) => sum + resultOf(home, as, route).profit, 0) / 1e6;
  const now = profit({ ...state, strike: 0, sour: 0 });
  return { pay: state.ask?.sum ?? 0, strike: noStrikes(state) ? 0 : Math.max(0, now - profit({ ...state, strike: state.month + 1, sour: 0 })), sour: Math.max(0, now - profit({ ...state, strike: 0, sour: state.month + 1 })) };
}

/** Rivals grow tired and leave, or find a route worth coming to. */
function compete(home: Place, state: State, tell: Tell): State {
  const { month, seed } = state;
  let { ask, beaten, gone } = state;
  const seen = unnamed(state);
  let routes = state.routes.map((route): Route => {
    const rival = route.foe && rivalOf(home.country, route.foe.rival);
    if (!route.foe || !rival) return route;
    const { foe } = route;
    const about = { place: route.to, rival: rival.name };
    const patience = patienceOf(rival, marketIn(startOf(home, route), placeOf(route.to)!, yearNow(state)), route.to);
    const luck = (question: number): number => chance(seed ^ seedOf(`${route.from ?? ""}${route.to}`), month, question);
    const share = (): Ask => ({ kind: "share", sum: sharingOf(home, state, route), ...about, ...(route.from ? { from: route.from } : {}) });
    if (losing(rival, worldNow(home, seen, placeOf(route.to)!, startOf(home, route)), { ...route, seats: modelOf(route.model).seats }, holdsOf(foe, month - 1))) {
      const weary = foe.weary + 1;
      if (weary >= patience) {
        tell({ kind: "left", ...about });
        beaten = { ...beaten, [rival.name]: month + AWAY };
        return { ...route, foe: undefined, safe: month + PEACE };
      }
      // Driven out after all, it takes its flights back.
      if (foe.deal) tell({ kind: "angry", ...about });
      const fights: Foe = foe.deal ? { rival: foe.rival, since: foe.since, weary } : { ...foe, weary };
      if (fights.turned || weary < patience / 2) return { ...route, foe: fights };
      // Half-way it offers to share the route, or spends its last money on one big push.
      if (!ask && luck(10) < 0.5) { ask = share(); return { ...route, foe: { ...fights, turned: true } }; }
      tell({ kind: "push", ...about });
      return { ...route, foe: { ...fights, turned: true, weary: Math.max(weary, patience - PUSH_MONTHS), push: month + PUSH_MONTHS } };
    }
    const rests: Foe = { ...foe, weary: Math.max(0, foe.weary - 1) };
    // Left alone, it doesn't stay the same for ever.
    if (foe.weary > 0 || month - foe.since < SETTLED ) return { ...route, foe: rests };
    const fares = faresOf(home, state, route);
    if (luck(11) > MOVES[fares]) return { ...route, foe: rests };
    const move = luck(12);
    if (move < LEAVES[fares]) { tell({ kind: "quit", why: fares === "poor" ? "poor" : "elsewhere", ...about }); return { ...route, foe: undefined, safe: month + (fares === "poor" ? PEACE : PEACE / 2) }; }
    if (foe.deal) return { ...route, foe: rests };
    if (move < LEAVES[fares] + 0.25 && !ask) { ask = share(); return { ...route, foe: rests }; }
    if (fares !== "well") return { ...route, foe: rests };
    tell({ kind: "grew", ...about });
    return { ...route, foe: { ...rests, size: Math.min(LARGEST, (foe.size ?? 1) * GROWN) } };
  });
  for (const { heir, from } of Object.values(gone)) if (from === month && rivalOf(home.country, heir)) tell({ kind: "founded", rival: heir });
  const rivals = rivalsNow(home.country, gone, month, state.began);
  // Now and then a rival that fights on many routes goes bankrupt. It never comes back:
  // after a year or two a new airline takes its place.
  const wide = rivals.find(({ name }) => routes.filter(({ foe }) => foe?.rival === name).length >= 2);
  const heir = wide && heirOf(home.country, gone, wide, state.began);
  if (wide && heir && chance(seed, month, 9) < 0.02) {
    const { name } = wide;
    tell({ kind: "bankrupt", rival: name });
    gone = { ...gone, [name]: { heir: heir.name, from: reborn(state) } };
    routes = withoutRival({ ...state, routes }, name);
  }
  const rival = seeker(home, rivals.filter(({ name }) => !(name in gone)), routes.length, seed, month);
  if (rival && (beaten[rival.name] ?? 0) <= month && routes.filter(({ foe }) => foe).length < Math.ceil(routes.length * 0.3)) {
    // Nobody comes to a route where the player would beat it from the first day.
    const open = (route: Route): boolean => !losing(rival, marketIn(startOf(home, route), placeOf(route.to)!, yearNow(state)), { ...route, seats: modelOf(route.model).seats });
    const tempting = routes.filter((route) => !route.foe && (route.safe ?? 0) <= month && month - route.opened >= 6 && open(route))
      .map((route) => ({ route, profit: resultOf(home, seen, route).profit })).filter(({ profit }) => profit > TEMPTING)
      .map((each) => ({ ...each, earns: earnsOf(home, state, { ...each.route, foe: { rival: rival.name, since: month, weary: 0 } }) }));
    // Mostly it goes where it would earn the most itself; now and then only where the player does.
    const best = (chance(seed, month, 14) < MISJUDGES
      ? tempting.filter(({ earns }) => earns > HOPELESS).sort((one, two) => two.profit - one.profit)
      : tempting.filter(({ earns }) => earns > NOTHING).sort((one, two) => two.earns - one.earns))[0]?.route;
    if (best) {
      tell({ kind: "came", place: best.to, rival: rival.name });
      routes = routes.map((route) => (route === best ? { ...route, foe: { rival: rival.name, since: month, weary: 0 } } : route));
    }
  }
  // An offer from a rival that has just gone means nothing.
  if (ask?.kind === "share" && !routes.some((route) => sharedIn(ask!, route))) ask = null;
  return { ...state, routes, ask, beaten, gone };
}

const sharedIn = ({ place, from, rival }: Ask, route: Route): boolean => route.to === place && route.from === from && route.foe?.rival === rival;

/** Answers the question that is waiting; `pick` says which of the goals. */
export function answer(state: State, yes: boolean, pick = 0): Outcome {
  const { ask, month } = state;
  if (!ask) return { refused: "nothing" };
  const next = { ...state, ask: null };
  if (ask.kind === "pay") return { state: yes ? { ...next, wages: state.wages * (1 + (ask.raise ?? RAISES[1])) } : { ...next, sour: month + sourMonths(state), ...(noStrikes(state) ? {} : { strike: month + 1, regard: Math.max(0, state.regard - HURT.strike) }) } };
  if (!yes) return { state: next };
  if (ask.kind === "goal") {
    const goal = ask.goals?.[pick];
    return goal ? { state: { ...next, goals: [...state.goals, goal] } } : { refused: "nothing" };
  }
  // Both keep out of each other's way: the ticket goes back to the usual one if it was cut.
  if (ask.kind === "share") return { state: { ...next, routes: state.routes.map((route) => (sharedIn(ask, route)
    ? { ...route, price: route.price <= LOW ? 1 : route.price, foe: { rival: ask.rival!, since: route.foe!.since, weary: 0, size: SHARED, deal: true } } : route)) } };
  if (ask.kind === "fuel") return { state: { ...next, contract: month + CONTRACT_MONTHS } };
  if (ask.kind === "charter") return { state: { ...next, events: [...state.events, { kind: "charter", until: month + CHARTER_MONTHS, model: ask.model!, sum: ask.sum }] } };
  if (state.cash < ask.sum) return { refused: "noMoney" };
  const paid = { ...next, cash: state.cash - ask.sum };
  if (ask.kind === "launch") return { state: { ...paid, routes: state.routes.map((route) => (route.opened < month ? { ...route, opened: Math.min(route.opened, month - KNOWN) } : route)) } };
  if (ask.kind === "school") return { state: { ...paid, wages: state.wages * SCHOOL } };
  if (ask.kind === "used") return { state: { ...paid, fleet: change(state, ask.model!, 1, 0, ask.sum, OFFERED_AGE) } };
  return { state: { ...next, cash: state.cash - ask.sum, sponsor: month + SPONSOR_MONTHS } };
}

export function repay(state: State, sum: number): Outcome {
  const paid = Math.min(sum, state.loan);
  if (paid <= 0) return { refused: "nothing" };
  return state.cash < paid ? { refused: "noMoney" } : { state: { ...state, cash: state.cash - paid, loan: state.loan - paid } };
}

/** The bank asks for more from an airline that comes back for money. */
const DEARER = 3;
/** It lends half of what a month's tickets bring, and a part of what the airline's own aircraft are worth. */
const LENDS = { tickets: 0.5, aircraft: 0.25 };
/** It wants to see a year first. */
const LENDS_FROM = 12;
export const rateOf = (founding: Founding, { rate }: State): number => rate ?? founding.backer.interest;
export const newRate = ({ backer }: Founding): number => (backer.interest || USUAL_RATE) + DEARER;
const USUAL_RATE = 5;
/** Millions the bank would lend now, on top of what is owed. */
export function lendable(state: State): number {
  if (state.closed || state.month < LENDS_FROM) return 0;
  const tickets = state.history.slice(-12).reduce((sum, { income }) => sum + income, 0) / 12;
  const aircraft = state.fleet.reduce((sum, { owned, model }) => sum + (owned ? owned * modelOf(model).price * valueAt(ageOf(state, model)) : 0), 0);
  return Math.max(0, Math.floor(tickets * LENDS.tickets + aircraft * LENDS.aircraft - state.loan));
}
/** All of the loan then costs what its parts do together. */
export function borrow(founding: Founding, state: State, sum: number): Outcome {
  if (state.closed) return { refused: "closed" };
  if (!(sum > 0) || sum > lendable(state)) return { refused: "nothing" };
  const loan = state.loan + sum;
  return { state: { ...state, cash: state.cash + sum, loan, rate: (state.loan * rateOf(founding, state) + sum * newRate(founding)) / loan } };
}

/** Cash, aircraft and what the new company is worth to it, less what is owed. */
export const worth = (state: State, country = ""): number => state.cash - state.loan - state.claim + ownedWorth(state, country);

/** The year's profit so far or in a year gone by. Years start at 1. */
export const yearOf = (state: State, year: number): number => state.history.filter(({ month }) => Math.ceil(month / 12) === year).reduce((sum, { profit }) => sum + profit, 0);

/** How far a promise has come: what there is now of what was promised. For a goal a city
 *  counts once people know the route, so opening many at once doesn't reach it. */
export function progress(home: Place, state: State, { kind, count, year }: Pledge, goal = false): { now: number; of: number } {
  const places = state.routes.filter(({ opened }) => !goal || state.month - opened >= KNOWN).map(({ to }) => placeOf(to)!);
  switch (kind) {
    case "profit": return { now: state.month >= year * 12 && yearOf(state, year) > 0 ? 1 : 0, of: 1 };
    case "fleet": return { now: sizeOf(state), of: count };
    case "homeCities": return { now: new Set(places.filter(({ country }) => country === home.country)).size, of: count };
    case "abroad": return { now: new Set(places.filter(({ country }) => country !== home.country).map(({ country }) => country)).size, of: count };
    case "carried": return { now: state.history.at(-1)?.passengers ?? 0, of: count };
    case "bought": return { now: state.fleet.reduce((sum, { model, owned, paid }) => sum + (paid ?? owned * modelOf(model).price), 0), of: count };
    case "earned": return { now: state.history.slice(-12).reduce((sum, { profit }) => sum + profit, 0), of: count };
    case "sold": return { now: Math.floor(state.lines.reduce((sum, { sold }) => sum + sold, 0)), of: count };
    case "ownFlown": return { now: state.fleet.filter(({ model }) => isOwn(model)).reduce((sum, { owned, rented }) => sum + owned + rented, 0), of: count };
    case "homeBuilt": return { now: state.fleet.filter(({ model }) => modelOf(model).country === home.country).reduce((sum, { owned, rented }) => sum + owned + rented, 0), of: count };
  }
}

export type Outlook = "good" | "thin" | "poor";
const GOOD = 1;
const POOR = 0.3;
/** Whether a home city has routes that pay: its five best, each with a rented
 *  aircraft that has nothing else to do. Millions a month. */
export const prospects = (home: Place, year = TODAY): number => bestRoutes(home, year).gain;
/** The same, with what it costs to start them, where so large a part of the people would come. */
function bestRoutes(home: Place, year: number, part = 1): { gain: number; start: number } {
  const gains = PLACES.flatMap((to) => {
    if (to.id === home.id || !mayFly(home.country, to.country)) return [];
    const whole = marketIn(home, to, year);
    const market = part === 1 ? whole : { ...whole, people: whole.people * part };
    let best = { gain: -Infinity, start: 0 };
    for (const model of soldIn(year)) {
      if (barred(home, to, model.id)) continue;
      const full = Math.floor(HOURS / hoursOf(model, market.distance));
      for (const flights of [Math.ceil(full / 2), full]) for (const price of [0.85, 1, 1.15]) {
        const rent = (model.lease * flights) / full;
        const gain = fly(home, to, market, { model, flights, price }, 1, { fuel: fuelIn(year), crew: 1 }).profit / 1e6 - rent;
        if (gain > best.gain) best = { gain, start: OPENING + rent * (DEPOSIT + SLOW_MONTHS) };
      }
    }
    return best.gain === -Infinity ? [] : [best];
  }).sort((one, two) => two.gain - one.gain).slice(0, 5);
  return { gain: gains.reduce((sum, each) => sum + each.gain, 0), start: gains.reduce((sum, each) => sum + each.start, 0) };
}
export const outlook = (home: Place, year = TODAY): Outlook => { const gain = prospects(home, year); return gain > GOOD ? "good" : gain > POOR ? "thin" : "poor"; };

const real = (...all: unknown[]): boolean => all.every((each) => typeof each === "number" && Number.isFinite(each));
/** Aircraft of the airline's own that can still be worked out from their drawing. */
function soundLines(home: Place, value: unknown): Line[] {
  return Array.isArray(value) ? (value as Line[]).flatMap((line) => {
    const design = soundDesign(line?.design);
    const made = design && real(line.part, line.since, line.unit, line.sold) && [undefined, "low", "high"].includes(line.asks) && study(design, home.country);
    return design && made && typeof made !== "string" ? [{ ...line, design, model: line.model === made.model.id ? line.model : made.model.id }] : [];
  }) : [];
}
function soundProject(home: Place, value: unknown): Project | null {
  const project = value as Project | null | undefined;
  const design = soundDesign(project?.design);
  const made = design && real(project!.part, project!.start, project!.monthly, project!.since, project!.until, project!.rested ?? 0) && study(design, home.country);
  return design && made && typeof made !== "string" ? { ...project!, design, model: made.model.id, tested: project!.tested === true } : null;
}

const GONE_NEWS: readonly string[] = ["flop", "hit"];
/** A kept state made safe, or null when it can't be used. */
export function soundState(home: Place, value: unknown): State | null {
  if (typeof value !== "object" || value === null) return null;
  const { month, cash, loan, fleet: had, routes: opened, history, red, closed } = value as Partial<State>;
  const fine = (each: unknown): each is number => typeof each === "number" && Number.isFinite(each);
  if (![month, cash, loan, red].every(fine) || !Array.isArray(had) || !Array.isArray(opened) || !Array.isArray(history)) return null;
  const { orders, project, lines, base: second } = value as Partial<State>;
  // Parts of makers can't be owned any more: the money comes back.
  const { stakes } = value as { stakes?: unknown };
  const back = Array.isArray(stakes) ? stakes.reduce((sum: number, each) => sum + (each && fine(each.part) && fine(each.base) && each.part > 0 && each.part <= 30 ? (each.part * each.base) / 100 : 0), 0) : 0;
  const at = typeof second === "string" ? placeOf(second) : undefined;
  const base = at && at.id !== home.id && mayBase(home.country, at.country) ? at.id : null;
  const other = (value as Partial<State>).third;
  const last = placeOf(typeof other?.city === "string" ? other.city : "");
  const third = base && last && last.id !== home.id && last.id !== base && mayBase(home.country, last.country) && fine(other!.since) ? { city: last.id, since: other!.since } : undefined;
  const all = basesOf({ base, third });
  // Its own aircraft first: the fleet may fly them.
  const built = soundLines(home, lines);
  const now = <Item extends { model: string }>(each: Item): Item => (each && typeof each.model === "string" ? { ...each, model: followed(each.model) } : each);
  const fleet = had.map(now);
  const routes = opened.map(now);
  if (!fleet.every((each) => isModel(each?.model) && fine(each.owned) && fine(each.rented))) return null;
  if (!history.every((each) => each && Object.values(each).every(fine))) return null;
  const flown = routes.filter((each) => each && fine(each.flights) && fine(each.price) && fine(each.opened) && isModel(each.model) && placeOf(each.to) && (each.from ? all.includes(each.from) && !isBack(home, { base, third }, each.from, each.to) : each.to !== home.id));
  // Airlines kept before there were rivals and events have none of the rest yet.
  const more = value as Partial<State>;
  const number = (each: unknown, or: number): number => (fine(each) ? each : or);
  const partners: Zone[] = Array.isArray(more.partners) ? [...new Set(more.partners)].filter(isZone).slice(0, MOST_PARTNERS) : [];
  const cities = (each: unknown): string[] => (Array.isArray(each) ? [...new Set(each)].filter((city) => typeof city === "string" && placeOf(city) !== undefined) : []);
  const ask = more.ask && ASKS.includes(more.ask.kind) && fine(more.ask.sum) && (!["charter", "used"].includes(more.ask.kind) || isModel(followed(more.ask.model ?? ""))) && (more.ask.kind !== "share" || flown.some((route) => sharedIn(more.ask!, route))) && (more.ask.kind !== "goal" || (Array.isArray(more.ask.goals) && more.ask.goals.length > 0 && more.ask.goals.every(soundGoal))) ? { ...more.ask, ...(more.ask.model ? { model: followed(more.ask.model) } : {}) } : null;
  const lounges = cities(more.lounges).filter((city) => city === home.id || all.includes(city));
  const sound = {
    ...(fine(more.rate) && more.rate! >= 0 && more.rate! <= 40 ? { rate: more.rate } : {}), month: month!, began: isStart(more.began) ? more.began : TODAY, cash: cash! + back, loan: loan!, fleet, trained: Math.min(fleet.reduce((sum, { owned, rented }) => sum + owned + rented, 0), Math.max(0, number(more.trained, Infinity))), base, since: number(more.since, base ? Math.min(month!, ...flown.filter(({ from }) => from).map(({ opened }) => opened)) : 0), ...(third ? { third } : {}), red: red!, closed: closed === true,
    regard: Math.min(100, Math.max(0, number(more.regard, NEUTRAL))), style: soundStyle(more.style),
    service: soundService(more.service),
    lounges, outposts: cities(more.outposts).filter((city) => !lounges.includes(city) && city !== home.id && !all.includes(city)), premium: cities(more.premium).filter((city) => lounges.includes(city) || cities(more.outposts).includes(city)),
    terminals: soundTerminals(more.terminals, [home.id, ...all]),
    bought: soundBought(more.bought), campaigns: soundCampaigns(more.campaigns),
    partners, close: Array.isArray(more.close) ? partners.filter((zone) => more.close!.includes(zone)) : [], joined: Object.fromEntries(partners.flatMap((zone) => { const since = more.joined?.[zone]; return fine(since) ? [[zone, since]] : []; })),
    schools: soundSchools(more.schools), owners: soundOwners(more.owners),
    routes: flown.map(({ foe, safe, service, mine, ...route }) => ({ ...route, ...(mine === true ? { mine } : {}), ...(service === null || soundService(more.service).plans.some(({ name }) => name === service) ? { service } : {}), ...(foe && rivalOf(home.country, foe.rival) && fine(foe.weary) && fine(foe.since) && fine(foe.size ?? 1) && fine(foe.push ?? 0) ? { foe } : {}), ...(fine(safe) ? { safe } : {}) })),
    history: history.map((each) => ({ ...each, aid: each.aid ?? 0, back: each.back ?? 0, makers: each.makers ?? 0, develop: each.develop ?? 0, sales: each.sales ?? 0, brand: each.brand ?? 0, staff: each.staff ?? 0, models: each.models ?? 0, rush: each.rush ?? 0, airlines: each.airlines ?? 0, shops: each.shops ?? 0, tax: each.tax ?? 0 })),
    seats: soundLooks(more.seats),
    cabins: Array.isArray(more.cabins) ? more.cabins.filter((each) => each && cabinTitle(each.name) === each.name && each.name && readCabin(each.code)).slice(0, MOST_SAVED).map(({ name, code }) => ({ name, code })) : [],
    manager: more.manager && fine(more.manager.changed) && fine(more.manager.rented) && fine(more.manager.returned) && fine(more.manager.sold)
      ? { changed: more.manager.changed, rented: more.manager.rented, returned: more.manager.returned, sold: more.manager.sold, ...(more.manager.shares === "yes" || more.manager.shares === "no" ? { shares: more.manager.shares } : {}), ...(fine(more.manager.answered) ? { answered: more.manager.answered } : {}) } : null,
    taken: Array.isArray(more.taken) ? more.taken.filter((each) => typeof each === "string") : [],
    lines: built, project: soundProject(home, project),
    orders: Array.isArray(orders) ? orders.filter((each) => each && fine(each.count) && fine(each.due) && fine(each.price) && fine(each.paid)).map(now).filter(({ model }) => isModel(model)) : [],
    seed: number(more.seed, seedOf(home.id)), claim: number(more.claim, 0), wages: number(more.wages, 1),
    strike: number(more.strike, 0), contract: number(more.contract, 0), sponsor: number(more.sponsor, 0), sour: number(more.sour, 0), crews: number(more.crews, -12), ask,
    goals: Array.isArray(more.goals) ? more.goals.filter(soundGoal) : [],
    beaten: typeof more.beaten === "object" && more.beaten ? Object.fromEntries(Object.entries(more.beaten).filter(([, until]) => fine(until))) : {},
    gone: typeof more.gone === "object" && more.gone ? Object.fromEntries(Object.entries(more.gone).filter(([, each]) => each && fine(each.from) && rivalOf(home.country, each.heir))) : {},
    offered: Array.isArray(more.offered) ? OFFERS.filter((kind) => more.offered!.includes(kind)) : [],
    events: Array.isArray(more.events) ? more.events.map((each) => (each?.model ? { ...each, model: followed(each.model) } : each)).filter(soundEvent) : [],
    news: Array.isArray(more.news) ? more.news.filter((each) => each && !GONE_NEWS.includes(each.kind) && fine(each.month) && typeof each.kind === "string" && (!each.place || placeOf(each.place)) && (!each.model || isModel(each.model))) : [],
    judged: typeof more.judged === "object" && more.judged ? Object.fromEntries(Object.entries(more.judged).filter(([, kept]) => typeof kept === "boolean")) : {},
    tenders: Array.isArray(more.tenders) ? more.tenders.filter(soundOffer) : [], contracts: Array.isArray(more.contracts) ? more.contracts.filter(soundSigned).slice(0, MOST_CONTRACTS) : [], finished: number(more.finished, 0), factory: soundFactory(more, built.length > 0 || Boolean(project), built.length > 0)
  };
  return { ...sound, ...soundProgress(home, sound, more) };
}

/** The first contracts are there from the first day. */
function first(founding: Founding, seed: number): State {
  const state = start(founding, seed);
  return { ...state, tenders: offersNow(placeOf(founding.city.id)!, state) };
}
/** The seed decides what will happen: the same one gives the same years. */
export function begin(choice: Choice, seed = seedOf(`${choice.country}${choice.city}${choice.backer}`)): { founding: Founding; home: Place; state: State } | null {
  const founding = found(choice);
  return founding && { founding, home: placeOf(founding.city.id)!, state: first(founding, seed) };
}
