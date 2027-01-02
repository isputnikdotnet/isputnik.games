import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { begin, plan, rent, type News } from "@isputnik/games-engine/aviation/airline/game";
import type { Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import i18n from "../src/i18n";
import { Headquarters } from "../src/games/aviation/Headquarters";

vi.mock("../src/games/aviation/World", () => ({ World: () => null }));
beforeEach(async () => { await i18n.changeLanguage("en"); window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as never; Element.prototype.scrollTo = () => {}; });
afterEach(cleanup);

const choice = { country: "fi", city: "hel", backer: "investors", extras: [] } as const;
function show(news: News[], did: Decision[] = []) {
  const { home, state } = begin(choice as never, 5)!;
  let flying = rent({ ...state, cash: 500 }, "ax180", 1).state!;
  for (const to of ["lhr", "fco"]) flying = plan(home, flying, { to, model: "ax180", flights: 5, price: 1 }).state!;
  const airline = { id: "one", name: "Polar Air", choice, paint: { base: "#fff", tail: "#145579", accent: "#fff", belly: "#aaa" }, state: { ...flying, month: 3, news } };
  const none = () => {};
  render(<Headquarters airline={airline as never} designs={[]} notice={null} onAct={(decision) => { did.push(decision); return null; }} onLook={async () => true} onAirlines={none} onLists={none} onFamily={none} onRestart={none} onClose={none} />);
}
const go = (name: string) => fireEvent.click([...document.querySelectorAll(".menu nav button")].find((each) => each.textContent?.startsWith(name))!);

test("a fast double click passes one month, and two calm clicks pass two", () => {
  const did: Decision[] = [];
  show([], did);
  const next = screen.getByRole("button", { name: /Next month/ });
  const click = (detail: number, at: number) => { const event = createEvent.click(next, { detail }); Object.defineProperty(event, "timeStamp", { value: at }); fireEvent(next, event); };
  click(1, 1000); click(2, 1150);
  expect(did).toHaveLength(1);
  click(1, 3000);
  expect(did).toHaveLength(2);
});

test("news is told in full on the airline's page, and in one line elsewhere", () => {
  show([{ month: 3, kind: "paidOff" }, { month: 3, kind: "mark", mark: "people:1" }, { month: 3, kind: "mark", mark: "people:2" }] as never);
  expect(document.querySelector(".fresh .items")!.children).toHaveLength(2);
  expect(screen.getByText("2 milestones reached")).toBeInTheDocument();
  go("Fleet");
  expect(document.querySelector(".fresh .items")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show" }));
  expect(document.querySelector(".fresh .items")).not.toBeNull();
});

test("the flights of an aircraft can be planned from the fleet, with its week and what each route makes", () => {
  const did: Decision[] = [];
  show([], did);
  go("Fleet");
  fireEvent.click(screen.getByRole("button", { name: "Schedule flights" }));
  const week = document.querySelector(".week")!;
  expect(week).toHaveAttribute("open");
  expect(week.textContent).toMatch(/of 112 hours/);
  expect(week.querySelectorAll("li")).toHaveLength(2);
  expect(week.querySelectorAll(".week-row i")).toHaveLength(10);
  expect(screen.getAllByText(/passengers a month, \d+% full/)).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "One flight less, Helsinki – London" }));
  expect(did).toMatchObject([{ do: "plan", to: "lhr", model: "ax180", flights: 4 }]);
  fireEvent.click(screen.getByRole("button", { name: "Back to the fleet" }));
  expect(document.querySelector(".week")).toBeNull();
});

test("a route says what it could bring before it is opened", () => {
  show([]);
  go("Routes");
  fireEvent.click(document.querySelector<HTMLButtonElement>(".split > :last-child .rows button")!);
  const card = document.querySelector(".forecast")!;
  for (const words of ["Each month", "Passengers a month", "Other airlines", "In the first month"]) expect(card.textContent).toContain(words);
  fireEvent.click(screen.getByRole("button", { name: "Use this plan" }));
  expect(card.textContent).toMatch(/Best plan/);
});

test("the crews' standards are chosen by picture, and the best ones are locked at first", () => {
  const did: Decision[] = [];
  show([], did);
  go("Crews");
  expect(screen.getByRole("heading", { name: "Crew standards" })).toBeInTheDocument();
  expect(document.querySelectorAll(".crew-cards img")).toHaveLength(9);
  expect(screen.getByRole("button", { name: /^Designer/ })).toBeDisabled();
  expect(screen.getByText(/Unlocks at reputation 55/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Plain/ })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: /^Plain/ }));
  expect(did).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: /^Smart/ }));
  expect(did).toMatchObject([{ do: "style", kind: "uniform", level: 1 }]);
});
