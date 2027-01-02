import { appealOf } from "./cabins.js";
import { isDrawn, type Model } from "./market.js";
import { TROLLEY, aboard, flightOf, planOf, type Service } from "./service.js";
import { distance, landOf, type Place } from "./places.js";
import { cheapFuel, type Rating } from "./world.js";
import { fuelIn } from "./times.js";
import { TODAY, eraOf, homeLater, laterOf } from "./years.js";

// One route, one month: who wants to fly, who chooses you, what they pay and what
// it costs. Dollars here; the airline's books are in millions. All of it is the
// game's own guess, held in balance by test/balance.test.ts.

export const WEEKS = 52 / 12;
/** Hours a week an aircraft can be busy, turning round at the gate included. */
export const HOURS = 112;
/** Dollars for a litre of fuel today. */
export const FUEL = 0.55;
/** Repairs of an aircraft of its own, against one from another maker: the people who built it look after it. */
export const OWN_UPKEEP = 0.65;
/** No route fills every seat of every flight. */
export const FULL = 0.93;
/** Kilometres' worth of fuel spent climbing. */
const CLIMB = 150;

const SIZE: Record<Rating, number> = { 1: 0.35, 2: 0.8, 3: 1.7, 4: 3.6, 5: 7 };
/** People in a usual city of each rating, millions. */
const USUAL: Record<Rating, number> = { 1: 0.6, 2: 1.2, 3: 2, 4: 4, 5: 10 };
const sizeOf = ({ travellers, people }: Place): number => SIZE[travellers] * Math.min(1.4, Math.max(0.35, (people / USUAL[travellers]) ** 0.35));
/** How much of a market the rivals' flights cover. */
const COVER: Record<Rating, number> = { 1: 0.12, 2: 0.3, 3: 0.55, 4: 0.8, 5: 1 };

export interface Market {
  distance: number;
  /** People who want to fly it each week, one way, at the usual price. */
  people: number;
  /** Rivals' flights a week, one way. */
  rivals: number;
  /** Journeys by way of another airport, counted as flights a week: the choice
   *  long quiet routes are up against. */
  detours: number;
  /** The usual ticket, dollars one way: rivals push it down. */
  fare: number;
  /** How much the price matters to them, 1 as usual: holiday places draw people who
   *  look for a cheap ticket, great cities people who have to go. */
  thrift: number;
}

/** How much the people of a country fly, against the usual, and how far the car and
 *  the train still win, km. Islands, fjords and deserts leave no other way. */
const USUALLY = { habit: 1, ground: 420 };
const HABITS: Record<string, { habit: number; ground: number }> = {
  de: { habit: 1.2, ground: 420 }, ca: { habit: 1.35, ground: 420 }, jp: { habit: 0.95, ground: 480 }, cn: { habit: 0.45, ground: 520 }, pl: { habit: 0.65, ground: 420 },
  es: { habit: 0.85, ground: 420 }, ru: { habit: 0.92, ground: 420 }, sa: { habit: 0.8, ground: 420 }, by: { habit: 0.95, ground: 420 },
  au: { habit: 2.4, ground: 380 }, nz: { habit: 3.6, ground: 220 }, no: { habit: 1.5, ground: 260 }, se: { habit: 1.3, ground: 380 },
  dk: { habit: 1.6, ground: 300 }, fi: { habit: 1.1, ground: 350 }, ch: { habit: 1.35, ground: 420 }
};

/** What a price does: to the choice between airlines, and to going at all. */
export const CHOOSES = 1.05;
const STAYS = 0.4;
/** Over the usual ticket ever more people find it too dear, whoever they are: nobody lives
 *  from half-empty aircraft at a third above it. */
const DEAR = 2.5;
const dearAt = (price: number): number => Math.exp(-DEAR * Math.max(0, price - 1) ** 2);
/** A city with many travellers for its people lives from visitors, 1 for each doubling. */
const visited = ({ travellers, people }: Place): number => Math.min(2, Math.max(-2, Math.log2(USUAL[travellers] / people)));
const thriftOf = (home: Place, to: Place): number => Math.min(1.5, Math.max(0.65, 1 + 0.35 * (0.67 * visited(to) + 0.33 * visited(home))));
/** Who flies there, in words. */
export const whoFlies = ({ thrift }: Market): "savers" | "mixed" | "spenders" => (thrift > 1.15 ? "savers" : thrift < 0.85 ? "spenders" : "mixed");

