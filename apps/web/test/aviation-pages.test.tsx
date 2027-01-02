import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { begin, plan, rent, type News } from "@isputnik/games-engine/aviation/airline/game";
import type { Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import i18n from "../src/i18n";
import { Headquarters } from "../src/games/aviation/Headquarters";
import { scaleOf } from "../src/games/aviation/MoneyPage";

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

test("money and assets add up, and the loan is paid back there", () => {
  const did: Decision[] = [];
  show([], did);
  fireEvent.click(document.querySelector<HTMLButtonElement>(".bar p button")!);
  expect(screen.getByRole("heading", { level: 1, name: "Money and assets" })).toBeInTheDocument();
  expect([...document.querySelectorAll(".wealth small")].map((each) => each.textContent)).toEqual(["In the bank", "What you own", "What you owe", "The airline is worth"]);
  // The only aircraft is rented: it is shown, but not as the airline's own.
  expect(screen.getByText(/your aircraft are all rented/)).toBeInTheDocument();
  expect(document.querySelectorAll(".wealth-list li")).toHaveLength(1);
  expect(document.querySelector(".wealth-list li")!.textContent).toMatch(/1 × .*a month/);
});

test("the scale of the bank's line has round steps and always shows nothing", () => {
  expect(scaleOf([35, 180])).toEqual([0, 100, 200]);
  expect(scaleOf([-12, 40])).toEqual([-20, 0, 20, 40]);
  expect(scaleOf([0, 0])).toContain(0);
});

test("lounges are chosen by picture, and one can be planned in a city it flies to", () => {
  show([]);
  go("Lounges");
  expect(screen.getByRole("heading", { level: 1, name: "Airport lounges" })).toBeInTheDocument();
  expect([...document.querySelectorAll(".lounge-card b")].map((each) => each.textContent)).toEqual(expect.arrayContaining(["Helsinki (HEL)", "London (LHR)", "Rome (FCO)"]));
  fireEvent.click(screen.getByRole("button", { name: "Add lounge" }));
  fireEvent.click([...document.querySelectorAll<HTMLButtonElement>(".lounge-pick li button")].find((each) => each.textContent!.startsWith("London"))!);
  const detail = document.querySelector(".lounge-detail")!;
  expect(detail.textContent).toContain("London (LHR)");
  expect(detail.textContent).toContain("+1");
  fireEvent.click(screen.getByRole("button", { name: /^Premium lounge/ }));
  expect(detail.textContent).toContain("+2");
  // The step is not open yet in the first months.
  expect(screen.getByRole("button", { name: /^Build it/ })).toBeDisabled();
});

test("partners are airlines to choose from, each with its own home and what it would bring", () => {
  show([]);
  go("Partners");
  expect(screen.getByRole("heading", { level: 1, name: "Partner airlines" })).toBeInTheDocument();
  expect(document.querySelectorAll(".partner-card")).toHaveLength(7);
  fireEvent.click(screen.getByRole("button", { name: /^Banyan Airways/ }));
  const detail = document.querySelector(".partner-detail")!;
  expect(detail.textContent).toContain("Bangkok, Asia");
  expect(detail.textContent).toContain("Its part of the tickets, 3%");
  // The step is not open yet in the first months.
  expect(screen.getByRole("button", { name: /^Become partners/ })).toBeDisabled();
});

test("another airline can be joined or keep its name, and what each way brings is shown", () => {
  show([]);
  go("Buy an airline");
  const cards = document.querySelectorAll(".partner-card");
  expect(cards.length).toBeGreaterThan(1);
  fireEvent.click(screen.getByRole("button", { name: /^Join it to yours/ }));
  const detail = document.querySelector(".partner-detail")!;
  expect(detail.textContent).toContain("more people want to fly with you");
  fireEvent.click(screen.getByRole("button", { name: /^Keep its name/ }));
  expect(detail.textContent).toContain("pays you what it earns");
  // The step is not open yet in the first months.
  expect(screen.getByRole("button", { name: /^Buy it/ })).toBeDisabled();
});

test("staff shares wait for their step, and say whose company it is", () => {
  show([]);
  go("Staff shares");
  expect(screen.getByRole("button", { name: /^Only their pay/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /^A lot of shares/ })).toBeDisabled();
  expect(screen.getByRole("heading", { name: "Whose company it is" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Give them a seat" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Share the profit" })).toBeDisabled();
});

test("each school says what it gives, and what can be added waits until it is open", () => {
  show([]);
  go("Schools");
  expect(screen.getByRole("button", { name: /^Build the school/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /^Mechanics' school/ }));
  expect(screen.getByRole("heading", { name: "Mechanics' school" })).toBeInTheDocument();
  expect(screen.getByText("An engine hall")).toBeInTheDocument();
  for (const button of screen.getAllByRole("button", { name: /^Add:/ })) expect(button).toBeDisabled();
});

test("adverts go on all the time at one of three levels, and a campaign says what would be left", () => {
  show([]);
  go("Adverts");
  expect(screen.getByRole("button", { name: /^None/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /^Worldwide/ })).toBeDisabled();
  expect(screen.getByRole("heading", { name: "Campaigns" })).toBeInTheDocument();
  expect(document.querySelector(".advert-detail")!.textContent).toContain("Left after the price");
  // A film waits for a step of its own.
  fireEvent.click(screen.getByRole("button", { name: /^Film in cinemas/ }));
  expect(screen.getByRole("button", { name: /^Start/ })).toBeDisabled();
});

test("a terminal is planned in one of two sizes, at home", () => {
  show([]);
  go("Terminals");
  expect(screen.getByRole("heading", { level: 1, name: "Your own terminals" })).toBeInTheDocument();
  const detail = document.querySelector(".lounge-detail")!;
  expect(detail.textContent).toContain("Helsinki (HEL)");
  expect(screen.getByRole("button", { name: /^Small terminal/ })).toHaveAttribute("aria-pressed", "true");
  expect(detail.textContent).toContain("10 months");
  fireEvent.click(screen.getByRole("button", { name: /^Large terminal/ }));
  expect(detail.textContent).toContain("18 months");
  // The step is not open yet in the first months.
  expect(screen.getByRole("button", { name: /^Build it/ })).toBeDisabled();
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
