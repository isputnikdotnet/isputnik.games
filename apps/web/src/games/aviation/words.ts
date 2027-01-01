import type { EngineSpec, Finding } from "@isputnik/games-engine/aviation/design/types";
import { COUNTRIES } from "@isputnik/games-engine/aviation/airline/world";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { CITIES, COUNTRY_NAMES } from "./locales/places.ru";
import { russian, t } from "./text";

const digits = (value: number, least: number, most: number, useGrouping = true): string =>
  value.toLocaleString(russian() ? "ru-RU" : "en-GB", { minimumFractionDigits: least, maximumFractionDigits: most, useGrouping });
export const whole = (value: number): string => digits(Math.round(value), 0, 0);
/** To the nearest ten: these are estimates. */
export const tens = (value: number): string => whole(Math.round(value / 10) * 10);
export const fixed = (value: number, places: number): string => digits(value, places, places);
export const upTo = (value: number, places: number): string => digits(value, 0, places);
/** As it stands in a box that can be typed in. */
export const plain = (value: number, places: number): string => digits(value, places, places, false);

export type Unit = "m" | "m2" | "km" | "kmh" | "t" | "kN" | "L" | "per100" | "in" | "kg";
export type Sign = "m" | "m2" | "km" | "kN" | "in" | "degree" | "mach";
export const unit = (of: Unit, value: string | number): string => t(`unit.${of}`, { value });

/** Millions of dollars, said as people say them. */
export const money = (millions: number): string => millions >= 1000
  ? t("money.billion", { value: fixed(millions / 1000, 1) })
  : t("money.million", { value: fixed(millions, millions < 20 ? 1 : 0) });
export const dollars = (value: number): string => t("money.dollars", { value: whole(value) });
export const cents = (value: number): string => t("money.dollars", { value: fixed(value, 2) });

export const cityName = (id: string): string => (russian() ? CITIES[id] : undefined) ?? placeOf(id)?.name ?? id;
/** Countries one can start in have an id; the others are known by their name. */
export const countryName = (id: string): string => (russian() ? COUNTRY_NAMES[id] : undefined) ?? COUNTRIES.find((country) => country.id === id)?.name ?? id;

export const TECHS = ["proven", "modern", "bold"] as const;
const OWN_ENGINE = "own";
export const engineName = ({ id, name, open }: EngineSpec): string => (id === OWN_ENGINE ? t("engine.own") : open ? t("engine.open", { name: name.replace(/ open fan$/, "") }) : name);

/** How the figures of a finding are written: the rest are whole numbers. */
const PLACES: Record<string, number> = { mach: 2, ratio: 1, fan: 1, span: 1, height: 1, aspect: 1 };
export function wordsOf({ code, values }: Finding): string {
  const shown = Object.entries(values).map(([key, value]) => {
    if (code === "tooShort") return [key, tens(value)];
    if (key === "limit") return [key, code === "tooFast" ? fixed(value, 2) : code === "buriedTooBig" ? fixed(value, 1) : whole(value)];
    return [key, fixed(value, PLACES[key] ?? 0)];
  });
  return t(`finding.${code}`, Object.fromEntries(shown) as Record<string, string>);
}
