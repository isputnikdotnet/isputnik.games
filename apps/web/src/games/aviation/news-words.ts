import { CHARTER_HOURS, CHARTER_MONTHS, CONTRACT, CONTRACT_MONTHS, FEWEST_FLIGHTS, OIL, RAISES, SCHOOL, SPONSOR_MONTHS, USED, lasts, type Ask, type EventKind, type Happening } from "@isputnik/games-engine/aviation/airline/events";
import type { News } from "@isputnik/games-engine/aviation/airline/game";
import { PARTNERS } from "@isputnik/games-engine/aviation/airline/brand";
import { FAME } from "@isputnik/games-engine/aviation/airline/goals";
import { HOURS } from "@isputnik/games-engine/aviation/airline/economy";
import { OFFERED_AGE, wearAt } from "@isputnik/games-engine/aviation/airline/ageing";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { rivalOf } from "@isputnik/games-engine/aviation/airline/rivals";
import { sum, until } from "./airline-money";
import { pledgeWords } from "./airline-words";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { t } from "./text";
import { markWords, stepText, stepTitle } from "./progress-words";
import { cityName, countryName, fixed, tens, unit } from "./words";

export type Mood = "good" | "bad" | "plain";
export interface Words { title: string; text: string; mood: Mood }

type Weather = "snow" | "hurricane" | "typhoon" | "wind" | "smoke" | "fog" | "sand" | "heat" | "storms";
const WEATHER: Record<string, Weather> = {
  ca: "snow", no: "snow", fi: "snow", se: "snow", ru: "snow", by: "snow", pl: "snow", us: "hurricane", jp: "typhoon", cn: "typhoon", nz: "wind", dk: "wind",
  au: "smoke", ch: "fog", de: "fog", ae: "sand", qa: "sand", sa: "sand", es: "heat", fr: "storms"
};
const MOODS: Record<EventKind, Mood> = {
  dearFuel: "bad", cheapFuel: "good", slump: "bad", boom: "good", festival: "good", strike: "bad", support: "good", weather: "bad", train: "bad", visitors: "good", pilgrims: "good", grounded: "bad", charter: "good"
};
const cityOf = (id?: string): string => (id ? cityName(id) : "");
const nameOf = (id?: string): string => (id ? modelOf(id).name : "");

/** What an event means, in the words of the country it happens in. */
export function eventWords(home: string, { kind, place, model, sum: money }: Pick<Happening, "kind" | "place" | "model" | "sum">): Words {
  const mood = MOODS[kind];
  if (kind === "dearFuel" && OIL.includes(home)) return { title: t("event.dearFuel.title"), text: t("event.dearFuel.oil"), mood: "plain" };
  if (kind === "weather") return { title: t(`weather.${WEATHER[home] ?? "bad"}`), text: t("event.weather.text"), mood };
  const values = { city: cityOf(place), model: nameOf(model), sum: sum(money ?? 0), count: FEWEST_FLIGHTS };
  return { title: t(`event.${kind}.title`, values), text: t(`event.${kind}.text`, values), mood };
}

/** What is said when an event ends: some end without a word of their own. */
function overWords(what: EventKind | undefined, values: { city: string; model: string }): string {
  switch (what) {
    case "dearFuel": case "cheapFuel": return t("over.fuel");
    case "slump": case "boom": case "festival": case "support": case "visitors": case "pilgrims": case "grounded": case "charter": return t(`over.${what}`, values);
    default: return t("over.usual");
  }
}