const mean = (one: Rating, two: Rating): number => (one + two) / 2;
const between = (table: Record<Rating, number>, at: number): number => (table[Math.floor(at) as Rating] + table[Math.ceil(at) as Rating]) / 2;

/** Nothing in it changes with time, and a month asks for the same ones again and again. */
const markets = new WeakMap<Place, WeakMap<Place, Market>>();
export function marketOf(home: Place, to: Place): Market {
  let from = markets.get(home);
  if (!from) markets.set(home, (from = new WeakMap()));
  let market = from.get(to);
  if (!market) from.set(to, (market = Object.freeze(measure(home, to))));
  return market;
}

/** The part of dearer or cheaper fuel that goes into the ticket: every airline pays it. */
const PASSED_ON = 0.25;
/** The same in another year: fewer people flew before, for more money, and more will. */
const inYears = new WeakMap<Market, Map<number, Market>>();
export function marketIn(home: Place, to: Place, year: number): Market {
  const today = marketOf(home, to);
  if (year === TODAY) return today;
  let years = inYears.get(today);
  if (!years) inYears.set(today, (years = new Map()));
  let market = years.get(year);
  if (!market) {
    const { people: all, fare } = eraOf(year);
    // Each country grew at its own pace. The airline's own country is only a little behind:
    // whoever starts there wants to fly from the first year.
    const people = all * homeLater(home.country, year) * (to.country === home.country ? 1 : laterOf(to.country, year));
    years.set(year, (market = Object.freeze({ ...today, people: today.people * people, rivals: today.rivals * people, detours: 3 + (today.detours - 3) * people, fare: today.fare * fare * (1 + PASSED_ON * (fuelIn(year) - 1)) })));
  }
  return market;
}

function measure(home: Place, to: Place): Market {
  const far = distance(home, to);
  const { habit, ground } = HABITS[home.country] ?? USUALLY;
  const country = landOf(home.country);
  // The home airport draws people from the towns around it, so a small one is less
  // small than its city. Close by they take the car or the train; far away fewer have a reason to go.
  const reach = (1 - Math.exp(-((far / ground) ** 2))) * Math.exp(-far / 9000);
  const ease = home.country === to.country ? 0.6 + 0.1 * country.travellers : 0.16 + 0.07 * country.abroad;
  const people = 1050 * habit * sizeOf(home) ** 0.65 * sizeOf(to) * reach * ease;
  const rivalry = mean(home.rivals, to.rivals);
  return {
    distance: far,
    people,
    rivals: (people * between(COVER, rivalry)) / 150,
    detours: 3 + (people / 150) * 0.55 * Math.min(1, far / 3500),
    fare: (39.9 + 0.536 * far ** 0.778) * (1.16 - 0.07 * rivalry),
    thrift: thriftOf(home, to)
  };
}

export interface Plan {
  model: Model;
  /** Return flights a week. */
  flights: number;
  /** Times the usual ticket. */
  price: number;
}

export interface RouteResult {
  /** Passengers in the month, both ways. */
  passengers: number;
  /** Seats flown in the month, both ways. */
  seats: number;
  /** Those in business and first class. */
  business: number;
  load: number;
  /** Dollars in the month. */
  income: number;
  /** The part of it that people pay aboard. */
  sales: number;
  fuel: number;
  crew: number;
  upkeep: number;
  fees: number;
  service: number;
  profit: number;
}

/** Hours one return flight keeps an aircraft busy. */
export function hoursOf({ speed, seats }: Model, far: number): number {
  return 2 * (far / speed + 0.5 + 0.55 + seats / 450);
}

/** A new route is not known yet: half fly it at first, all who would after half a year. */
export const knownAt = (age: number): number => Math.min(1, 0.6 + age / 15);

/** With less than a flight a day a route suits fewer people: the hour or the day is wrong.
 *  Far away they mind much less. */
export const DAILY = 7;
const OFTEN = 0.4;
const EVERY_DAY = 1.08;
const oftenAt = (flights: number, far: number): number => EVERY_DAY * Math.min(1, flights / DAILY) ** (OFTEN * (1 - 0.7 * Math.min(1, Math.max(0, (far - 1500) / 4500))));

