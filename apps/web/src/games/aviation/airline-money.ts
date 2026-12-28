import { t } from "./text";
import { dollars, money } from "./words";

const written = (month: number, of: "month" | "monthOf"): string =>
  t("date", { month: t(`${of}.${(month % 12) as 0}`), year: Math.floor(month / 12) + 1 });
/** The month being played: 0 is January of year 1. */
export const dateOf = (month: number): string => written(month, "month");
/** The same at the start of a sentence. */
export const dateFirst = (month: number): string => { const date = dateOf(month); return date[0]!.toUpperCase() + date.slice(1); };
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
