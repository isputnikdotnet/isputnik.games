import type { Pledge, RegionId } from "@isputnik/games-engine/aviation/airline/world";
import { t } from "./text";
import { upTo, whole } from "./words";

export const REGIONS: RegionId[] = ["northAmerica", "europe", "nordic", "middleEast", "russia", "eastAsia", "oceania"];

export const pledgeWords = ({ kind, count, year }: Pledge): string => (kind === "profit" ? t("pledge.profit", { year }) : t(`pledge.${kind}`, { count, year }));

export const people = (millions: number): string => millions < 0.01 ? whole(millions * 1e6)
  : millions < 1 ? t("people.thousand", { value: whole(millions * 1000) }) : t("people.million", { value: upTo(millions, 2) });
