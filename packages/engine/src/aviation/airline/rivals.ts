import { chance, seedOf } from "./chance.js";
import type { Market } from "./economy.js";
import type { Place } from "./places.js";
import { cheapFrom } from "./times.js";
import { TODAY } from "./years.js";

// Rival airlines. They come where the player earns well, and give up after months
// of losing money: against low prices, or against many more flights than their own.
// They answer low prices, so a fight costs money, and not every route is worth one.

export interface Rival {
  name: string;
  /** A cheap one pushes the ticket down; a large one brings more flights. */
  kind: "cheap" | "large";
}

/** A rival on one of the player's routes. */
export interface Foe {
  rival: string;
  since: number;
  /** Months it has been losing money. */
  weary: number;
  /** Its flights against the usual, after it brought more or shared the route. */
  size?: number;
  /** It shares the route, as long as the player doesn't drive it out. */
  deal?: boolean;
  /** Half-way through a fight it has made its move. */
  turned?: boolean;
  /** Until this month it flies all it can. */
  push?: number;
}

/** Losing money this many months, a rival leaves: a large one has more to spend, and
 *  both hold on longer where many people fly. How much a rival cares for a city differs:
 *  some it leaves soon, some it will hardly give up. */
const HOLDS: Record<Rival["kind"], number> = { cheap: 4, large: 6 };
const LONGEST = 3;
const MOST_HELD = 12;
/** How much it cares for a city: the months it holds on more, and how hard it fights there. */
const CARES = [{ months: 0, zeal: 0.5 }, { months: 1, zeal: 1 }, { months: 4, zeal: 2 }, { months: 7, zeal: 3.5 }];
const caresFor = (rival: string, city: string): (typeof CARES)[number] => CARES[Math.floor(chance(seedOf(`${rival} ${city}`), 0, 1) * CARES.length)]!;
export const patienceOf = ({ name, kind }: Rival, { people }: Market, city: string): number =>
  Math.min(MOST_HELD, HOLDS[kind] + Math.min(LONGEST, Math.floor(people / 2500)) + caresFor(name, city).months);
/** Once it has left, nobody tries again for this long. */
export const PEACE = 24;
/** Driven out once, an airline doesn't come to any other route for this long. */
export const AWAY = 24;
/** Its flights when it shares a route, when it has grown, and in its last push of so many months. */
export const SHARED = 0.5;
export const GROWN = 1.4;
/** The most it grows to on a good route, step by step. */
export const LARGEST = 2.2;
export const PUSH = 1.5;
export const PUSH_MONTHS = 3;
/** How a rival does on a route: well enough to bring more flights, well enough to stay,
 *  or it loses money there or earns next to nothing. */
export type Fares = "well" | "fair" | "poor";
/** Left alone this long it may move, how often it does, and how often a move is to leave:
 *  a rival seldom leaves where it earns, and soon where it loses money. */
export const SETTLED = 6;
export const MOVES: Record<Fares, number> = { well: 0.08, fair: 0.06, poor: 0.15 };
export const LEAVES: Record<Fares, number> = { well: 0.06, fair: 0.2, poor: 0.75 };
export const strengthOf = ({ size = 1, push = 0 }: Foe, month: number): number => size * (push > month ? PUSH : 1);

/** The same when asking what drives it out: sharing a route, only cheap tickets do, so
 *  flying as before never breaks the deal. */
export const holdsOf = (foe: Foe, month: number): number => (foe.deal ? Infinity : strengthOf(foe, month));

/** What its flights count for when it answers a low ticket with one of its own: a
 *  cheap airline draws more people away than a large one. */
const ANSWERS: Record<Rival["kind"], number> = { cheap: 7, large: 3.5 };
/** A route earning less than this a month, in dollars, tempts nobody. */
export const TEMPTING = 220_000;
/** The player's flights, against the rival's, that a rival can't live with. */
export const CROWDED = 2.5;
/** The ticket, against the usual one, that a rival can't live with. */
export const LOW = 0.8;

