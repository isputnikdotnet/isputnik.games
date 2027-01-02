import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { begin } from "@isputnik/games-engine/aviation/airline/game";
import { readyMenus } from "@isputnik/games-engine/aviation/airline/service";
import type { Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import i18n from "../src/i18n";
import { OnBoard } from "../src/games/aviation/OnBoard";

vi.mock("../src/games/aviation/CabinPicture", () => ({ RowPicture: () => null, ServedPicture: () => null }));
beforeEach(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function show() { this.open = true; };
});
afterEach(cleanup);

function Fixture({ actions }: { actions: Decision[] }) {
  const initial = begin({ country: "de", city: "fra", backer: "investors", extras: [] }, 5)!;
  const [state, setState] = useState({ ...initial.state, service: { ...initial.state.service, plans: [{ name: "Standard", menus: readyMenus("usual") }, { name: "Premium", menus: readyMenus("free") }] } });
  const desk = { ...initial, state, designs: [], name: "Main Air", paint: { base: "#fff", tail: "#145579", accent: "#fff", belly: "#aaa" }, onStep: () => {}, act: (decision: Decision) => {
    actions.push(decision);
    if (decision.do === "savePlan") setState({ ...state, service: { ...state.service, plans: state.service.plans.map((plan) => plan.name === decision.was ? { name: decision.name, menus: decision.menus } : plan) } });
    return true;
  } };
  return <OnBoard desk={desk} onClose={null} />;
}

test("route assignments keep the service draft, and a cancelled plan switch keeps it too", () => {
  render(<Fixture actions={[]} />);
  fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Route assignments" }));
  fireEvent.click(screen.getByRole("button", { name: "Service plans" }));
  expect(screen.getByLabelText("Plan name")).toHaveValue("Draft");
  fireEvent.click(screen.getByRole("button", { name: /Premium.*0 routes/ }));
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByLabelText("Plan name")).toHaveValue("Draft");
  fireEvent.click(screen.getByRole("button", { name: /Premium.*0 routes/ }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard changes" }));
  expect(screen.getByLabelText("Plan name")).toHaveValue("Premium");
  fireEvent.click(screen.getByRole("button", { name: /Standard.*0 routes/ }));
  fireEvent.change(screen.getByLabelText("Plan name"), { target: { value: "Draft" } });
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(screen.getByLabelText("Plan name")).toHaveValue("Standard");
});

test("a price box can be emptied for another price, and a price too high becomes the highest", () => {
  render(<Fixture actions={[]} />);
  const snack = within(screen.getByRole("group", { name: "Snack" }));
  fireEvent.click(snack.getByRole("button", { name: "Paid" }));
  const box = snack.getByRole("spinbutton");
  const before = Number((box as HTMLInputElement).value);
  fireEvent.change(box, { target: { value: "" } });
  expect(box).toHaveValue(null);
  fireEvent.blur(box);
  expect(box).toHaveValue(before);
  fireEvent.change(box, { target: { value: "" } });
  fireEvent.change(box, { target: { value: "6" } });
  expect(snack.getByRole("slider")).toHaveValue("6");
  fireEvent.change(box, { target: { value: "999" } });
  fireEvent.blur(box);
  expect(box).toHaveValue(Number(box.getAttribute("max")));
});

test("an exact price is saved to the selected class and discarding restores the saved menu", () => {
  const actions: Decision[] = [];
  render(<Fixture actions={actions} />);
  const snack = within(screen.getByRole("group", { name: "Snack" }));
  fireEvent.click(snack.getByRole("button", { name: "Paid" }));
  fireEvent.change(snack.getByRole("spinbutton"), { target: { value: "4" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(actions.at(-1)).toMatchObject({ do: "savePlan", menus: { economy: { snack: 4 }, business: { snack: 0 } } });
  fireEvent.click(snack.getByRole("button", { name: "Not offered" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(snack.getByRole("spinbutton")).toHaveValue(4);
});
