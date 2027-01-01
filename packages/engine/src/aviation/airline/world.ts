// Where an airline can start. Cities and airports are real places; the ratings
// (1 low to 5 high) and all money are the game's own guesses, to be balanced once
// routes exist. Money is in millions of dollars. Plain data and codes: the words
// live with the screen.

export type Rating = 1 | 2 | 3 | 4 | 5;
export type RegionId = "northAmerica" | "europe" | "nordic" | "middleEast" | "russia" | "eastAsia" | "oceania";
/** Who starts airlines here: private money only, or the government as well. */
export type Rule = "private" | "national";

export interface City {
  id: string;
  name: string;
  /** The airport's three-letter code. */
  airport: string;
  lat: number;
  lon: number;
  /** People in and around the city, millions, rounded. */
  people: number;
  /** The longest runway, metres, rounded. */
  runway: number;
  travellers: Rating;
  rivals: Rating;
  fees: Rating;
}

export type PromiseKind =
  | "profit"     // a profit, for a whole year
  | "fleet"      // aircraft flying
  | "homeCities" // home cities with a route
  | "abroad"     // foreign countries with a route
  | "homeBuilt"  // aircraft from the country's own makers
  // Later goals only (goals.ts):
  | "carried"    // passengers in one month
  | "bought"     // paid for aircraft the airline owns, millions
  | "earned"     // profit in twelve months, millions
  | "sold"       // aircraft of its own company sold to others
  | "ownFlown";  // aircraft of its own company that it flies

export interface Pledge { kind: PromiseKind; count: number; year: number;
  /** The count for an airline that starts in earlier years or in a small city, where fewer routes pay. */
  early?: number }

/** More money for one more promise: the player may say no. */
export interface Extra { id: string; money: number; pledge: Pledge }

export type BackerKind = "own" | "investors" | "fund" | "state";

export interface Backer {
  kind: BackerKind;
  money: number;
  /** The money for an airline that starts before today or in a small city, where flying earns less. */
  early?: number;
  /** Part of the money that is a loan, and what it costs a year, percent. */
  loan: number;
  interest: number;
  /** What the backer owns, percent. */
  share: number;
  pledges: Pledge[];
  extras: Extra[];
}

export interface Country {
  id: string;
  name: string;
  region: RegionId;
  /** Where the globe looks, and from how far (1 is the ground). */
  look: { lat: number; lon: number; away: number };
  /** People who want to fly, inside the country and to it. */
  travellers: Rating;
  rivals: Rating;
  costs: Rating;
  /** How well placed it is, and how freely it may fly abroad. */
  abroad: Rating;
  cities: City[];
  backers: Backer[];
}

/** Countries with an airline of the state's own. Australia's big airline is private,
 *  New Zealand's is mostly the state's. In the European Union a government may not
 *  simply pay for an airline, whoever owns the old one. */
const NATIONAL = new Set(["ae", "qa", "sa", "ru", "by", "cn", "nz"]);
export const ruleOf = (country: Country): Rule => (NATIONAL.has(country.id) ? "national" : "private");

/** Part of the fuel price an airline of the country is spared when it fills up at
 *  home. China buys most of its oil abroad, so it can give little. */
const CHEAP_FUEL: Record<string, number> = { ae: 0.25, qa: 0.25, sa: 0.25, ru: 0.2, by: 0.2, cn: 0.1 };
export const cheapFuel = (country: string): number => CHEAP_FUEL[country] ?? 0;

/** Where an airline may fly from a second city: anywhere at home, and for Europeans anywhere in
 *  the European Union and the countries that share its market. */
export const UNION = ["de", "fr", "es", "pl", "ch", "se", "no", "dk", "fi", "Ireland", "Netherlands", "Belgium", "Austria", "Italy", "Portugal", "Greece", "Czechia", "Hungary", "Romania", "Iceland"];
/** The first year European airlines may fly from each other's countries; until then only from their own. */
export const UNION_FROM = 1993;
/** Friendly countries nearby that let an airline fly from them as if it were at home. */
export const FRIENDS: Readonly<Record<string, readonly string[]>> = {
  au: ["nz"], nz: ["au"], jp: ["South Korea", "Taiwan"], cn: ["Hong Kong", "Thailand"], ru: ["by", "Kazakhstan", "Uzbekistan"], by: ["ru", "Kazakhstan"],
  ae: ["Oman", "Bahrain", "Egypt"], qa: ["Oman", "Kuwait", "Turkey"], sa: ["Bahrain", "Egypt", "Jordan"]
};
export const mayBase = (country: string, at: string, year = UNION_FROM): boolean => at === country || (year >= UNION_FROM && UNION.includes(country) && UNION.includes(at)) || (FRIENDS[country]?.includes(at) ?? false);

/** How an aircraft company does in the country. In the west the airline pays, and the
 *  world buys; elsewhere the state pays a part and orders first, and fewer others buy.
 *  In a country that isn't here nobody can start one. */
