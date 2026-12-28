import { COUNTRIES, UNION, type City, type Country, type Rating } from "./world.js";

// Everywhere an airline can fly: the home cities of world.ts, and the rest of the
// world, where no airline of the player's starts (yet).

export interface Place extends City {
  /** The country's id for a home country, its name for the others. */
  country: string;
  countryName: string;
}

type Row = [country: string, name: string, airport: string, lat: number, lon: number, people: number, runway: number, travellers: Rating, rivals: Rating, fees: Rating];
const REST: Row[] = [
  ["United Kingdom", "London", "LHR", 51.47, -0.45, 14.8, 3900, 5, 5, 5],
  ["United Kingdom", "Manchester", "MAN", 53.35, -2.27, 2.8, 3050, 4, 4, 3],
  ["United Kingdom", "Edinburgh", "EDI", 55.95, -3.37, 0.9, 2560, 3, 4, 3],
  ["Ireland", "Dublin", "DUB", 53.42, -6.27, 2, 3110, 4, 5, 3],
  ["Netherlands", "Amsterdam", "AMS", 52.31, 4.76, 2.5, 3800, 5, 5, 5],
  ["Belgium", "Brussels", "BRU", 50.9, 4.48, 2.1, 3640, 4, 4, 4],
  ["Austria", "Vienna", "VIE", 48.11, 16.57, 2.9, 3600, 4, 4, 4],
  ["Italy", "Rome", "FCO", 41.8, 12.25, 4.3, 3900, 5, 4, 4],
  ["Italy", "Milan", "MXP", 45.63, 8.72, 5.2, 3920, 4, 4, 4],
  ["Italy", "Naples", "NAP", 40.88, 14.29, 3, 2650, 3, 4, 3],
  ["Portugal", "Lisbon", "LIS", 38.77, -9.13, 2.9, 3800, 4, 4, 4],
  ["Greece", "Athens", "ATH", 37.94, 23.95, 3.2, 4000, 4, 4, 3],
  ["Czechia", "Prague", "PRG", 50.1, 14.26, 2.2, 3720, 3, 3, 3],
  ["Hungary", "Budapest", "BUD", 47.43, 19.26, 2.5, 3710, 3, 4, 2],
  ["Romania", "Bucharest", "OTP", 44.57, 26.08, 2.2, 3500, 3, 4, 2],
  ["Iceland", "Reykjavik", "KEF", 63.98, -22.61, 0.24, 3060, 3, 3, 3],
  ["Turkey", "Istanbul", "IST", 41.28, 28.75, 15.8, 4100, 5, 5, 3],
  ["Turkey", "Antalya", "AYT", 36.9, 30.8, 1.3, 3400, 4, 5, 2],
  ["Georgia", "Tbilisi", "TBS", 41.67, 44.95, 1.2, 3000, 2, 2, 2],
  ["Armenia", "Yerevan", "EVN", 40.15, 44.4, 1.1, 3850, 2, 2, 2],
  ["Azerbaijan", "Baku", "GYD", 40.47, 50.05, 2.4, 4000, 3, 3, 2],
  ["Kazakhstan", "Almaty", "ALA", 43.35, 77.04, 2.2, 4500, 3, 3, 2],
  ["Uzbekistan", "Tashkent", "TAS", 41.26, 69.28, 2.9, 4000, 3, 3, 2],
  ["Israel", "Tel Aviv", "TLV", 32.01, 34.89, 4.2, 4060, 4, 4, 4],
  ["Jordan", "Amman", "AMM", 31.72, 35.99, 4, 3660, 3, 3, 3],
  ["Kuwait", "Kuwait City", "KWI", 29.23, 47.97, 3.1, 3500, 3, 3, 3],
  ["Bahrain", "Manama", "BAH", 26.27, 50.63, 0.7, 3960, 3, 4, 3],
  ["Oman", "Muscat", "MCT", 23.59, 58.28, 1.6, 4000, 3, 3, 2],
  ["Egypt", "Cairo", "CAI", 30.12, 31.41, 21, 4000, 4, 4, 3],
  ["Morocco", "Casablanca", "CMN", 33.37, -7.59, 3.8, 3720, 3, 3, 2],
  ["Tunisia", "Tunis", "TUN", 36.85, 10.23, 2.4, 3200, 2, 3, 1],
  ["Nigeria", "Lagos", "LOS", 6.58, 3.32, 15, 3900, 4, 3, 3],
  ["Kenya", "Nairobi", "NBO", -1.32, 36.93, 5, 4120, 3, 3, 3],
  ["Ethiopia", "Addis Ababa", "ADD", 8.98, 38.8, 5, 3800, 3, 4, 2],
  ["South Africa", "Johannesburg", "JNB", -26.14, 28.25, 10, 4420, 4, 4, 3],
  ["South Africa", "Cape Town", "CPT", -33.97, 18.6, 4.8, 3200, 4, 3, 3],
  ["India", "Delhi", "DEL", 28.57, 77.1, 32, 4430, 5, 5, 3],
  ["India", "Mumbai", "BOM", 19.09, 72.87, 21, 3450, 5, 5, 4],
  ["India", "Bangalore", "BLR", 13.2, 77.71, 13, 4000, 4, 4, 3],
  ["Pakistan", "Karachi", "KHI", 24.91, 67.16, 17, 3400, 3, 3, 2],
  ["Bangladesh", "Dhaka", "DAC", 23.84, 90.4, 22, 3200, 4, 3, 2],
  ["Sri Lanka", "Colombo", "CMB", 7.18, 79.88, 2.4, 3350, 3, 3, 2],
  ["Nepal", "Kathmandu", "KTM", 27.7, 85.36, 1.5, 3350, 3, 2, 2],
  ["Maldives", "Male", "MLE", 4.19, 73.53, 0.2, 3400, 4, 3, 4],
  ["Thailand", "Bangkok", "BKK", 13.69, 100.75, 11, 4000, 5, 5, 3],
  ["Thailand", "Phuket", "HKT", 8.11, 98.32, 0.4, 3000, 4, 4, 2],
  ["Singapore", "Singapore", "SIN", 1.36, 103.99, 5.9, 4000, 5, 5, 4],
  ["Malaysia", "Kuala Lumpur", "KUL", 2.75, 101.71, 8, 4120, 4, 5, 2],
  ["Indonesia", "Jakarta", "CGK", -6.13, 106.66, 33, 3660, 4, 4, 2],
  ["Indonesia", "Bali", "DPS", -8.75, 115.17, 2, 3000, 4, 4, 2],
  ["Philippines", "Manila", "MNL", 14.51, 121.02, 14, 3740, 4, 4, 3],
  ["Vietnam", "Ho Chi Minh City", "SGN", 10.82, 106.65, 9.5, 3800, 4, 4, 2],
  ["South Korea", "Seoul", "ICN", 37.46, 126.44, 25, 4000, 5, 5, 4],
  ["Taiwan", "Taipei", "TPE", 25.08, 121.23, 7, 3660, 4, 4, 3],
  ["Hong Kong", "Hong Kong", "HKG", 22.31, 113.91, 7.4, 3800, 5, 5, 5],
  ["Mongolia", "Ulaanbaatar", "UBN", 47.65, 106.82, 1.6, 3600, 2, 2, 2],
  ["Mexico", "Mexico City", "MEX", 19.44, -99.07, 22, 3950, 5, 4, 3],
  ["Mexico", "Cancun", "CUN", 21.04, -86.87, 0.9, 3500, 4, 5, 2],
  ["Cuba", "Havana", "HAV", 22.99, -82.41, 2.1, 4000, 3, 2, 2],
  ["Colombia", "Bogota", "BOG", 4.7, -74.15, 11, 3800, 4, 4, 3],
  ["Peru", "Lima", "LIM", -12.02, -77.11, 11, 3500, 4, 4, 3],
  ["Chile", "Santiago de Chile", "SCL", -33.39, -70.79, 6.9, 3800, 4, 4, 3],
  ["Argentina", "Buenos Aires", "EZE", -34.82, -58.54, 15, 3300, 4, 4, 3],
  ["Brazil", "Sao Paulo", "GRU", -23.43, -46.47, 22, 3700, 5, 5, 4],
  ["Brazil", "Rio de Janeiro", "GIG", -22.81, -43.25, 13, 4000, 4, 4, 3],
  ["Panama", "Panama City", "PTY", 9.07, -79.38, 2, 3050, 3, 3, 3],
  ["Fiji", "Nadi", "NAN", -17.76, 177.44, 0.1, 3270, 3, 3, 2]
];

