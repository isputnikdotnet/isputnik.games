import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import { begin, buy, rent, soundState, type State } from "../../src/aviation/airline/game.ts";
import { MOST, readAircraft, readAirlines, readEngines, standardAirlines, standardEngines, withoutMakers, writeAircraft, writeAirlines, writeEngines } from "../../src/aviation/airline/lists.ts";
import { MODELS, STANDARD, modelOf, sell } from "../../src/aviation/airline/market.ts";
import { ENGINES, engineOf, enginesIn, makersIn, nameEngines } from "../../src/aviation/design/catalog.ts";
import { suggest } from "../../src/aviation/design/suggest.ts";
import { STANDARD_RIVALS, nameRivals, rivalsOf } from "../../src/aviation/airline/rivals.ts";

afterEach(() => { sell(STANDARD); nameRivals([]); nameEngines([]); });
const HEAD = "name,seats,range_km,runway_m,speed_kmh,takeoff_weight_t,fuel_l_per_seat_100km,price_million_usd";

test("the game's own lists come back as they were written", () => {
  assert.deepEqual(readAircraft(writeAircraft(STANDARD)).items, [...STANDARD]);
  assert.deepEqual(readAirlines(writeAirlines(standardAirlines())).items, standardAirlines());
});

test("a short list is enough, and the rest is guessed", () => {
  const { items } = readAircraft(`${HEAD}\nSmall One,70,1500,1300,510,23,2,20\nBig One,300,13000,2700,900,250,2.4,130\n`);
  assert.deepEqual(items!.map(({ id, aisles, business, engines }) => [id, aisles, business, engines]), [["small-one", 1, 0, 2], ["big-one", 2, 30, 2]]);
  assert.ok(items![1]!.length > 50 && items![1]!.length < 72 && items![1]!.span > 50 && items![1]!.span < 70);
});

test("a European spreadsheet's semicolons, decimal commas and quotes are read", () => {
  const { items } = readAircraft(`\uFEFF"Name";Seats;Range km;Runway m;Speed kmh;Takeoff weight t;Fuel l per seat 100km;Price million USD;Country\r\n"The ""Swift""; long";180;6 300;2000;830;79,5;2,1;50;Russia\r\n\r\n`);
  const [one] = items!;
  assert.deepEqual([one!.name, one!.range, one!.weight, one!.fuel, one!.country], ['The "Swift"; long', 6300, 79.5, 2.1, "ru"]);
});

test("mistakes are named with their line, and nothing is taken", () => {
  assert.deepEqual(readAircraft("name,seats\nX,100").wrong!.map(({ code }) => code), ["column", "column", "column", "column", "column", "column"]);
  assert.deepEqual(readAircraft(HEAD).wrong, [{ code: "empty" }]);
  assert.deepEqual(readAircraft(`${HEAD}\nA,100,3000,1500,800,50,2,30\nA,many,3000,1500,800,50,,30\n`).wrong, [
    { code: "number", line: 3, column: "seats", low: 4, high: 1000 }, { code: "missing", line: 3, column: "fuel_l_per_seat_100km" }, { code: "twice", line: 3, column: "name" }]);
  assert.equal(readAircraft(`${HEAD}\n${"A,100,3000,1500,800,50,2,30\n".repeat(MOST + 1)}`).wrong![0]!.code, "tooMany");
  assert.equal(readAirlines("name,kind\nX,huge").wrong![0]!.code, "choice");
  assert.equal(readAirlines("name,country\nX,Atlantis").wrong![0]!.code, "choice");
});

test("a new list is on sale while old aircraft keep flying", () => {
  const { home, state } = begin({ country: "us", city: "nyc", backer: "fund", extras: [] })!;
  const had = rent(state, "ax180").state!;
  sell(readAircraft(`${HEAD}\nMine,150,6000,2000,830,75,2,45\n`).items!);
  assert.deepEqual(MODELS.map(({ id }) => id), ["mine"]);
  const both = buy(had, "mine").state!;
  assert.deepEqual(both.fleet.map(({ model }) => model), ["mine", "ax180"]);
  assert.deepEqual(soundState(home, JSON.parse(JSON.stringify(both)))!.fleet, both.fleet);
  const mine = modelOf("mine");
  sell(STANDARD, [mine]);
  assert.ok(soundState(home, both), "a list that is gone still flies what it sold");
  sell(STANDARD);
  assert.equal(soundState(home, both), null);
});

test("the first list's aircraft become today's nearest", () => {
  const { home, state } = begin({ country: "pl", city: "waw", backer: "own", extras: [] })!;
  const old: State = { ...state, fleet: [{ model: "l190", owned: 0, rented: 2 }], routes: [{ to: "lhr", model: "l190", flights: 7, price: 1, opened: 0 }] };
  const now = soundState(home, old)!;
  assert.deepEqual([now.fleet[0]!.model, now.routes[0]!.model], ["lr168", "lr168"]);
});

test("the player's airlines are the rivals in their countries only", () => {
  nameRivals(readAirlines("name,country,kind\nBig Bird,Spain,large\n").items!);
  assert.deepEqual(rivalsOf("es").map(({ name }) => name), ["Big Bird"]);
  assert.equal(rivalsOf("fr"), STANDARD_RIVALS.fr);
  nameRivals(readAirlines("name,kind\nWorldwide,cheap\n").items!);
  assert.equal(rivalsOf("fr")[0]!.name, "Worldwide");
  const { home, state } = begin({ country: "es", city: "mad", backer: "own", extras: [] })!;
  const fought: State = { ...rent(state, "ax180").state!, routes: [{ to: "lhr", model: "ax180", flights: 7, price: 1, opened: 0, foe: { rival: "Castellana", since: 0, weary: 0 } }] };
  assert.equal(soundState(home, fought)!.routes[0]!.foe, undefined);
});

test("a list without a country's aircraft says so", () => {
  assert.deepEqual(withoutMakers(STANDARD), []);
  assert.deepEqual(withoutMakers(STANDARD.filter(({ country }) => country !== "cn")), ["cn"]);
});

test("engines get the player's makers and names, and fly as before", () => {
  assert.deepEqual(readEngines(writeEngines(standardEngines())).items, standardEngines());
  const wishes = { passengers: 180, kind: "any", distance: 5000, airport: "most", comfort: "standard" } as const;
  const before = suggest(wishes, "thrifty")!;
  nameEngines(readEngines("id,maker,name\nM130,New Works,NW-1\nf105,,Old One\n").items!);
  const engine = engineOf({ engine: "m130", ownThrust: 0, ownTech: "modern" });
  assert.deepEqual(engine, { ...ENGINES.find(({ id }) => id === "m130")!, maker: "New Works", name: "NW-1" });
  assert.deepEqual(suggest(wishes, "thrifty")!.design, before.design);
  assert.equal(suggest(wishes, "thrifty", { maker: "New Works" })!.design.engine, "m130");
  assert.deepEqual(makersIn(2026), ["Halden", "New Works", "Vantor", "Northgate", "Corvane"]);
  // A name without a maker keeps the game's maker.
  assert.ok(enginesIn(1990).some(({ maker, name }) => maker === "Northgate" && name === "Old One"));
  nameEngines([]);
  assert.deepEqual(enginesIn(2026), ENGINES);
  assert.deepEqual(readEngines("id,name\nzz,X\nm130,\nk70,A\nk70,B").wrong!.map(({ code }) => code), ["choice", "missing", "twice"]);
});
