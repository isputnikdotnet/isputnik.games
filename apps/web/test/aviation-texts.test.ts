import { beforeAll, describe, expect, it } from "vitest";
import { BRIEFS } from "@isputnik/games-engine/aviation/design/briefs";
import { COUNTRIES } from "@isputnik/games-engine/aviation/airline/world";
import { i18nReady, setAppLanguage } from "../src/i18n";
import en from "../src/games/aviation/locales/en.json";
import ru from "../src/games/aviation/locales/ru.json";
import { dateOf, datesFrom, sum, until } from "../src/games/aviation/airline-money";
import { pledgeWords } from "../src/games/aviation/airline-words";
import { say } from "../src/games/aviation/text";
import { cityName, countryName } from "../src/games/aviation/words";

type Tree = { [key: string]: string | Tree };
const flat = (tree: Tree, at = ""): Record<string, string> => Object.assign({}, ...Object.entries(tree).map(([key, value]) => (typeof value === "string" ? { [at + key]: value } : flat(value, `${at}${key}.`))));
const english = flat(en);
const russian = flat(ru);
const plain = (key: string): string => key.replace(/_(one|few|many|other)$/, "");
const values = (text: string): string[] => [...new Set([...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name!))].sort();

beforeAll(async () => { await i18nReady; });

describe("Aviation Dynasty's texts", () => {
  it("has the same keys in both languages, and every plural form", () => {
    expect([...new Set(Object.keys(russian).map(plain))].sort()).toEqual([...new Set(Object.keys(english).map(plain))].sort());
    for (const key of Object.keys(english).filter((each) => each.endsWith("_other")).map(plain)) {
      for (const form of ["one", "few", "many", "other"]) expect(russian[`${key}_${form}`], `${key}_${form}`).toBeTruthy();
    }
  });

  it("puts the same values into both", () => {
    for (const [key, text] of Object.entries(russian)) expect(values(text), key).toEqual(values(english[`${plain(key)}_other`] ?? english[key]!));
  });

  it("has words for whatever the engine names by its id", () => {
    for (const { id } of COUNTRIES) for (const side of ["good", "hard"]) expect(say(`about.${id}.${side}`)).not.toContain("about.");
    for (const { id } of BRIEFS) expect(say(`asks.${id}`)).not.toContain("asks.");
  });

  it("writes money, dates, places and promises in the member's language", async () => {
    datesFrom(2026);
    await setAppLanguage("en");
    expect([sum(12.5), sum(-0.25), sum(0), dateOf(13), until(2)]).toEqual(["$12.5 million", "−$250,000", "$0", "February 2027", "Until March 2026"]);
    expect(pledgeWords({ kind: "fleet", count: 3, year: 2 })).toBe("Have 3 aircraft flying by the end of 2027");
    expect(pledgeWords({ kind: "profit", count: 1, year: 2 }, 1960)).toBe("Make a profit in 1961");
    datesFrom(1960);
    expect(dateOf(13)).toBe("February 1961");
    datesFrom(2026);
    expect([cityName("waw"), countryName("pl")]).toEqual(["Warsaw", "Poland"]);
    await setAppLanguage("ru");
    expect([sum(12.5), dateOf(13), until(2)]).toEqual(["12,5 млн $", "февраль 2027 года", "До марта 2026 года"]);
    expect(sum(-0.25).replace(/\s/g, " ")).toBe("−250 000 $");
    expect(pledgeWords({ kind: "fleet", count: 3, year: 2 })).toBe("Иметь 3 самолёта к концу 2027 года");
    expect(pledgeWords({ kind: "fleet", count: 5, year: 2 })).toBe("Иметь 5 самолётов к концу 2027 года");
    expect([cityName("waw"), countryName("pl")]).toEqual(["Варшава", "Польша"]);
    await setAppLanguage("en");
  });
});