export const PLACES: readonly Place[] = [
  ...COUNTRIES.flatMap(({ id, name, cities }) => cities.map((city) => ({ ...city, country: id, countryName: name }))),
  ...REST.map(([country, name, airport, lat, lon, people, runway, travellers, rivals, fees]) =>
    ({ id: airport.toLowerCase(), country, countryName: country, name, airport, lat, lon, people, runway, travellers, rivals, fees }))
];
const BY_ID = new Map(PLACES.map((place) => [place.id, place]));
export const placeOf = (id: string): Place | undefined => BY_ID.get(id);

const RADIANS = Math.PI / 180;
/** Kilometres over the ground. */
export function distance(one: { lat: number; lon: number }, two: { lat: number; lon: number }): number {
  const part = Math.sin(((two.lat - one.lat) * RADIANS) / 2) ** 2 + Math.cos(one.lat * RADIANS) * Math.cos(two.lat * RADIANS) * Math.sin(((two.lon - one.lon) * RADIANS) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(part));
}

const EUROPE = new Set(UNION);
/** Countries whose skies are shut to an airline from here, as things are in 2026. */
const SHUT: Record<string, (country: string) => boolean> = {
  ru: (country) => EUROPE.has(country) || ["us", "ca", "jp", "au", "nz", "United Kingdom"].includes(country),
  by: (country) => EUROPE.has(country) || ["us", "ca", "United Kingdom"].includes(country)
};
/** Whether an airline of one country may fly to the other. */
export const mayFly = (home: string, to: string): boolean => !SHUT[home]?.(to) && !SHUT[to]?.(home);

/** What an airline meets in a country. Nobody starts in some of them, but an airline
 *  from the European Union can fly from there. */
export type Land = Pick<Country, "travellers" | "costs" | "abroad">;
const COSTS: Record<string, Country["costs"]> = { Netherlands: 5, Belgium: 5, Austria: 5, Iceland: 5, Ireland: 4, Italy: 4, Portugal: 3, Greece: 3, Czechia: 3, Hungary: 2, Romania: 2 };
export const landOf = (country: string): Land => COUNTRIES.find(({ id }) => id === country) ?? { travellers: 3, costs: COSTS[country] ?? 3, abroad: 5 };
