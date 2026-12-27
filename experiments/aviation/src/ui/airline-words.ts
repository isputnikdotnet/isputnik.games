import type { Difficulty } from "../airline/founding.ts";
import type { BackerKind, Pledge, RegionId, Rule } from "../airline/world.ts";
import { whole } from "./words.ts";

export const REGIONS: Record<RegionId, string> = {
  northAmerica: "North America", europe: "European Union and Switzerland", nordic: "Scandinavia and Finland", middleEast: "Middle East",
  russia: "Russia and Belarus", eastAsia: "China and Japan", oceania: "Australia and New Zealand"
};
export const DIFFICULTY: Record<Difficulty, string> = { easy: "Easier start", medium: "Fair start", hard: "Hard start" };
export const RULE: Record<Rule, string> = {
  private: "Airlines here are started with private money. The government won't pay for one.",
  national: "The government will pay for a national airline, and will ask for something back."
};

export const ABOUT: Record<string, { good: string; hard: string }> = {
  us: { good: "More people fly here than almost anywhere, and investors have deep pockets.", hard: "Every busy route already has strong rivals, and crews are expensive." },
  ca: { good: "A few big cities far apart: people have to fly.", hard: "Long distances, few passengers between small towns, cold winters." },
  de: { good: "You may fly between any two cities in the European Union.", hard: "Dear airports, dear crews, and fast trains between the cities." },
  fr: { good: "The world wants to visit, and the whole European Union is open to you.", hard: "Dear crews, and fast trains take the short routes." },
  es: { good: "Sun, islands and tens of millions of holiday makers.", hard: "Crowded with cheap airlines, and quiet in winter." },
  pl: { good: "Low costs, a growing market and the whole European Union next door.", hard: "Investors offer less money here, and tickets must be cheap." },
  ae: { good: "Half the world lives within eight hours: the best place to change planes.", hard: "Very few people at home, and strong rivals doing the same thing." },
  qa: { good: "The richest government offer in the game, and the world at your door.", hard: "One city. Without foreign routes there is nothing to fly." },
  sa: { good: "A big country, busy pilgrim routes and a government in a hurry.", hard: "The government wants results soon." },
  ru: { good: "Enormous distances where nothing but an aircraft will do.", hard: "Many western countries are closed to you, and bank loans are very dear." },
  cn: { good: "A huge market with several cities of over fifteen million people.", hard: "The government is a demanding owner, and the big airports are crowded." },
  au: { good: "Cities so far apart that everyone flies between them.", hard: "The rest of the world is a very long way off, and rivals hold the best routes." },
  jp: { good: "Crowded cities, many of them on islands, and people who fly a lot.", hard: "Fast trains take the short routes, and strong rivals the long ones." },
  se: { good: "A long country where the north is a day's drive away, and Europe is open to you.", hard: "Dear crews, and few people outside the big cities." },
  no: { good: "Mountains and fjords: flying is often the only quick way.", hard: "Short runways, bad weather and the dearest crews in Europe." },
  dk: { good: "A natural place to change planes between Scandinavia and the world.", hard: "The country is so small that you must live off foreign routes." },
  fi: { good: "On the short way from Europe to Asia, with winter tourists going north.", hard: "Few people, and much of the short way crosses closed Russian skies." },
  ch: { good: "Rich passengers, busy business routes and tourists all year.", hard: "Dear in every way, and too small for flights at home." },
  by: { good: "Low costs, and hardly a rival at home.", hard: "The European Union is closed to you, and home cities are a short drive apart." },
  nz: { good: "Two islands, few rivals and visitors who can only come by air.", hard: "A small market at the far end of the map." }
};

export const BACKERS: Record<BackerKind, { name: string; about: string; broken: string }> = {
  own: { name: "My own money and a bank loan", about: "Little money, but nobody tells you what to do.", broken: "" },
  investors: { name: "Private investors", about: "A fair sum for part of the airline. They want a profit soon.", broken: "Keep a promise and they put in more money. Break one and they never do again." },
  fund: { name: "A big investment fund", about: "A lot of money for almost half of the airline. They want it to grow fast.", broken: "Keep a promise and they put in more money. Break one and they want a quarter of theirs back." },
  state: { name: "The government: a national airline", about: "The most money by far. The airline belongs mostly to the state and serves the country.", broken: "It also pays a little every month. Break a promise and all support stops." }
};

export function pledgeWords({ kind, count, year }: Pledge): string {
  switch (kind) {
    case "profit": return `Make a profit in year ${year}`;
    case "fleet": return `Have ${count} aircraft flying by the end of year ${year}`;
    case "homeCities": return `Fly to ${count} cities at home by the end of year ${year}`;
    case "abroad": return `Fly to ${count} foreign countries by the end of year ${year}`;
    case "homeBuilt": return `Fly ${count} aircraft built in this country by the end of year ${year}`;
  }
}

export const people = (millions: number): string => millions < 1 ? (millions < 0.01 ? whole(millions * 1e6) : `${whole(millions * 1000)} thousand`) : `${millions} million`;