// Invented airlines, each country with the mix it really has: large old ones and
// cheap young ones. None is a real airline.
const large = (name: string): Rival => ({ name, kind: "large" });
const cheap = (name: string): Rival => ({ name, kind: "cheap" });
export const STANDARD_RIVALS: Record<string, Rival[]> = {
  us: [large("Columbia Crown"), large("Blue Mesa Airways"), large("Harborline"), cheap("Pronto Jet"), cheap("Sunhopper")],
  ca: [large("Maplewing"), large("Northlake Air"), cheap("Beaver Jet")],
  de: [large("Rheinadler"), cheap("Flitzer"), cheap("Kolibri Jet")],
  fr: [large("Tricolore Air"), cheap("Hirondelle"), cheap("Mistralis")],
  es: [large("Castellana"), cheap("Solimar"), cheap("Volarina")],
  pl: [large("Bielik Air"), cheap("Smyk Jet"), cheap("Wislanka")],
  ae: [large("Dune Crown"), large("Pearl Coast Airways"), cheap("Saffron Jet")],
  qa: [large("Desert Rose Airways"), large("Gulf Lantern"), cheap("Zubara Jet")],
  sa: [large("Green Palm Airways"), cheap("Rimal Jet"), cheap("Najd Wings")],
  ru: [large("Zarya Lines"), large("Volga Star"), cheap("Strizh")],
  by: [large("Zubr Air"), large("Neman Lines"), cheap("Busel")],
  cn: [large("Jade Crown Airlines"), large("Eastern Lotus"), large("Red Lantern Air"), cheap("Swallow Jet")],
  jp: [large("White Heron Air"), large("Sakura Wings"), cheap("Tanuki Jet")],
  au: [large("Southern Opal"), large("Coral Coast Airways"), cheap("Wombat Jet")],
  nz: [large("Long Cloud Air"), large("Southern Fern"), cheap("Pukeko Jet")],
  ch: [large("Alpenkrone"), cheap("Murmel Jet"), cheap("Gipfel Air")],
  se: [large("Midnattssol"), cheap("Skargard Air"), cheap("Algen Jet")],
  no: [large("Fjordkrone"), cheap("Nordlys Jet"), cheap("Lunde Air")],
  dk: [large("Havfrue Air"), cheap("Kattegat Jet"), cheap("Svane Air")],
  fi: [large("Revontuli Air"), cheap("Saimaa Wings"), cheap("Poro Jet")]
};

/** New airlines, for when one goes bankrupt: invented as well. */
const NEXT: Record<string, Rival[]> = {
  us: [large("Redwood Crown"), large("Bluestem Airways"), cheap("Skipjack Jet"), cheap("Roadrunner Jet")],
  ca: [large("Loonsong Air"), large("Tamarack Airways"), cheap("Moose Jet"), cheap("Puffling Jet")],
  de: [large("Silberfalke"), large("Eichenkrone"), cheap("Spatz Jet"), cheap("Zugvogel Jet")],
  fr: [large("Fleur d'Azur"), large("Grande Etoile Air"), cheap("Cigale Jet"), cheap("Libellule Jet")],
  es: [large("Corona de Levante"), large("Almendra Air"), cheap("Abejaruco Jet"), cheap("Chispa Jet")],
  pl: [large("Bursztyn Air"), large("Husaria Lines"), cheap("Jaskolka Jet"), cheap("Wrobel Jet")],
  ae: [large("Golden Dhow Airways"), large("Harbour Pearl"), cheap("Sandgrouse Jet"), cheap("Gazelle Jet")],
  qa: [large("Silver Dhow Airways"), large("Dune Lantern"), cheap("Karak Jet"), cheap("Sidra Jet")],
  sa: [large("Amber Dune Airways"), large("Hejaz Crown"), cheap("Sahm Jet"), cheap("Wadi Jet")],
  ru: [large("Baikal Crown"), large("Polar Dawn Lines"), cheap("Snegir Jet"), cheap("Sinitsa Jet")],
  by: [large("Belaya Vezha Air"), large("Polesie Lines"), cheap("Vaverka Jet"), cheap("Zhabka Jet")],
  cn: [large("Silk Cloud Airlines"), large("Golden Crane Air"), cheap("Magpie Jet"), cheap("Cicada Jet")],
  jp: [large("Red Maple Air"), large("Morning Tide Airways"), cheap("Kitsune Jet"), cheap("Suzume Jet")],
  au: [large("Golden Wattle Air"), large("Red Plain Airways"), cheap("Quokka Jet"), cheap("Galah Jet")],
  nz: [large("Silver Tussock Air"), large("Pounamu Airways"), cheap("Weka Jet"), cheap("Fantail Jet")],
  ch: [large("Edelstern"), large("Gletscherkrone"), cheap("Steinbock Jet"), cheap("Dohle Jet")],
  se: [large("Drottningkrona"), large("Polstjarna Air"), cheap("Ekorre Jet"), cheap("Lom Jet")],
  no: [large("Vinterkrone"), large("Storfjell Air"), cheap("Lomvi Jet"), cheap("Rype Jet")],
  dk: [large("Kronhjort Air"), large("Bogeskov Airways"), cheap("Spurv Jet"), cheap("Maage Jet")],
  fi: [large("Tunturi Crown"), large("Sinivalkea Air"), cheap("Hilleri Jet"), cheap("Orava Jet")]
};

