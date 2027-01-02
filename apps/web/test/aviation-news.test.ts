import assert from "node:assert/strict";
import { test } from "vitest";
import type { News } from "@isputnik/games-engine/aviation/airline/game";
import i18n from "../src/i18n";
import { newsWords } from "../src/games/aviation/news-words";
import "../src/games/aviation/text";

const KINDS: News["kind"][] = [
  "over", "came", "left", "quit", "grew", "push", "angry", "bankrupt", "founded", "kept", "broken", "reached", "missed", "delivered", "late", "unpaid", "setback", "finished", "partnerLeft", "partnerReady", "partnerCloser", "advertOver",
  "soonSold", "nowSold", "lastSold", "aged", "films", "screens", "beds", "wifi", "winglets", "lithium", "raked", "composite", "engines", "cheapCome", "marketOpen", "halted", "soldOff", "terminal", "terminalGrew", "fuelUp", "fuelDown", "dearFuel", "slump", "boom", "festival", "strike", "support", "weather", "train", "grounded", "charter",
  "mark", "opened", "tender", "contractLate", "contractLost", "contractDone", "factoryReady", "factoryBigger", "paidOff"
];

test.each(["en", "ru"])("all news is told in full in %s", async (language) => {
  await i18n.changeLanguage(language);
  for (const kind of KINDS) {
    const { title, text } = newsWords("de", { month: 1, kind, what: "boom", place: "lhr", rival: "Rheinadler", model: "ax180", maker: "Aurora", names: "Finch F105", count: 20, sum: 3, zone: "asia", where: "asia", mark: "routes-10", step: "future", contract: "business", pledge: { kind: "abroad", count: 3, year: 2 } });
    assert.ok(title && !/\{\{|^(news|event|over)\./.test(title + text), `${kind}: ${title} ${text}`);
  }
});
