import { CONTRACT, CONTRACT_MONTHS, FEWEST_FLIGHTS, OIL, RAISE, SPONSOR_MONTHS, lasts, type Ask, type EventKind, type Happening } from "../airline/events.ts";
import type { News } from "../airline/game.ts";
import { modelOf } from "../airline/market.ts";
import { placeOf } from "../airline/places.ts";
import { rivalOf } from "../airline/rivals.ts";
import { dateOf, sum } from "./airline-money.ts";
import { pledgeWords } from "./airline-words.ts";

export type Mood = "good" | "bad" | "plain";
export interface Words { title: string; text: string; mood: Mood }

const SNOW = "Heavy snow";
const WEATHER: Record<string, string> = {
  ca: SNOW, no: SNOW, fi: SNOW, se: SNOW, ru: SNOW, by: SNOW, pl: SNOW, us: "A hurricane", jp: "A typhoon", cn: "A typhoon", nz: "Strong winds", dk: "Strong winds",
  au: "Smoke from bush fires", ch: "Thick fog", de: "Thick fog", ae: "A sandstorm", qa: "A sandstorm", sa: "A sandstorm", es: "A heat wave", fr: "Storms"
};
const cityOf = (id?: string): string => (id ? placeOf(id)!.name : "");

/** What an event means, in the words of the country it happens in. */
export function eventWords(home: string, { kind, place, model, sum: money }: Pick<Happening, "kind" | "place" | "model" | "sum">): Words {
  const city = cityOf(place);
  switch (kind) {
    case "dearFuel": return OIL.includes(home)
      ? { title: "Fuel has become dear", text: "Fuel costs a third more. But your country sells oil and gas, so more people here can fly.", mood: "plain" }
      : { title: "Fuel has become dear", text: "Fuel costs a third more. Old and long routes suffer most.", mood: "bad" };
    case "cheapFuel": return { title: "Fuel is cheap", text: "Fuel costs a fifth less than usual.", mood: "good" };
    case "slump": return { title: "Hard times", text: "People save their money. One in ten stays at home.", mood: "bad" };
    case "boom": return { title: "Good times", text: "People have money to spend, and more of them fly.", mood: "good" };
    case "festival": return { title: `Everyone wants to go to ${city}`, text: "Big games are held there. More flights or dearer tickets pay now.", mood: "good" };
    case "strike": return { title: `Strike at ${city} airport`, text: "Only one flight in four can go there this month.", mood: "bad" };
    case "support": return { title: `${city} wants an airline`, text: `The city pays you ${sum(money ?? 0)} each month you fly there at least ${FEWEST_FLIGHTS} times a week.`, mood: "good" };
    case "weather": return { title: WEATHER[home] ?? "Bad weather", text: "One flight in four can't go this month, on all routes.", mood: "bad" };
    case "train": return { title: `A fast train to ${city}`, text: "Four in ten who used to fly there will take the train, for good.", mood: "bad" };
    case "visitors": return { title: "The world wants to see your country", text: "A film made it famous. More people fly on your foreign routes.", mood: "good" };
    case "pilgrims": return { title: "The pilgrim season", text: "Half as many people again want to fly on your foreign routes.", mood: "good" };
    case "grounded": return { title: `Every ${modelOf(model!).name} must be checked`, text: "A fault was found in one. Two in five of its flights can't go until the checks are done.", mood: "bad" };
  }
}

const OVER: Partial<Record<EventKind, (place: string, model?: string) => string>> = {
  dearFuel: () => "Fuel costs the usual again", cheapFuel: () => "Fuel costs the usual again", slump: () => "The hard times are over", boom: () => "The good times are over",
  festival: (city) => `The games in ${city} are over`, support: (city) => `${city} pays airlines no more`, visitors: () => "The film is forgotten: visitors are as many as usual",
  pilgrims: () => "The pilgrim season is over", grounded: (_, model) => `Every ${model} is checked and flies again`
};

export function newsWords(home: string, news: News): Words {
  const city = cityOf(news.place);
  switch (news.kind) {
    case "over": return { title: OVER[news.what!]?.(city, news.model && modelOf(news.model).name) ?? "Things are as usual again", text: "", mood: "plain" };
    case "came": return { title: `${news.rival} now flies to ${city} too`, text: rivalOf(home, news.rival!)?.kind === "cheap" ? "It is a cheap airline: it pushes the ticket price down." : "It is a large airline: it brings many flights.", mood: "bad" };
    case "left": return { title: `${news.rival} has given up ${city}`, text: "The route is yours, and nobody will try again for two years.", mood: "good" };
    case "bankrupt": return { title: `${news.rival} is bankrupt`, text: "It has left all of your routes.", mood: "good" };
    case "kept": return { title: "You kept your promise", text: `${pledgeWords(news.pledge!)}. ${news.sum ? `Your backers put in ${sum(news.sum)} more.` : ""}`, mood: "good" };
    case "broken": return { title: "You broke your promise", text: `${pledgeWords(news.pledge!)}. ${news.sum ? `Your backers want ${sum(news.sum)} back within three years, and put in no more.` : "Your backers put in no more money."}`, mood: "bad" };
    case "delivered": return { title: `${news.count} × ${modelOf(news.model!).name} ${news.count === 1 ? "has" : "have"} come`, text: "You ordered early. They are yours now: give them a route.", mood: "good" };
    case "late": return { title: `Your ${modelOf(news.model!).name} will be late`, text: `The maker needs ${news.count} months more.`, mood: "bad" };
    case "unpaid": return { title: `You couldn't pay for ${news.count} × ${modelOf(news.model!).name}`, text: `The maker sold them to others, and keeps your ${sum(news.sum ?? 0)}.`, mood: "bad" };
    case "flop": return { title: `A new aircraft from ${news.maker} has failed`, text: "Your part has lost almost half of its worth, and pays nothing for a year.", mood: "bad" };
    case "hit": return { title: `Everyone wants the new aircraft from ${news.maker}`, text: "Your part is worth a third more.", mood: "good" };
    case "setback": return { title: `${modelOf(news.model!).name}: the tests found a fault`, text: `It takes ${news.count} months longer, and ${sum(news.sum ?? 0)} more.`, mood: "bad" };
    case "finished": return { title: `${modelOf(news.model!).name} is ready`, text: "You can rent or buy it now, and other airlines can too.", mood: "good" };
    default: return eventWords(home, { ...news, kind: news.kind });
  }
}

/** The event as something going on now, with its end. */
export const endOf = (event: Happening): string => (lasts(event) ? `Until ${dateOf(event.until)}` : "For good");

export function askWords(ask: Ask): { title: string; text: string; yes: string; no: string } {
  switch (ask.kind) {
    case "pay": return { title: "Your crews ask for more pay", text: `They want ${Math.round((RAISE - 1) * 100)}% more, for good: about ${sum(ask.sum)} a month today. If you refuse they strike, and half of your flights won't go next month.`, yes: "Pay them more", no: "Refuse" };
    case "fuel": return { title: "A fixed price for fuel?", text: `An oil company offers fuel at ${Math.round((CONTRACT - 1) * 100)}% above the usual price for ${CONTRACT_MONTHS} months, whatever happens. It pays if fuel becomes dear.`, yes: "Sign", no: "No, thank you" };
    case "sponsor": return { title: "Your name on the football shirts?", text: `The country's best club asks ${sum(ask.sum)}. More people would fly with you for ${SPONSOR_MONTHS} months.`, yes: `Pay ${sum(ask.sum)}`, no: "No, thank you" };
  }
}
