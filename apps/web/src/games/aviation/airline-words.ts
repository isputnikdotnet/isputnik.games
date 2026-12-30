import type { Pledge, RegionId } from "@isputnik/games-engine/aviation/airline/world";
import { sum, yearName } from "./airline-money";
import { t } from "./text";
import { upTo, whole } from "./words";

export const REGIONS: RegionId[] = ["northAmerica", "europe", "nordic", "middleEast", "russia", "eastAsia", "oceania"];

export function pledgeWords({ kind, count, year: at }: Pledge, began?: number): string {
  const year = yearName(at, began);
  switch (kind) {
    case "profit": return t("pledge.profit", { year });
    case "carried": case "bought": case "earned": return t(`pledge.${kind}`, { value: amountOf(kind, count), year });
    default: return t(`pledge.${kind}`, { count, year });
  }
}
/** How much there is of what a promise or goal counts. */
export const amountOf = (kind: Pledge["kind"], value: number): string => (kind === "bought" || kind === "earned" ? sum(value) : whole(value));

export const people = (millions: number): string => millions < 0.01 ? whole(millions * 1e6)
  : millions < 1 ? t("people.thousand", { value: whole(millions * 1000) }) : t("people.million", { value: upTo(millions, 2) });