export function fly(home: Place, to: Place, market: Market, { model, flights, price }: Plan, known = 1, now: { fuel: number; crew: number; rich?: number;
  /** Times the usual landing fees where the flight starts. */
  fees?: number; service?: Service; menu?: string | null;
  /** Times the repairs of new aircraft. */
  wear?: number } = { fuel: 1, crew: 1 }): RouteResult {
  const { distance: far, people, rivals, detours, fare, thrift } = market;
  // Flights and a low price draw people from the rivals; a few never leave home.
  // One aisle is a long time to sit in after six hours.
  const comfort = model.aisles === 1 ? 1 - 0.55 * Math.min(1, Math.max(0, (far - 4000) / 3000)) : 1;
  const airborne = far / model.speed + 0.5;
  const liked = appealOf(model, airborne, far);
  // What is free aboard draws people like a cheaper ticket, only less: few think of it before.
  const offered = now.service?.plans.length ? planOf(now.service, flightOf(home.country, to.country, airborne), now.menu) : null;
  const [behind, front, nose] = offered ? [aboard(offered, model, "economy", airborne), aboard(offered, model, "business", airborne), aboard(offered, model, "first", airborne)] : [];
  const each = Math.min(1, far / 6000);
  const [dear, dearest] = [2 + each * 2, (2 + each * 2) * 1.8];
  const draws = (what: { liked: number } | undefined, ticket: number, cares: number): number => (what ? Math.exp(Math.min(0.2, Math.max(-0.2, (CHOOSES * cares * what.liked) / (fare * ticket)))) : 1);
  const pull = draws(behind, 1, thrift) * flights * oftenAt(flights, far) * comfort * liked.all * (model.seats / 150) ** 0.9 * Math.exp(-CHOOSES * thrift * (price - 1));
  const wanting = (people * Math.exp(-STAYS * thrift * (price - 1)) * dearAt(price) * known * pull) / (pull + rivals + detours);
  const lush = (now.rich ?? 1) / draws(behind, 1, thrift);
  // First class is for long flights to cities where people have to go; half of them would else sit in business.
  const suites = model.first ? Math.min(model.first * flights * 0.7, wanting * 0.014 * each * Math.max(0.4, 1.8 - 0.8 * thrift) * lush * draws(nose, dearest, 1)) : 0;
  const rich = Math.min(model.business * flights * 0.85, Math.max(0, wanting * (0.05 + 0.07 * each) * liked.rich * lush * draws(front, dear, 1) - suites / 2));
  // Some pay a fifth to a half more for legroom, and more of them the longer it takes. Seats that are left
  // over there go to people with a usual ticket, so they don't fly empty.
  const roomy = 1.2 + each * 0.3;
  const wider = model.plus ? Math.min(model.plus * flights * FULL, Math.max(0, (wanting - rich - suites) * (0.03 + 0.07 * each) * (1.8 - 0.8 * thrift))) : 0;
  const rest = Math.min((model.economy + (model.plus ?? 0)) * flights * FULL - wider, wanting - rich - suites - wider);
  const months = 2 * WEEKS;
  const passengers = (rich + rest + suites + wider) * months;
  const seats = model.seats * flights * months;
  const trips = flights * months;
  const wages = 0.68 + 0.11 * landOf(home.country).costs;
  const landingAt = (rating: Rating): number => 0.52 + 0.16 * rating;
  const landing = (landingAt(home.fees) * (now.fees ?? 1) + landingAt(to.fees)) / 2;
  const tickets = (rich * dear + rest + wider * roomy + suites * dearest) * months * fare * price;
  const total = (of: "sales" | "cost"): number => (behind && front && nose ? ((rest + wider) * behind[of] + rich * front[of] + suites * nose[of]) * months : 0);
  const sales = total("sales");
  const income = tickets + sales;
  // Half of the fuel is bought at home.
  const fuel = trips * ((model.fuel * model.seats * (far + CLIMB)) / 100) * FUEL * now.fuel * (1 - cheapFuel(home.country) / 2) * (0.72 + 0.28 * (passengers / Math.max(1, seats)));
  const crew = trips * airborne * (600 + 6 * model.seats) * wages * now.crew;
  const upkeep = trips * (airborne * ((model.price * 1e6 * 0.55) / 60000 + 180) + 250) * (now.wear ?? 1) * (isDrawn(model.id) ? OWN_UPKEEP : 1);
  const fees = trips * model.weight * 7 * landing + passengers * 11 * landing;
  const service = passengers * (7 + far * 0.005 + liked.meal) + trips * airborne * liked.hour + tickets * 0.05 + total("cost") + (behind?.sells || front?.sells ? trips * TROLLEY : 0);
  return { passengers, seats, business: (rich + suites) * months, load: seats ? passengers / seats : 0, income, sales, fuel, crew, upkeep, fees, service, profit: income - fuel - crew - upkeep - fees - service };
}