export interface Making {
  /** Part of the development somebody else pays: the state, or a maker next door. */
  helped: number;
  /** Times the usual sales. */
  sells: number;
  /** Aircraft of a usual size the state takes in the first two years. */
  orders: number;
}
const WEST: Making = { helped: 0, sells: 1.15, orders: 0 };
const MAKING: Record<string, Making> = {
  us: { ...WEST, sells: 1.35 }, fr: { ...WEST, helped: 0.25 }, ca: WEST, de: WEST, es: WEST, pl: WEST, ch: WEST, se: WEST, no: WEST, dk: WEST, fi: WEST,
  cn: { helped: 0.3, sells: 0.65, orders: 70 }, ru: { helped: 0.3, sells: 0.65, orders: 60 }, by: { helped: 0.3, sells: 0.65, orders: 50 }
};
export const makingIn = (country: string): Making | null => MAKING[country] ?? null;

const city = (id: string, name: string, airport: string, lat: number, lon: number, people: number, runway: number, travellers: Rating, rivals: Rating, fees: Rating): City =>
  ({ id, name, airport, lat, lon, people, runway, travellers, rivals, fees });

const own = (money: number, loan: number, interest: number): Backer => ({ kind: "own", money, loan, interest, share: 0, pledges: [], extras: [] });
const investors = (money: number, share: number, year: number, extras: Extra[] = []): Backer =>
  ({ kind: "investors", money, loan: 0, interest: 0, share, pledges: [{ kind: "profit", count: 1, year }], extras });
const fund = (money: number, share: number, fleet: number, year: number, extras: Extra[] = []): Backer =>
  ({ kind: "fund", money, loan: 0, interest: 0, share, pledges: [{ kind: "fleet", count: fleet, year }, { kind: "profit", count: 1, year: year + 1 }], extras });
const state = (money: number, share: number, pledges: Pledge[], extras: Extra[], early?: number): Backer =>
  ({ kind: "state", money, ...(early ? { early } : {}), loan: 0, interest: 0, share, pledges, extras });
const extra = (kind: PromiseKind, count: number, year: number, money: number, early?: number): Extra => ({ id: `${kind}-${count}`, money, pledge: { kind, count, year, ...(early ? { early } : {}) } });

