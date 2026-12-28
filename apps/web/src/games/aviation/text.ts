import type { TOptions } from "i18next";
import type { ParseKeys } from "i18next";
import i18n from "../../i18n";
import en from "./locales/en.json";
import ru from "./locales/ru.json";

// The game's own texts. They load with the game, so nobody who doesn't play it
// downloads them. The page is drawn anew when the language changes, so these
// can be plain functions, also where there is no component.
const NS = "aviation";
i18n.addResourceBundle("en", NS, en);
i18n.addResourceBundle("ru", NS, ru);

export type Key = ParseKeys<"aviation">;
type Values = Record<string, string | number>;

/** A text whose key is put together from the engine's ids. */
export const say = (key: string, values: Values = {}): string => (i18n.t as (key: string, options: TOptions) => string)(key, { ...values, ns: NS });
export const t = (key: Key, values?: Values): string => say(key, values);
export const russian = (): boolean => i18n.language === "ru";
