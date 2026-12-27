import { money, whole } from "./words.ts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The month being played: 0 is January of year 1. */
export const dateOf = (month: number): string => `${MONTHS[month % 12]}, year ${Math.floor(month / 12) + 1}`;

/** Millions, with the sign in front: a loss is as common as a profit. */
export function sum(millions: number): string {
  const size = Math.abs(millions);
  const sign = millions < 0 ? "−" : "";
  return size < 0.0005 ? "$0" : size < 1 ? `${sign}$${whole(Math.round(size * 1000))},000`.replace("$0,000", "$0") : `${sign}${money(size)}`;
}
export const gain = (millions: number): string => (millions > 0.0005 ? `+${sum(millions)}` : sum(millions));
export const tone = (millions: number): string => (millions >= 0 ? "up" : "down");
