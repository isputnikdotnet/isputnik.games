import { nameEngines, type EngineName } from "../design/catalog.js";
import { bareOf } from "./cabins.js";
import type { State } from "./game.js";
import { readAircraft, readAirlines, readEngines, writeAircraft, writeAirlines, writeEngines, type Read } from "./lists.js";
import { forgetStudies } from "./makers.js";
import { COMING, EARLIER, STANDARD, forgetDrawn, isDrawn, isModel, modelOf, sell, type Model } from "./market.js";
import { nameRivals, type Named } from "./rivals.js";

// A player's own lists in place of the game's. What is on sale is one list for the
// whole engine, so whoever plays for several players puts one's in use at a time.

/** The player's own lists; null where the game's own is used. */
export interface Lists { aircraft: Model[] | null; airlines: Named[] | null; engines: EngineName[] | null }
/** As they are kept: tables, and the aircraft that still fly but are on no list. */
export interface KeptLists { aircraft: string | null; airlines: string | null; /** Not there in what was kept before engines had names. */ engines?: string | null; old: string | null }
export const NO_LISTS: KeptLists = { aircraft: null, airlines: null, engines: null, old: null };

const listOf = <Item>(text: string | null, reader: (text: string) => Read<Item>): Item[] | null => (text === null ? null : reader(text).items ?? null);

/** Puts the kept lists in use. Before an airline is read, which needs its aircraft. */
export function putInUse(kept: KeptLists): Lists {
  const lists = { aircraft: listOf(kept.aircraft, readAircraft), airlines: listOf(kept.airlines, readAirlines), engines: listOf(kept.engines ?? null, readEngines) };
  forgetDrawn();
  forgetStudies();
  sell(lists.aircraft ?? STANDARD, listOf(kept.old, readAircraft) ?? []);
  nameRivals(lists.airlines ?? []);
  nameEngines(lists.engines ?? []);
  return lists;
}

/** New lists as they will be kept, while the airline's present ones are in use:
 *  aircraft it has stay known when no list sells them any more. */
export function keepLists({ aircraft, airlines, engines }: Lists, state: State | null): KeptLists {
  const has = [...new Set([...(state?.fleet ?? []), ...(state?.routes ?? []), ...(state?.orders ?? [])].filter(({ model }) => isModel(model)).map(({ model }) => bareOf(model)))].map(modelOf);
  const old = has.filter(({ id }) => !isDrawn(id) && ![...EARLIER, ...STANDARD, ...COMING].some((model) => model.id === id) && !aircraft?.some((model) => model.id === id));
  return { aircraft: aircraft && writeAircraft(aircraft), airlines: airlines && writeAirlines(airlines), engines: engines && writeEngines(engines), old: old.length ? writeAircraft(old) : null };
}