export function newsWords(home: string, news: News): Words {
  const values = { city: cityOf(news.place), model: nameOf(news.model), rival: news.rival ?? "", maker: news.maker ?? "", count: news.count ?? 0, sum: sum(news.sum ?? 0), pledge: news.pledge ? pledgeWords(news.pledge) : "" };
  const told = (title: string, text: string, mood: Mood): Words => ({ title, text, mood });
  switch (news.kind) {
    case "over": return told(overWords(news.what, values), "", "plain");
    case "came": return told(t("news.came.title", values), t(rivalOf(home, news.rival!)?.kind === "cheap" ? "news.came.cheap" : "news.came.text"), "bad");
    case "kept": return told(t("news.kept.title"), news.sum ? t("news.kept.text", values) : `${values.pledge}.`, "good");
    case "broken": return told(t("news.broken.title"), t(news.sum ? "news.broken.back" : "news.broken.text", values), "bad");
    case "reached": return told(t("news.reached.title"), [`${values.pledge}.`, t("news.reached.text", { percent: FAME * 100 }), news.count ? t("news.reached.given", { percent: news.count }) : ""].filter(Boolean).join(" "), "good");
    case "missed": return told(t("news.missed.title"), t("news.missed.text", values), "plain");
    case "quit": return told(t("news.quit.title", values), t(news.why ? `news.quit.${news.why}` : "news.quit.text"), "good");
    case "partnerLeft": return told(t("news.partnerLeft.title", { partner: PARTNERS[news.zone!] }), t("news.partnerLeft.text"), "bad");
    case "partnerCloser": return told(t("news.partnerCloser.title", { partner: PARTNERS[news.zone!] }), t("news.partnerCloser.text"), "good");
    case "advertOver": return told(t("news.advertOver.title", { where: news.where === "home" ? countryName(home) : t(`partner.zone.${news.where!}`) }), t("news.advertOver.text"), "plain");
    case "partnerReady": return told(t("news.partnerReady.title"), t("news.partnerReady.text"), "good");
    case "soonSold": case "nowSold": { const { seats, range } = modelOf(news.model!); return told(t(`news.${news.kind}.title`, values), t(`news.${news.kind}.text`, { count: seats, range: unit("km", tens(range)) }), "good"); }
    case "lastSold": return told(t("news.lastSold.title", values), t("news.lastSold.text"), "plain");
    case "aged": return told(t("news.aged.title", values), t("news.aged.text", { ...values, percent: Math.round((wearAt(news.count ?? 0) - 1) * 100) }), "plain");
    case "films": case "screens": case "beds": case "wifi": return told(t(`news.${news.kind}.title`), t(`news.${news.kind}.text`), "good");
    case "winglets": case "lithium": case "raked": case "composite": return told(t(`news.${news.kind}.title`), t(`news.${news.kind}.text`), "good");
    case "engines": return told(t("news.engines.title"), t("news.engines.text", { names: news.names ?? "" }), "good");
    case "cheapCome": return told(t("news.cheapCome.title"), t("news.cheapCome.text"), "bad");
    case "fuelUp": return told(t("news.fuelUp.title", { percent: values.count }), t("news.fuelUp.text", { percent: values.count }), "bad");
    case "fuelDown": return told(t("news.fuelDown.title", { percent: values.count }), t("news.fuelDown.text", { percent: values.count }), "good");
    case "marketOpen": return told(t("news.marketOpen.title"), t("news.marketOpen.text"), "good");
    case "schoolReady": return news.part ? told(news.part === "better" ? t("news.schoolReady.better", { what: t(`school.${news.school!}.better`) }) : t(`school.${news.school!}.guests`), t(news.part === "better" ? "news.schoolReady.betterText" : "news.schoolReady.guestsText"), "good") : told(t(`news.schoolReady.${news.school!}`), t("news.schoolReady.text"), "good");
    case "noStrikes": return told(t("news.noStrikes.title"), t("news.noStrikes.text"), "good");
    case "terminal": return told(t("news.terminal.title", values), t("news.terminal.text"), "good");
    case "terminalGrew": return told(t("news.terminalGrew.title", values), t("news.terminalGrew.text"), "good");
    case "halted": return told(t("news.halted.title", values), t("news.halted.text"), "bad");
    case "soldOff": return told(t("news.soldOff.title", values), t("news.soldOff.text", values), "bad");
    case "founded": return told(t("news.founded.title", values), t("news.founded.text"), "plain");
    case "mark": return told(t("news.mark.title"), `${markWords(news.mark ?? "")}.`, "good");
    case "opened": return told(t("news.opened.title", { step: stepTitle(news.step!) }), stepText(news.step!), "good");
    case "factoryReady": return told(t("news.factoryReady.title"), t("news.factoryReady.text"), "good");
    case "factoryBigger": return told(t("news.factoryBigger.title"), t("news.factoryBigger.text", values), "good");
    case "paidOff": return told(t("news.paidOff.title"), t("news.paidOff.text"), "good");
    case "tender": return told(t("news.tender.title", values), t(news.contract === "region" && placeOf(news.place ?? "")?.country !== home ? "news.tender.regionAbroad" : `news.tender.${news.contract!}`), "good");
    case "contractDone": return told(t("news.contractDone.title", values), t("news.contractDone.text"), "good");
    case "contractLate": case "contractLost": return told(t(`news.${news.kind}.title`, values), t(`news.${news.kind}.text`, values), "bad");
    case "left": case "bankrupt": case "delivered": case "finished": return told(t(`news.${news.kind}.title`, values), t(`news.${news.kind}.text`, values), "good");
    case "grew": case "push": case "angry": case "late": case "unpaid": case "setback": return told(t(`news.${news.kind}.title`, values), t(`news.${news.kind}.text`, values), "bad");
    default: return eventWords(home, { ...news, kind: news.kind });
  }
}

/** The event as something going on now, with its end. */
export const endOf = (event: Happening): string => (lasts(event) ? until(event.until) : t("forGood"));

export function askWords(ask: Ask): { title: string; text: string; yes: string; no: string } {
  const values = {
    sum: sum(ask.sum), model: nameOf(ask.model), city: cityOf(ask.place), rival: ask.rival ?? "", part: fixed(CHARTER_HOURS / HOURS, 1),
    percent: Math.round(Math.abs((ask.kind === "pay" ? 1 + (ask.raise ?? RAISES[1]) : ask.kind === "school" ? SCHOOL : ask.kind === "used" ? USED : CONTRACT) - 1) * 100),
    count: OFFERED_AGE, months: ask.kind === "fuel" ? CONTRACT_MONTHS : ask.kind === "charter" ? CHARTER_MONTHS : SPONSOR_MONTHS
  };
  const { kind } = ask;
  return { title: t(`ask.${kind}.title`, values), text: t(`ask.${kind}.text`, values), yes: t(`ask.${kind}.yes`, values), no: kind === "pay" || kind === "goal" ? t(`ask.${kind}.no`) : t("ask.no") };
}
