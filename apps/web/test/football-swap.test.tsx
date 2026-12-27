import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "../src/i18n";
import { footballApi, type TransfersView } from "../src/games/football/api";
import { TransfersSection } from "../src/games/football/transfers";

// Swaps between members on the Transfers page: the bid with a player and cash
// either way, and the answer that shows both sides.

const row = (id: number, last: string, value: number) => ({
  id, first: "Al", last, age: 24, nationality: "ENG", position: "ST" as const, level: 9, levelRange: null, value, wage: 500, photo: null
});
const club = (id: number, en: string) => ({ id, name: { en, ru: en }, short: en.slice(0, 3), tier: 4, crest: { shape: 0, primary: "#112233", secondary: "#ffffff", emblem: 0, pattern: 0 } });

const view = (over: Partial<TransfersView> = {}) => ({
  clubs: [club(1, "Ann Town"), club(2, "Ben City")],
  window: true, budget: 100_000, wages: 5000, wageBudget: 9000, squadSize: 24, squadMax: 28, squadFloor: 18, transferBan: false, season: 1, scoutCost: 1500,
  market: [{ ...row(20, "Target", 60_000), club: 2, fee: null, askWage: 500, refusal: "otherMember", loanRefusal: "notLoanable" }],
  mine: [
    { ...row(10, "Dear", 90_000), listed: null, releaseCost: 0, until: 3, canRenew: false, morale: 50, loanFrom: null, forLoan: false, held: false },
    { ...row(11, "Promised", 40_000), listed: null, releaseCost: 0, until: 3, canRenew: false, morale: 50, loanFrom: null, forLoan: false, held: true }
  ],
  loans: { in: 0, out: 0, maxIn: 4, maxOut: 6 }, loanedOut: [], bids: [], myBids: [],
  ...over
}) as unknown as TransfersView;

const show = () => render(<TransfersSection worldId="w" version={0} onChanged={() => {}} />);

describe("football swaps between members", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("bids a player, and asks cash back when he is worth more", async () => {
    vi.spyOn(footballApi, "transfers").mockResolvedValue(view());
    const bid = vi.spyOn(footballApi, "memberBid").mockResolvedValue({ ok: true });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Make a bid" }));
    const dialog = await screen.findByRole("dialog");
    const picker = within(dialog).getByRole("combobox");
    // One promised in another deal isn't offered.
    expect(within(picker).queryByText(/Promised/)).toBeNull();
    fireEvent.change(picker, { target: { value: "10" } });
    // 60k for a player worth 90k: they owe the 30k.
    expect(within(dialog).getByRole("spinbutton")).toHaveValue(30);
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the bid" }));
    await waitFor(() => expect(bid).toHaveBeenCalledWith("w", 20, -30_000, 10));
  });

  it("sends an even swap with no cash", async () => {
    vi.spyOn(footballApi, "transfers").mockResolvedValue(view());
    const bid = vi.spyOn(footballApi, "memberBid").mockResolvedValue({ ok: true });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Make a bid" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "10" } });
    fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "0" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the bid" }));
    await waitFor(() => expect(bid).toHaveBeenCalledWith("w", 20, 0, 10));
  });

  it("shows both sides before a swap is accepted", async () => {
    vi.spyOn(footballApi, "transfers").mockResolvedValue(view({
      bids: [{ player: 10, club: 2, fee: 15_000, final: false, approach: false, loan: false, member: true, swap: row(20, "Target", 60_000), playerName: "Al Dear" }] as unknown as TransfersView["bids"]
    }));
    const answer = vi.spyOn(footballApi, "answerBid").mockResolvedValue({ ok: true, outcome: "sold", fee: 15_000 });
    show();
    expect(await screen.findByText(/bids Al Target and £15k for Al Dear/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Swap Al Dear for Al Target?")).toBeInTheDocument();
    expect(within(dialog).getByText("You get").nextElementSibling).toHaveTextContent(/Al Target.*and £15k/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Swap players" }));
    await waitFor(() => expect(answer).toHaveBeenCalledWith("w", 10, 2, true));
    expect(await screen.findByText("Al Dear swapped for Al Target")).toBeInTheDocument();
  });
});
