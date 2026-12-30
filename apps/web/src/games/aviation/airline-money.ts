import { TODAY } from "@isputnik/games-engine/aviation/airline/years";
import { t } from "./text";
import { dollars, money } from "./words";

/** The year in which the airline on the screen began: every date counts from it. */
let first: number = TODAY;
export const datesFrom = (year: number): void => { first = year; };
/** The year of a promise or goal: 1 is the airline's first. */
export const yearName = (year: number, began = first): number => began + year - 1;

const written = (month: number, of: "month" | "monthOf", began = first): string =>
  t("date", { month: t(`${of}.${(month % 12) as 0}`), year: began + Math.floor(month / 12) });
/** The month being played: 0 is January of the first year. */
export const dateOf = (month: number, began = first): string => written(month, "month", began);
/** The same at the start of a sentence. */
export const dateFirst = (month: number, began = first): string => { const date = dateOf(month, began); return date[0]!.toUpperCase() + date.slice(1); };
/** The same after "until", where Russian has another form. */
export const dateGen = (month: number): string => written(month, "monthOf");
export const until = (month: number): string => t("until", { date: dateGen(month) });

/** Millions, with the sign in front: a loss is as common as a profit. */
export function sum(millions: number): string {
  const size = Math.abs(millions);
  const thousands = Math.round(size * 1000) * 1000;
  return (millions < 0 && thousands > 0 ? "−" : "") + (size < 1 ? dollars(thousands) : money(size));
}
export const gain = (millions: number): string => (millions > 0.0005 ? `+${sum(millions)}` : sum(millions));
export const tone = (millions: number): string => (millions >= 0 ? "up" : "down");