export const COUNTRIES: Country[] = [
  {
    id: "us", name: "United States", region: "northAmerica", look: { lat: 38, lon: -97, away: 2.1 },
    travellers: 5, rivals: 5, costs: 4, abroad: 3,
    cities: [
      city("nyc", "New York", "JFK", 40.64, -73.78, 20, 4420, 5, 5, 5),
      city("chi", "Chicago", "ORD", 41.98, -87.9, 9.5, 3960, 4, 5, 4),
      city("den", "Denver", "DEN", 39.86, -104.67, 3, 4880, 3, 4, 3),
      city("aus", "Austin", "AUS", 30.19, -97.67, 2.5, 3730, 2, 3, 2),
      city("ral", "Raleigh", "RDU", 35.88, -78.79, 1.5, 3050, 1, 2, 2),
      city("lax", "Los Angeles", "LAX", 33.94, -118.41, 13, 3940, 5, 5, 5),
      city("dfw", "Dallas", "DFW", 32.9, -97.04, 8, 4080, 5, 5, 4),
      city("iah", "Houston", "IAH", 29.98, -95.34, 7.3, 3660, 4, 4, 3),
      city("atl", "Atlanta", "ATL", 33.64, -84.43, 6.3, 3780, 5, 5, 4),
      city("iad", "Washington", "IAD", 38.95, -77.46, 6.3, 3500, 4, 4, 4),
      city("mia", "Miami", "MIA", 25.79, -80.29, 6.2, 3960, 5, 4, 4),
      city("phl", "Philadelphia", "PHL", 39.87, -75.24, 6.2, 3660, 3, 4, 3),
      city("phx", "Phoenix", "PHX", 33.43, -112.01, 5, 3500, 4, 4, 3),
      city("bos", "Boston", "BOS", 42.36, -71.01, 4.9, 3070, 4, 3, 5),
      city("sfo", "San Francisco", "SFO", 37.62, -122.38, 4.6, 3620, 5, 4, 5),
      city("dtw", "Detroit", "DTW", 42.21, -83.35, 4.3, 3660, 3, 4, 3),
      city("sea", "Seattle", "SEA", 47.45, -122.31, 4, 3630, 4, 4, 4),
      city("msp", "Minneapolis", "MSP", 44.88, -93.22, 3.7, 3350, 3, 3, 3),
      city("stl", "St. Louis", "STL", 38.75, -90.37, 2.8, 3360, 2, 3, 2),
      city("mco", "Orlando", "MCO", 28.43, -81.31, 2.7, 3660, 4, 5, 3),
      city("pit", "Pittsburgh", "PIT", 40.49, -80.23, 2.4, 3500, 2, 2, 2),
      city("las", "Las Vegas", "LAS", 36.08, -115.15, 2.3, 4420, 4, 5, 3),
      city("mci", "Kansas City", "MCI", 39.3, -94.71, 2.2, 3290, 2, 3, 2),
      city("bna", "Nashville", "BNA", 36.12, -86.68, 2.1, 3360, 3, 3, 2),
      city("slc", "Salt Lake City", "SLC", 40.79, -111.98, 1.3, 3660, 2, 3, 3),
      city("msy", "New Orleans", "MSY", 29.99, -90.26, 1, 3080, 3, 3, 2),
      city("hnl", "Honolulu", "HNL", 21.32, -157.92, 1, 3750, 4, 3, 4),
      city("abq", "Albuquerque", "ABQ", 35.04, -106.61, 0.9, 4200, 1, 2, 1),
      city("anc", "Anchorage", "ANC", 61.17, -150, 0.4, 3780, 1, 1, 3)
    ],
    backers: [own(45, 25, 7), investors(130, 40, 3, [extra("abroad", 3, 4, 40)]), fund(240, 49, 12, 4, [extra("homeCities", 5, 3, 45)])]
  },
  {
    id: "ca", name: "Canada", region: "northAmerica", look: { lat: 52, lon: -96, away: 2.2 },
    travellers: 3, rivals: 3, costs: 4, abroad: 3,
    cities: [
      city("tor", "Toronto", "YYZ", 43.68, -79.63, 6.5, 3390, 5, 5, 5),
      city("van", "Vancouver", "YVR", 49.19, -123.18, 2.8, 3500, 4, 4, 4),
      city("cal", "Calgary", "YYC", 51.12, -114.01, 1.6, 4270, 3, 3, 3),
      city("hal", "Halifax", "YHZ", 44.88, -63.51, 0.5, 3200, 1, 1, 2),
      city("yul", "Montreal", "YUL", 45.47, -73.74, 4.3, 3350, 4, 4, 4),
      city("yow", "Ottawa", "YOW", 45.32, -75.67, 1.5, 3050, 3, 3, 3),
      city("yeg", "Edmonton", "YEG", 53.31, -113.58, 1.5, 3350, 2, 3, 2),
      city("ywg", "Winnipeg", "YWG", 49.91, -97.24, 0.85, 3350, 2, 2, 2),
      city("yqb", "Quebec City", "YQB", 46.79, -71.39, 0.85, 2740, 2, 2, 2),
      city("yyj", "Victoria", "YYJ", 48.65, -123.43, 0.4, 2130, 2, 3, 3),
      city("yxe", "Saskatoon", "YXE", 52.17, -106.7, 0.33, 2530, 1, 2, 1),
      city("yyt", "St. John's", "YYT", 47.62, -52.75, 0.2, 2590, 1, 1, 2),
      city("yxy", "Whitehorse", "YXY", 60.71, -135.07, 0.03, 2900, 1, 1, 2)
    ],
    backers: [own(35, 20, 6), investors(100, 40, 3, [extra("homeCities", 4, 3, 30)]), fund(170, 49, 9, 4, [extra("abroad", 4, 4, 40)])]
  },
  {
    id: "de", name: "Germany", region: "europe", look: { lat: 50.5, lon: 10.5, away: 1.45 },
    travellers: 4, rivals: 4, costs: 5, abroad: 5,
    cities: [
      city("fra", "Frankfurt", "FRA", 50.03, 8.57, 5.8, 4000, 5, 5, 5),
      city("muc", "Munich", "MUC", 48.35, 11.79, 3, 4000, 4, 4, 4),
      city("ber", "Berlin", "BER", 52.37, 13.5, 4.5, 4000, 3, 4, 3),
      city("lej", "Leipzig", "LEJ", 51.42, 12.24, 1, 3600, 1, 1, 1),
      city("dus", "Dusseldorf", "DUS", 51.29, 6.77, 5, 3000, 4, 4, 4),
      city("ham", "Hamburg", "HAM", 53.63, 9.99, 3.3, 3670, 3, 4, 3),
      city("str", "Stuttgart", "STR", 48.69, 9.22, 2.8, 3350, 3, 3, 4),
      city("cgn", "Cologne", "CGN", 50.87, 7.14, 2.2, 3820, 3, 3, 2),
      city("nue", "Nuremberg", "NUE", 49.5, 11.08, 1.4, 2700, 2, 3, 2),
      city("haj", "Hanover", "HAJ", 52.46, 9.69, 1.3, 3800, 2, 2, 2),
      city("bre", "Bremen", "BRE", 53.05, 8.79, 1.2, 2040, 1, 2, 2),
      city("drs", "Dresden", "DRS", 51.13, 13.77, 0.8, 2850, 1, 1, 1)
    ],
    backers: [own(35, 20, 5), investors(110, 40, 3, [extra("abroad", 6, 3, 30)]), fund(190, 49, 10, 4, [extra("abroad", 10, 4, 45)])]
  },
  {
    id: "fr", name: "France", region: "europe", look: { lat: 46.5, lon: 2.5, away: 1.45 },
    travellers: 4, rivals: 4, costs: 5, abroad: 5,
    cities: [
      city("par", "Paris", "CDG", 49.01, 2.55, 12, 4210, 5, 5, 5),
      city("nce", "Nice", "NCE", 43.66, 7.22, 1, 2960, 4, 3, 4),
      city("lys", "Lyon", "LYS", 45.73, 5.08, 2.3, 4000, 3, 2, 3),
      city("tls", "Toulouse", "TLS", 43.63, 1.37, 1.5, 3500, 2, 2, 2),
      city("mrs", "Marseille", "MRS", 43.44, 5.22, 1.9, 3500, 3, 3, 3),
      city("bod", "Bordeaux", "BOD", 44.83, -0.72, 1.3, 3100, 2, 3, 2),
      city("lil", "Lille", "LIL", 50.57, 3.1, 1.5, 2820, 1, 2, 2),
      city("nte", "Nantes", "NTE", 47.15, -1.61, 1, 2900, 2, 3, 2),
      city("sxb", "Strasbourg", "SXB", 48.54, 7.63, 0.85, 2400, 1, 2, 2),
      city("mpl", "Montpellier", "MPL", 43.58, 3.96, 0.8, 2600, 1, 2, 1),
      city("bes", "Brest", "BES", 48.45, -4.42, 0.4, 3100, 1, 1, 1),
      city("aja", "Ajaccio", "AJA", 41.92, 8.8, 0.1, 2410, 2, 2, 3)
    ],
    backers: [own(35, 20, 5), investors(105, 40, 3, [extra("abroad", 6, 3, 30)]), fund(185, 49, 10, 4, [extra("homeCities", 4, 3, 30)])]
  },
  {
    id: "es", name: "Spain", region: "europe", look: { lat: 38.5, lon: -3.5, away: 1.45 },
    travellers: 4, rivals: 5, costs: 3, abroad: 5,
    cities: [
      city("mad", "Madrid", "MAD", 40.47, -3.56, 6.8, 4180, 5, 5, 4),
      city("bcn", "Barcelona", "BCN", 41.3, 2.08, 5.5, 3740, 5, 4, 5),
      city("pmi", "Palma", "PMI", 39.55, 2.73, 0.6, 3270, 4, 5, 3),
      city("svq", "Seville", "SVQ", 37.42, -5.9, 1.5, 3360, 2, 2, 2),
      city("vlc", "Valencia", "VLC", 39.49, -0.48, 1.8, 3220, 3, 3, 2),
      city("agp", "Malaga", "AGP", 36.67, -4.5, 1.6, 3200, 4, 5, 3),
      city("alc", "Alicante", "ALC", 38.28, -0.56, 0.8, 3000, 3, 4, 2),
      city("bio", "Bilbao", "BIO", 43.3, -2.91, 1, 2600, 2, 3, 3),
      city("lpa", "Las Palmas", "LPA", 27.93, -15.39, 0.65, 3100, 4, 4, 3),
      city("tfs", "Tenerife", "TFS", 28.04, -16.57, 0.95, 3200, 4, 4, 3),
      city("ibz", "Ibiza", "IBZ", 38.87, 1.37, 0.15, 2800, 3, 4, 4),
      city("zaz", "Zaragoza", "ZAZ", 41.67, -1.04, 0.8, 3720, 1, 1, 1),
      city("scq", "Santiago", "SCQ", 42.9, -8.42, 0.2, 3170, 2, 2, 1)
    ],
    backers: [own(30, 18, 6), investors(90, 40, 3, [extra("abroad", 6, 3, 28)]), fund(155, 49, 9, 4, [extra("abroad", 10, 4, 40)])]
  },
  {
    id: "pl", name: "Poland", region: "europe", look: { lat: 52, lon: 19, away: 1.45 },
    travellers: 3, rivals: 3, costs: 2, abroad: 5,
    cities: [
      city("waw", "Warsaw", "WAW", 52.17, 20.97, 3.3, 3690, 4, 4, 3),
      city("krk", "Krakow", "KRK", 50.08, 19.78, 1.5, 2550, 3, 4, 2),
      city("gdn", "Gdansk", "GDN", 54.38, 18.47, 1.1, 2800, 2, 2, 2),
      city("rze", "Rzeszow", "RZE", 50.11, 22.02, 0.5, 3200, 1, 1, 1),
      city("ktw", "Katowice", "KTW", 50.47, 19.08, 2.7, 3200, 3, 3, 2),
      city("wro", "Wroclaw", "WRO", 51.1, 16.89, 1.2, 2500, 2, 2, 2),
      city("poz", "Poznan", "POZ", 52.42, 16.83, 1, 2500, 2, 2, 2),
      city("lcj", "Lodz", "LCJ", 51.72, 19.4, 1.1, 2500, 1, 1, 1),
      city("luz", "Lublin", "LUZ", 51.24, 22.71, 0.6, 2520, 1, 1, 1),
      city("szz", "Szczecin", "SZZ", 53.58, 14.9, 0.7, 2500, 1, 1, 1),
      city("bzg", "Bydgoszcz", "BZG", 53.1, 17.98, 0.6, 2500, 1, 1, 1)
    ],
    backers: [own(22, 12, 8), investors(65, 40, 3, [extra("abroad", 6, 3, 22)]), fund(110, 49, 8, 4, [extra("abroad", 10, 4, 32)])]
  },
  {
    id: "ae", name: "United Arab Emirates", region: "middleEast", look: { lat: 24.5, lon: 54.8, away: 1.4 },
    travellers: 3, rivals: 5, costs: 2, abroad: 5,
    cities: [
      city("dxb", "Dubai", "DXB", 25.25, 55.36, 3.7, 4450, 5, 5, 4),
      city("auh", "Abu Dhabi", "AUH", 24.43, 54.65, 1.6, 4100, 4, 4, 3),
      city("rkt", "Ras Al Khaimah", "RKT", 25.61, 55.94, 0.4, 3760, 1, 1, 1),
      city("shj", "Sharjah", "SHJ", 25.33, 55.52, 1.8, 4060, 3, 4, 2),
      city("aan", "Al Ain", "AAN", 24.26, 55.61, 0.8, 4000, 1, 1, 1),
      city("fjr", "Fujairah", "FJR", 25.11, 56.32, 0.25, 3750, 1, 1, 1)
    ],
    backers: [own(40, 20, 5), investors(120, 40, 3), state(230, 70, [{ kind: "abroad", count: 32, year: 4, early: 14 }, { kind: "profit", count: 1, year: 5 }], [extra("abroad", 40, 6, 90, 18), extra("fleet", 30, 5, 60, 15)])]
  },
  {
    id: "qa", name: "Qatar", region: "middleEast", look: { lat: 25.3, lon: 51.3, away: 1.4 },
    travellers: 2, rivals: 4, costs: 2, abroad: 5,
    cities: [city("doh", "Doha", "DOH", 25.27, 51.61, 2.4, 4850, 4, 4, 3)],
    backers: [own(40, 20, 5), investors(100, 40, 3), state(250, 80, [{ kind: "abroad", count: 36, year: 4, early: 16 }, { kind: "profit", count: 1, year: 5 }], [extra("abroad", 44, 6, 100, 20)])]
  },
  {
    id: "sa", name: "Saudi Arabia", region: "middleEast", look: { lat: 24, lon: 44.5, away: 1.6 },
    travellers: 4, rivals: 3, costs: 2, abroad: 4,
    cities: [
      city("ruh", "Riyadh", "RUH", 24.96, 46.7, 7.5, 4200, 5, 5, 3),
      city("jed", "Jeddah", "JED", 21.68, 39.16, 4.8, 4000, 5, 4, 4),
      city("dmm", "Dammam", "DMM", 26.47, 49.8, 1.8, 4000, 3, 3, 2),
      city("ahb", "Abha", "AHB", 18.24, 42.66, 0.5, 3350, 1, 1, 1),
      city("med", "Medina", "MED", 24.55, 39.71, 1.5, 4300, 4, 3, 3),
      city("tuu", "Tabuk", "TUU", 28.37, 36.62, 0.6, 3350, 1, 1, 1),
      city("elq", "Buraydah", "ELQ", 26.3, 43.77, 0.7, 3000, 1, 2, 1),
      city("has", "Hail", "HAS", 27.44, 41.69, 0.45, 3720, 1, 1, 1),
      city("tif", "Taif", "TIF", 21.48, 40.54, 0.7, 3740, 2, 2, 2),
      city("giz", "Jazan", "GIZ", 16.9, 42.59, 0.4, 3050, 1, 1, 1)
    ],
    backers: [own(35, 18, 6), investors(110, 40, 3), state(210, 75, [{ kind: "homeCities", count: 7, year: 3 }, { kind: "abroad", count: 24, year: 4, early: 8 }, { kind: "profit", count: 1, year: 5 }], [extra("abroad", 32, 5, 80, 12), extra("fleet", 30, 5, 60, 15)])]
  },
  {
    id: "ru", name: "Russia", region: "russia", look: { lat: 58, lon: 84, away: 2.3 },
    travellers: 4, rivals: 3, costs: 2, abroad: 2,
    cities: [
      city("mow", "Moscow", "SVO", 55.97, 37.41, 17, 3700, 5, 5, 4),
      city("led", "Saint Petersburg", "LED", 59.8, 30.26, 5.6, 3780, 4, 4, 3),
      city("svx", "Yekaterinburg", "SVX", 56.74, 60.8, 1.5, 3030, 3, 2, 2),
      city("ovb", "Novosibirsk", "OVB", 55.01, 82.65, 1.6, 3600, 3, 3, 1),
      city("vvo", "Vladivostok", "VVO", 43.4, 132.15, 0.6, 3500, 2, 1, 2),
      city("kzn", "Kazan", "KZN", 55.61, 49.28, 1.3, 3720, 3, 3, 2),
      city("krr", "Krasnodar", "KRR", 45.03, 39.17, 1.2, 3000, 3, 3, 2),
      city("kuf", "Samara", "KUF", 53.5, 50.16, 1.2, 3000, 2, 2, 2),
      city("ufa", "Ufa", "UFA", 54.56, 55.87, 1.2, 3760, 2, 2, 2),
      city("aer", "Sochi", "AER", 43.45, 39.96, 0.45, 2890, 4, 4, 3),
      city("kja", "Krasnoyarsk", "KJA", 56.17, 92.49, 1.2, 3700, 2, 2, 2),
      city("ikt", "Irkutsk", "IKT", 52.27, 104.39, 0.65, 3560, 2, 2, 2),
      city("oms", "Omsk", "OMS", 54.97, 73.31, 1.1, 2500, 1, 1, 1),
      city("pee", "Perm", "PEE", 57.91, 56.02, 1.05, 3200, 1, 1, 1),
      city("khv", "Khabarovsk", "KHV", 48.53, 135.19, 0.6, 4000, 2, 1, 2),
      city("mmk", "Murmansk", "MMK", 68.78, 32.75, 0.27, 2500, 1, 1, 2),
      city("kgd", "Kaliningrad", "KGD", 54.89, 20.59, 0.5, 3350, 2, 2, 1),
      city("yks", "Yakutsk", "YKS", 62.09, 129.77, 0.36, 3400, 1, 1, 3)
    ],
    backers: [own(20, 10, 14), investors(60, 45, 3), state(130, 70, [{ kind: "homeCities", count: 13, year: 3, early: 8 }, { kind: "abroad", count: 12, year: 4, early: 3 }], [extra("homeBuilt", 6, 5, 60), extra("abroad", 18, 6, 40, 5)], 190)]
  },
  {
    id: "cn", name: "China", region: "eastAsia", look: { lat: 34, lon: 106, away: 1.95 },
    travellers: 5, rivals: 4, costs: 2, abroad: 3,
    cities: [
      city("bjs", "Beijing", "PEK", 40.08, 116.58, 22, 3800, 5, 5, 4),
      city("sha", "Shanghai", "PVG", 31.14, 121.81, 27, 4000, 5, 4, 5),
      city("can", "Guangzhou", "CAN", 23.39, 113.3, 18, 3800, 4, 4, 4),
      city("ctu", "Chengdu", "TFU", 30.31, 104.44, 16, 4000, 3, 3, 3),
      city("urc", "Urumqi", "URC", 43.91, 87.47, 4, 3600, 2, 2, 1),
      city("szx", "Shenzhen", "SZX", 22.64, 113.81, 17.5, 3800, 4, 4, 4),
      city("ckg", "Chongqing", "CKG", 29.72, 106.64, 10, 3800, 3, 4, 3),
      city("hgh", "Hangzhou", "HGH", 30.23, 120.43, 12, 3600, 4, 4, 3),
      city("wuh", "Wuhan", "WUH", 30.78, 114.21, 11, 3600, 3, 3, 3),
      city("xiy", "Xi'an", "XIY", 34.45, 108.75, 12, 3800, 3, 4, 3),
      city("nkg", "Nanjing", "NKG", 31.74, 118.86, 9, 3600, 3, 3, 3),
      city("kmg", "Kunming", "KMG", 25.1, 102.93, 6, 4500, 3, 3, 3),
      city("cgo", "Zhengzhou", "CGO", 34.52, 113.84, 9, 3600, 2, 3, 2),
      city("csx", "Changsha", "CSX", 28.19, 113.22, 8, 3800, 2, 3, 2),
      city("tao", "Qingdao", "TAO", 36.36, 120.09, 7, 3600, 3, 3, 2),
      city("xmn", "Xiamen", "XMN", 24.54, 118.13, 5, 3400, 3, 3, 3),
      city("hrb", "Harbin", "HRB", 45.62, 126.25, 6, 3200, 2, 2, 2),
      city("she", "Shenyang", "SHE", 41.64, 123.48, 7.5, 3200, 2, 2, 2),
      city("dlc", "Dalian", "DLC", 38.97, 121.54, 5.5, 3300, 2, 3, 3),
      city("hak", "Haikou", "HAK", 19.93, 110.46, 2.9, 3600, 3, 3, 2),
      city("syx", "Sanya", "SYX", 18.3, 109.41, 1, 3400, 3, 4, 3),
      city("kwl", "Guilin", "KWL", 25.22, 110.04, 1.7, 3200, 2, 2, 2),
      city("lxa", "Lhasa", "LXA", 29.3, 90.91, 0.6, 4000, 2, 1, 3)
    ],
    backers: [own(30, 15, 5), investors(95, 45, 3), state(180, 75, [{ kind: "homeCities", count: 18, year: 3, early: 10 }, { kind: "abroad", count: 9, year: 4, early: 4 }], [extra("homeBuilt", 8, 5, 70), extra("abroad", 14, 6, 60, 8)], 260)]
  },
  {
    id: "au", name: "Australia", region: "oceania", look: { lat: -27, lon: 134, away: 2 },
    travellers: 3, rivals: 4, costs: 4, abroad: 2,
    cities: [
      city("syd", "Sydney", "SYD", -33.95, 151.18, 5.5, 3960, 5, 5, 5),
      city("bne", "Brisbane", "BNE", -27.38, 153.12, 2.7, 3560, 4, 4, 3),
      city("per", "Perth", "PER", -31.94, 115.97, 2.3, 3440, 3, 3, 3),
      city("drw", "Darwin", "DRW", -12.41, 130.88, 0.15, 3350, 1, 1, 2),
      city("mel", "Melbourne", "MEL", -37.67, 144.84, 5.2, 3660, 5, 5, 4),
      city("adl", "Adelaide", "ADL", -34.95, 138.53, 1.4, 3100, 3, 3, 3),
      city("ool", "Gold Coast", "OOL", -28.16, 153.5, 0.7, 2490, 3, 4, 2),
      city("cbr", "Canberra", "CBR", -35.31, 149.2, 0.47, 3280, 2, 3, 2),
      city("cns", "Cairns", "CNS", -16.88, 145.75, 0.16, 3160, 3, 3, 2),
      city("hba", "Hobart", "HBA", -42.84, 147.51, 0.25, 2730, 2, 2, 2),
      city("tsv", "Townsville", "TSV", -19.25, 146.77, 0.2, 2440, 1, 2, 2),
      city("asp", "Alice Springs", "ASP", -23.81, 133.9, 0.03, 2440, 1, 1, 2),
      city("ntl", "Newcastle", "NTL", -32.8, 151.83, 0.5, 3060, 1, 2, 1)
    ],
    backers: [own(35, 20, 6), investors(100, 40, 3, [extra("homeCities", 4, 3, 28)]), fund(165, 49, 9, 4, [extra("abroad", 4, 4, 45)])]
  },
  {
    id: "nz", name: "New Zealand", region: "oceania", look: { lat: -41, lon: 173, away: 1.6 },
    travellers: 2, rivals: 2, costs: 3, abroad: 1,
    cities: [
      city("akl", "Auckland", "AKL", -37.01, 174.79, 1.7, 3640, 4, 4, 3),
      city("wlg", "Wellington", "WLG", -41.33, 174.81, 0.4, 1950, 3, 3, 3),
      city("chc", "Christchurch", "CHC", -43.49, 172.53, 0.5, 3290, 2, 2, 2),
      city("zqn", "Queenstown", "ZQN", -45.02, 168.74, 0.05, 1890, 3, 3, 4),
      city("dud", "Dunedin", "DUD", -45.93, 170.2, 0.13, 1900, 1, 1, 1),
      city("hlz", "Hamilton", "HLZ", -37.87, 175.33, 0.19, 2200, 1, 1, 1),
      city("nsn", "Nelson", "NSN", -41.3, 173.22, 0.07, 1350, 1, 2, 1)
    ],
    backers: [own(28, 15, 7), investors(70, 40, 3), state(105, 51, [{ kind: "homeCities", count: 5, year: 3, early: 3 }], [extra("abroad", 8, 6, 60, 5)], 150)]
  },
  {
    id: "jp", name: "Japan", region: "eastAsia", look: { lat: 36.5, lon: 137.5, away: 1.65 },
    travellers: 5, rivals: 4, costs: 4, abroad: 3,
    cities: [
      city("hnd", "Tokyo", "HND", 35.55, 139.78, 37, 3360, 5, 5, 5),
      city("kix", "Osaka", "KIX", 34.43, 135.24, 19, 4000, 5, 4, 4),
      city("ngo", "Nagoya", "NGO", 34.86, 136.81, 9.5, 3500, 4, 3, 3),
      city("fuk", "Fukuoka", "FUK", 33.59, 130.45, 5.5, 2800, 4, 5, 3),
      city("cts", "Sapporo", "CTS", 42.78, 141.69, 2.6, 3000, 4, 4, 3),
      city("oka", "Okinawa", "OKA", 26.2, 127.65, 1.2, 3000, 4, 4, 3),
      city("hij", "Hiroshima", "HIJ", 34.44, 132.92, 2, 3000, 2, 2, 2),
      city("sdj", "Sendai", "SDJ", 38.14, 140.92, 2.3, 3000, 2, 2, 2),
      city("koj", "Kagoshima", "KOJ", 31.8, 130.72, 1, 3000, 2, 3, 2),
      city("kmj", "Kumamoto", "KMJ", 32.84, 130.86, 1, 3000, 2, 2, 1),
      city("kmq", "Komatsu", "KMQ", 36.39, 136.41, 0.75, 2700, 1, 2, 1),
      city("kij", "Niigata", "KIJ", 37.96, 139.11, 1, 2500, 1, 1, 1),
      city("myj", "Matsuyama", "MYJ", 33.83, 132.7, 0.6, 2500, 1, 2, 1)
    ],
    backers: [own(35, 20, 2), investors(115, 40, 3, [extra("abroad", 4, 4, 35)]), fund(200, 49, 11, 4, [extra("homeCities", 7, 3, 35)])]
  },
  {
    id: "se", name: "Sweden", region: "nordic", look: { lat: 62.5, lon: 16.5, away: 1.6 },
    travellers: 3, rivals: 3, costs: 5, abroad: 5,
    cities: [
      city("arn", "Stockholm", "ARN", 59.65, 17.92, 2.4, 3300, 4, 4, 4),
      city("got", "Gothenburg", "GOT", 57.66, 12.28, 1.1, 3300, 3, 3, 3),
      city("mmx", "Malmo", "MMX", 55.54, 13.37, 0.7, 2800, 2, 2, 1),
      city("lla", "Lulea", "LLA", 65.54, 22.12, 0.08, 3350, 2, 1, 2),
      city("ume", "Umea", "UME", 63.79, 20.28, 0.13, 2300, 1, 1, 2),
      city("vby", "Visby", "VBY", 57.66, 18.35, 0.06, 2000, 1, 1, 1),
      city("krn", "Kiruna", "KRN", 67.82, 20.34, 0.02, 2500, 1, 1, 2),
      city("vxo", "Vaxjo", "VXO", 56.93, 14.73, 0.1, 2100, 1, 1, 1)
    ],
    backers: [own(30, 18, 5), investors(85, 40, 3, [extra("abroad", 6, 3, 25)]), fund(145, 49, 9, 4, [extra("homeCities", 6, 3, 28)])]
  },
  {
    id: "no", name: "Norway", region: "nordic", look: { lat: 65, lon: 13, away: 1.65 },
    travellers: 4, rivals: 3, costs: 5, abroad: 4,
    cities: [
      city("osl", "Oslo", "OSL", 60.19, 11.1, 1.6, 3600, 4, 4, 4),
      city("bgo", "Bergen", "BGO", 60.29, 5.22, 0.42, 2990, 3, 3, 3),
      city("trd", "Trondheim", "TRD", 63.46, 10.92, 0.28, 3000, 3, 3, 3),
      city("svg", "Stavanger", "SVG", 58.88, 5.64, 0.36, 2700, 3, 3, 3),
      city("tos", "Tromso", "TOS", 69.68, 18.92, 0.08, 2390, 2, 2, 3),
      city("boo", "Bodo", "BOO", 67.27, 14.37, 0.05, 2790, 2, 2, 2),
      city("krs", "Kristiansand", "KRS", 58.2, 8.09, 0.12, 2030, 1, 1, 1),
      city("aes", "Alesund", "AES", 62.56, 6.12, 0.06, 2310, 1, 1, 2),
      city("lyr", "Longyearbyen", "LYR", 78.25, 15.47, 0.0025, 2480, 1, 1, 3)
    ],
    backers: [own(32, 18, 5), investors(90, 40, 3, [extra("homeCities", 6, 3, 25)]), fund(150, 49, 9, 4, [extra("abroad", 8, 4, 35)])]
  },
  {
    id: "dk", name: "Denmark", region: "nordic", look: { lat: 56, lon: 11, away: 1.3 },
    travellers: 3, rivals: 4, costs: 5, abroad: 5,
    cities: [
      city("cph", "Copenhagen", "CPH", 55.62, 12.65, 2.1, 3600, 4, 5, 4),
      city("bll", "Billund", "BLL", 55.74, 9.15, 0.4, 3100, 3, 3, 2),
      city("aar", "Aarhus", "AAR", 56.3, 10.62, 0.36, 2780, 1, 2, 2),
      city("aal", "Aalborg", "AAL", 57.09, 9.85, 0.22, 2650, 2, 2, 1),
      city("rnn", "Bornholm", "RNN", 55.06, 14.76, 0.04, 2000, 1, 1, 1)
    ],
    backers: [own(30, 18, 5), investors(88, 40, 3, [extra("abroad", 6, 3, 25)]), fund(150, 49, 9, 4, [extra("abroad", 10, 4, 38)])]
  },
  {
    id: "fi", name: "Finland", region: "nordic", look: { lat: 64.3, lon: 26, away: 1.45 },
    travellers: 2, rivals: 2, costs: 4, abroad: 5,
    cities: [
      city("hel", "Helsinki", "HEL", 60.32, 24.96, 1.6, 3500, 4, 4, 3),
      city("tmp", "Tampere", "TMP", 61.41, 23.6, 0.42, 2700, 1, 2, 1),
      city("tku", "Turku", "TKU", 60.51, 22.26, 0.34, 2500, 1, 2, 1),
      city("oul", "Oulu", "OUL", 64.93, 25.35, 0.26, 2500, 2, 2, 2),
      city("rvn", "Rovaniemi", "RVN", 66.56, 25.83, 0.065, 3000, 3, 3, 2),
      city("vaa", "Vaasa", "VAA", 63.05, 21.76, 0.07, 2480, 1, 1, 1),
      city("kuo", "Kuopio", "KUO", 63.01, 27.8, 0.12, 2800, 1, 1, 1)
    ],
    backers: [own(28, 16, 5), investors(75, 40, 3, [extra("abroad", 6, 3, 24)]), fund(125, 49, 8, 4, [extra("abroad", 10, 4, 36)])]
  },
  {
    id: "ch", name: "Switzerland", region: "europe", look: { lat: 46.8, lon: 8.2, away: 1.24 },
    travellers: 4, rivals: 4, costs: 5, abroad: 5,
    cities: [
      city("zrh", "Zurich", "ZRH", 47.46, 8.55, 1.6, 3700, 5, 5, 5),
      city("gva", "Geneva", "GVA", 46.24, 6.11, 1, 3900, 4, 4, 4),
      city("bsl", "Basel", "BSL", 47.59, 7.53, 0.9, 3900, 3, 4, 3),
      city("brn", "Bern", "BRN", 46.91, 7.5, 0.42, 1730, 1, 1, 2),
      city("lug", "Lugano", "LUG", 46, 8.91, 0.15, 1420, 1, 1, 2)
    ],
    backers: [own(40, 22, 3), investors(115, 40, 3, [extra("abroad", 8, 3, 32)]), fund(195, 49, 9, 4, [extra("abroad", 14, 4, 50)])]
  },
  {
    id: "by", name: "Belarus", region: "russia", look: { lat: 53.6, lon: 28, away: 1.3 },
    travellers: 2, rivals: 1, costs: 2, abroad: 2,
    cities: [
      city("msq", "Minsk", "MSQ", 53.88, 28.03, 2, 3640, 4, 2, 2),
      city("gme", "Gomel", "GME", 52.53, 31.02, 0.5, 2570, 1, 1, 1),
      city("bqt", "Brest", "BQT", 52.11, 23.9, 0.34, 2620, 1, 1, 1),
      city("gna", "Grodno", "GNA", 53.6, 24.05, 0.36, 2560, 1, 1, 1),
      city("vtb", "Vitebsk", "VTB", 55.13, 30.35, 0.36, 2620, 1, 1, 1),
      city("mvq", "Mogilev", "MVQ", 53.95, 30.1, 0.35, 2570, 1, 1, 1)
    ],
    backers: [own(20, 10, 12), investors(35, 45, 3), state(80, 75, [{ kind: "abroad", count: 18, year: 4, early: 5 }], [extra("abroad", 24, 6, 35, 10), extra("homeCities", 4, 3, 15)], 110)]
  }
];
