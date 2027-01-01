import { rentOf, resultOf, startOf, type Route, type State } from "@isputnik/games-engine/aviation/airline/game";
import { placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { cityName } from "./words";

/** A route as the list shows it: what is left of its tickets after the rent, millions a month. */
export interface Row { route: Route; from: Place; to: Place; load: number; left: number }
export const SORTS = ["best", "worst", "name"] as const;
export type Sort = (typeof SORTS)[number];
export type Show = "all" | "losing" | "rival" | "mine" | "home" | `from:${string}`;
export interface Choice { sort: Sort; show: Show; whole: boolean }
export const FIRST_CHOICE: Choice = { sort: "best", show: "all", whole: false };
/** So many routes are shown at first. */
export const SHOWN = 12;

export const rowsOf = (home: Place, state: State): Row[] => state.routes.map((route) => {
  const { load, profit } = resultOf(home, state, route);
  return { route, from: startOf(home, route), to: placeOf(route.to)!, load, left: profit / 1e6 - rentOf(home, state, route) };
});

const has = ({ route, left }: Row, show: Show): boolean =>
  show === "losing" ? left < 0 : show === "rival" ? route.foe !== undefined : show === "mine" ? route.mine === true : show === "home" ? !route.from : show.startsWith("from:") ? route.from === show.slice(5) : true;

/** The choices that make sense, and how many routes each has. */
export function choicesOf(rows: readonly Row[]): { show: Show; count: number }[] {
  const bases = [...new Set(rows.flatMap(({ route }) => route.from ?? []))].map((city) => `from:${city}` as const);
  return (["all", "losing", "rival", "mine", "home", ...bases] as const).map((show) => ({ show, count: rows.filter((row) => has(row, show)).length }))
    .filter(({ show, count }) => show === "all" || (count > 0 && (show !== "home" || count < rows.length)));
}

export function sorted(rows: readonly Row[], { sort, show }: Pick<Choice, "sort" | "show">): Row[] {
  return rows.filter((row) => has(row, show)).sort((one, two) => (sort === "name" ? cityName(one.to.id).localeCompare(cityName(two.to.id)) : sort === "worst" ? one.left - two.left : two.left - one.left));
}
