import { STANDARD_ENGINES, soldIn, type EngineName } from "../design/catalog.js";
import { COUNTRIES } from "./world.js";
import { modelFrom, type Model, type Power, type Spec } from "./market.js";
import { STANDARD_RIVALS, type Named } from "./rivals.js";

// The player's own aircraft and airlines, read from a table that any spreadsheet can
// write. A list that has anything wrong is refused whole, with the lines to mend.

export type Wrong =
  | { code: "empty" | "tooMany" }
  | { code: "column"; column: string }
  | { code: "missing" | "twice"; line: number; column: string }
  | { code: "number"; line: number; column: string; low: number; high: number }
  | { code: "choice"; line: number; column: string; choices: string };
export type Read<Item> = { items: Item[]; wrong?: undefined } | { items?: undefined; wrong: Wrong[] };

export const MOST = 300;
const LONGEST = 40;
/** Columns a list may leave out: without them an aircraft is always on sale. */
const SALE = { from: "first_year", until: "last_year" } as const;
const YEARS = { low: 1900, high: 2100 };

/** Rows of a table: commas, semicolons or tabs, whichever the first line uses. */
export function rowsOf(text: string): string[][] {
  const plain = text.replace(/^\uFEFF/, "");
  const top = plain.split(/\r?\n/, 1)[0]!;
  const mark = [";", "\t", ","].map((each) => ({ each, count: top.split(each).length })).sort((one, two) => two.count - one.count)[0]!.each;
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let at = 0; at < plain.length; at += 1) {
    const letter = plain[at]!;
    const row = rows.at(-1)!;
    if (quoted) {
      if (letter !== '"') row[row.length - 1] += letter;
      else if (plain[at + 1] === '"') { row[row.length - 1] += '"'; at += 1; }
      else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === mark) row.push("");
    else if (letter === "\n") rows.push([""]);
    else if (letter !== "\r") row[row.length - 1] += letter;
  }
  return rows.map((row) => row.map((cell) => cell.trim()));
}

