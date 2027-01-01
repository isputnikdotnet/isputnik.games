import assert from "node:assert/strict";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, test } from "vitest";
import { cabinIn, readCabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { begin, rent, type State } from "@isputnik/games-engine/aviation/airline/game";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import i18n from "../src/i18n";
import { CabinStudio } from "../src/games/aviation/CabinStudio";

const { founding, home, state } = begin({ country: "de", city: "fra", backer: "investors", extras: [] }, 5)!;
const rich: State = { ...state, cash: 5000 };

beforeEach(async () => {
  await i18n.changeLanguage("en");
  // jsdom has no dialogs of its own.
  HTMLDialogElement.prototype.showModal = function show() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; this.dispatchEvent(new Event("close")); };
});
afterEach(cleanup);

function open(refit: boolean, did: unknown[], used: (string | null)[]) {
  const model = "ax325";
  const now = refit ? rent(rich, model, 2).state! : rich;
  const desk = { founding, home, state: now, act: (decision: unknown) => { did.push(decision); return true; } } as unknown as Parameters<typeof CabinStudio>[0]["desk"];
  render(<CabinStudio desk={desk} start={model} code={cabinIn(model)} refit={refit} road={{ start: home, to: placeOf("nyc")! }} colour="#a3262f" refused={null} onUse={(code) => used.push(code)} onDone={() => {}} onClose={() => {}} />);
}

test("every tab changes the cabin, and the aircraft gets what was chosen", () => {
  const used: (string | null)[] = [];
  open(false, [], used);
  fireEvent.click(screen.getByRole("button", { name: /^Soft seat/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Bed with a door/ }));
  fireEvent.click(screen.getByRole("group", { name: "Seats: Economy plus" }).querySelectorAll("button")[1]!);
  for (const [tab, choice] of [["Screens", /^Large sharp screen/], ["Power & connectivity", /^USB and a socket/], ["Power & connectivity", /^Wi-Fi for all seats/], ["Lighting", /^Night sky/], ["Food", /^Snacks and drinks/]] as const) {
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    fireEvent.click(screen.getByRole("button", { name: choice }));
    assert.equal(screen.getByRole("button", { name: choice }).getAttribute("aria-pressed"), "true");
  }
  fireEvent.click(screen.getByRole("button", { name: "Use this cabin" }));
  const cabin = readCabin(used[0])!;
  assert.deepEqual([cabin.seat, cabin.doors, cabin.plus, cabin.screens, cabin.power, cabin.wifi, cabin.light, cabin.food], ["soft", true, 10, 3, 2, true, 2, 1]);
});

test("a new cabin for aircraft you have is paid for at once, and undone before that", () => {
  const did: { do: string; count?: number }[] = [];
  open(true, did, []);
  assert.ok((screen.getByRole("button", { name: "This is the cabin it has" }) as HTMLButtonElement).disabled);
  fireEvent.click(screen.getByRole("button", { name: /^Slim seat/ }));
  fireEvent.click(screen.getByRole("button", { name: "Undo changes" }));
  fireEvent.click(screen.getByRole("button", { name: /^Soft seat/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Fit it in 2 aircraft/ }));
  assert.deepEqual(did.map((each) => [each.do, each.count]), [["refit", 2]]);
});