/** An airline that is no more, the new one that takes its place, and from which month. */
export interface Gone { heir: string; from: number }
/** A new airline starts so many months after one went bankrupt: at least, and at most. */
export const REBORN = [12, 24] as const;

/** A rival from the player's own list; without a country it flies everywhere. */
export interface Named extends Rival { country: string }
let named: readonly Named[] = [];
export const nameRivals = (list: readonly Named[]): void => { named = list; };

/** The rivals of an airline in this country: the player's own for it, else the game's. */
export function rivalsOf(country: string): Rival[] {
  const own = named.filter((each) => each.country === country || each.country === "");
  return own.length ? own : STANDARD_RIVALS[country]!;
}
export const rivalOf = (country: string, name: string): Rival | undefined => [...rivalsOf(country), ...NEXT[country]!].find((each) => each.name === name);

/** The rivals an airline that began in that year has known by now. Before there were cheap
 *  ones, a second large one flies where the country has only one today. */
function knownTo(country: string, began: number, year: number): Rival[] {
  const all = rivalsOf(country);
  if (began >= TODAY) return all;
  const had = all.filter(({ kind }) => kind === "large" || year >= cheapFrom(country));
  if (all !== STANDARD_RIVALS[country]) return had.length ? had : all;
  const second = began < cheapFrom(country) && all.filter(({ kind }) => kind === "large").length < 2 ? NEXT[country]!.find(({ kind }) => kind === "large") : undefined;
  return second ? [...had, second] : had;
}

/** The rivals there are this month: without the bankrupt, with those that took their place. */
export function rivalsNow(country: string, gone: Record<string, Gone>, month: number, began = TODAY): Rival[] {
  const heirs = Object.values(gone).filter(({ from }) => from <= month).flatMap(({ heir }) => rivalOf(country, heir) ?? []);
  return [...knownTo(country, began, began + Math.floor(month / 12)), ...heirs].filter(({ name }) => !(name in gone));
}

/** Each country has one strong rival, the first large one there is: this part of its costs it saves. */
export const SAVES = 0.08;
export const strongIn = (rivals: readonly Rival[]): Rival | undefined => rivals.find(({ kind }) => kind === "large") ?? rivals[0];
/** How often a rival misjudges a route and comes where it won't earn. */
export const MISJUDGES = 0.2;

/** Who may take the place of a bankrupt airline: one of its kind if there still is one. */
export function heirOf(country: string, gone: Record<string, Gone>, { kind }: Rival, began = TODAY): Rival | undefined {
  const known = [...rivalsOf(country), ...knownTo(country, began, began)].map(({ name }) => name).concat(Object.values(gone).map(({ heir }) => heir));
  const free = NEXT[country]!.filter(({ name }) => !known.includes(name));
  return free.find((each) => each.kind === kind) ?? free.find((each) => each.kind === "large") ?? free[0];
}

/** A rival's flights a week on a route. */
export const flightsOf = (rival: Rival, { people }: Market): number => (rival.kind === "large" ? 4 + (people / 150) * 0.3 : 3 + (people / 150) * 0.18);

/** The market once a rival has joined it, and what it does against the player's ticket. */
export const joined = (market: Market, rival: Rival, city: string, price = 1, times = 1): Market => ({ ...market, rivals: market.rivals + flightsOf(rival, market) * times * (price <= LOW ? ANSWERS[rival.kind] * caresFor(rival.name, city).zeal : 1), fare: market.fare * (rival.kind === "cheap" ? 0.9 : 0.96) });

/** Whether the player makes it lose money. */
export const losing = (rival: Rival, market: Market, { flights, price, seats }: { flights: number; price: number; seats: number }, times = 1): boolean =>
  price <= LOW || flights * (seats / 150) >= CROWDED * flightsOf(rival, market) * times;

/** Which rival looks for a route this month, if any: more where it is crowded, and against a
 *  bigger airline. Many look and find nothing worth coming to. */
export function seeker(home: Place, all: readonly Rival[], routes: number, seed: number, month: number): Rival | null {
  if (chance(seed, month, 1) > (0.075 + 0.0525 * home.rivals) * (1 + routes / 50)) return null;
  return all[Math.floor(chance(seed, month, 2) * all.length)] ?? null;
}