const cell = (value: string | number): string => (/[",;\t\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value));
const table = (rows: (string | number)[][]): string => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

const heading = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
/** The rows by column name, with the line each stands on. */
function lines(text: string, needed: string[]): { rows: { line: number; at: (column: string) => string }[]; wrong: Wrong[] } {
  const [top = [], ...rest] = rowsOf(text);
  const columns = top.map(heading);
  const wrong: Wrong[] = needed.filter((column) => !columns.includes(column)).map((column) => ({ code: "column", column }));
  const rows = rest.map((row, index) => ({ line: index + 2, row })).filter(({ row }) => row.some(Boolean))
    .map(({ line, row }) => ({ line, at: (column: string) => row[columns.indexOf(column)] ?? "" }));
  if (!wrong.length && !rows.length) wrong.push({ code: "empty" });
  if (rows.length > MOST) wrong.push({ code: "tooMany" });
  return { rows, wrong };
}

/** A home country by its name or id; any other name stays as it is. */
const countryOf = (text: string): string => COUNTRIES.find(({ id, name }) => id === text.toLowerCase() || name.toLowerCase() === text.toLowerCase())?.id ?? text.slice(0, LONGEST);
export const countryName = (id: string): string => COUNTRIES.find((country) => country.id === id)?.name ?? id;

const POWERS: Power[] = ["wing", "tail", "propeller"];
type Numbers = "seats" | "business" | "range" | "runway" | "speed" | "weight" | "fuel" | "price" | "length" | "width" | "span";
/** Each number's column and the values that make an airliner. */
const NUMBERS: Record<Numbers, { column: string; low: number; high: number; needed: boolean }> = {
  seats: { column: "seats", low: 4, high: 1000, needed: true },
  business: { column: "business_seats", low: 0, high: 500, needed: false },
  range: { column: "range_km", low: 200, high: 25000, needed: true },
  runway: { column: "runway_m", low: 200, high: 5000, needed: true },
  speed: { column: "speed_kmh", low: 200, high: 3000, needed: true },
  weight: { column: "takeoff_weight_t", low: 2, high: 1500, needed: true },
  fuel: { column: "fuel_l_per_seat_100km", low: 0.3, high: 30, needed: true },
  price: { column: "price_million_usd", low: 0.5, high: 5000, needed: true },
  length: { column: "length_m", low: 8, high: 120, needed: false },
  width: { column: "body_width_m", low: 1.5, high: 12, needed: false },
  span: { column: "wingspan_m", low: 8, high: 120, needed: false }
};
const numberOf = (text: string): number => (/^-?\d+([.,]\d+)?$/.test(text.replace(/\s/g, "")) ? Number(text.replace(/\s/g, "").replace(",", ".")) : Number.NaN);
const slug = (text: string): string => text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);

export function readAircraft(text: string): Read<Model> {
  const { rows, wrong } = lines(text, ["name", ...Object.values(NUMBERS).filter(({ needed }) => needed).map(({ column }) => column)]);
  if (wrong.length) return { wrong };
  const items: Model[] = [];
  const ids = new Set<string>();
  for (const { line, at } of rows) {
    const before = wrong.length;
    const name = at("name").slice(0, LONGEST);
    if (!name) wrong.push({ code: "missing", line, column: "name" });
    const got = {} as Record<Numbers, number>;
    const fill = (key: Numbers, value: number): void => { if (Number.isNaN(got[key])) got[key] = value; };
    for (const key of Object.keys(NUMBERS) as Numbers[]) {
      const { column, low, high, needed } = NUMBERS[key];
      const written = at(column);
      got[key] = numberOf(written);
      if (written ? !(got[key] >= low && got[key] <= high) : needed) wrong.push(written ? { code: "number", line, column, low, high } : { code: "missing", line, column });
    }
    const power = (at("engine_place").toLowerCase() || "wing") as Power;
    if (!POWERS.includes(power)) wrong.push({ code: "choice", line, column: "engine_place", choices: POWERS.join(", ") });
    const engines = at("engines") || "2";
    if (engines !== "2" && engines !== "4") wrong.push({ code: "choice", line, column: "engines", choices: "2, 4" });
    const id = slug(at("id") || `${at("maker")} ${name}`) || `line-${line}`;
    if (ids.has(id)) wrong.push({ code: "twice", line, column: at("id") ? "id" : "name" });
    ids.add(id);
    // What a short list leaves out is guessed from the number of seats.
    const wide = got.seats > 235;
    fill("width", wide ? 5.8 : got.seats > 100 ? 3.8 : 2.9);
    fill("business", Math.round(got.seats * (got.width >= 5 ? 0.1 : got.seats > 100 ? 0.04 : 0)));
    fill("length", got.width >= 5 ? 28 + got.seats * 0.11 : 13 + got.seats * 0.145);
    fill("span", Math.sqrt(got.weight) * (got.width >= 5 ? 3.9 : 4));
    const sale: Pick<Spec, "from" | "until"> = {};
    for (const key of ["from", "until"] as const) {
      const written = at(SALE[key]);
      if (!written) continue;
      const year = numberOf(written);
      const low = key === "until" ? (sale.from ?? YEARS.low) : YEARS.low;
      if (Number.isInteger(year) && year >= low && year <= YEARS.high) sale[key] = year;
      else wrong.push({ code: "number", line, column: SALE[key], low, high: YEARS.high });
    }
    if (got.business > got.seats) wrong.push({ code: "number", line, column: NUMBERS.business.column, low: 0, high: got.seats });
    if (wrong.length > before) continue;
    const spec: Spec = { id, maker: at("maker").slice(0, LONGEST), name, country: countryOf(at("country")), ...got, seats: Math.round(got.seats), business: Math.round(got.business), engines: engines === "4" ? 4 : 2, power, ...sale };
    items.push(modelFrom(spec));
  }
  return wrong.length ? { wrong } : { items };
}

export function writeAircraft(models: readonly Model[]): string {
  // A list that says nothing of years is written as it came.
  const years = models.some(({ from, until }) => from !== undefined || until !== undefined);
  return table([
    ["id", "maker", "name", "country", ...Object.values(NUMBERS).map(({ column }) => column), "engines", "engine_place", ...(years ? Object.values(SALE) : [])],
    ...models.map((model) => [model.id, model.maker, model.name, countryName(model.country), ...(Object.keys(NUMBERS) as Numbers[]).map((key) => Math.round(model[key] * 100) / 100), model.engines, model.power, ...(years ? [model.from ?? "", model.until ?? ""] : [])])
  ]);
}

export function readAirlines(text: string): Read<Named> {
  const { rows, wrong } = lines(text, ["name"]);
  if (wrong.length) return { wrong };
  const items: Named[] = [];
  const names = new Set<string>();
  for (const { line, at } of rows) {
    const name = at("name").slice(0, LONGEST);
    const kind = at("kind").toLowerCase() || "large";
    const country = at("country") ? countryOf(at("country")) : "";
    if (!name) wrong.push({ code: "missing", line, column: "name" });
    else if (kind !== "cheap" && kind !== "large") wrong.push({ code: "choice", line, column: "kind", choices: "large, cheap" });
    else if (country && !COUNTRIES.some(({ id }) => id === country)) wrong.push({ code: "choice", line, column: "country", choices: COUNTRIES.map((each) => each.name).join(", ") });
    else if (names.has(`${country} ${name}`)) wrong.push({ code: "twice", line, column: "name" });
    else items.push({ name, kind, country });
    names.add(`${country} ${name}`);
  }
  return wrong.length ? { wrong } : { items };
}

/** Names for the game's engines, each by its id. The other columns only help to choose. */
export function readEngines(text: string): Read<EngineName> {
  const { rows, wrong } = lines(text, ["id", "name"]);
  if (wrong.length) return { wrong };
  const items: EngineName[] = [];
  for (const { line, at } of rows) {
    const id = at("id").toLowerCase();
    const name = at("name").slice(0, LONGEST);
    const engine = STANDARD_ENGINES.find((each) => each.id === id);
    if (!id || !name) wrong.push({ code: "missing", line, column: id ? "name" : "id" });
    else if (!engine) wrong.push({ code: "choice", line, column: "id", choices: STANDARD_ENGINES.map((each) => each.id).join(", ") });
    else if (items.some((each) => each.id === id)) wrong.push({ code: "twice", line, column: "id" });
    else items.push({ id, maker: at("maker").slice(0, LONGEST) || engine.maker, name });
  }
  return wrong.length ? { wrong } : { items };
}
export const standardEngines = (): EngineName[] => STANDARD_ENGINES.map(({ id, maker, name }) => ({ id, maker, name }));
export const writeEngines = (list: readonly EngineName[]): string => table([["id", "maker", "name", "thrust_kn", "fan_m", "first_year", "last_year"], ...list.map(({ id, maker, name }) => {
  const { thrust, fan } = STANDARD_ENGINES.find((each) => each.id === id)!;
  const { from, until } = soldIn(id);
  return [id, maker, name, thrust, fan, from, until ?? ""];
})]);

export const standardAirlines = (): Named[] => COUNTRIES.flatMap(({ id }) => STANDARD_RIVALS[id]!.map((rival) => ({ ...rival, country: id })));
export const writeAirlines = (list: readonly Named[]): string => table([["name", "country", "kind"], ...list.map(({ name, country, kind }) => [name, country && countryName(country), kind])]);

/** Home countries whose governments ask for home-built aircraft the list doesn't have. */
export const withoutMakers = (models: readonly Model[]): string[] => COUNTRIES
  .filter(({ id, backers }) => backers.some(({ pledges, extras }) => [...pledges, ...extras.map(({ pledge }) => pledge)].some(({ kind }) => kind === "homeBuilt")) && !models.some(({ country }) => country === id))
  .map(({ id }) => id);
