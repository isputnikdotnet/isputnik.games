import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HistoryItem, MatchReplay } from "../src/api";
import { HistoryPage } from "../src/pages/HistoryPage";
import { MatchReviewPage } from "../src/games/MatchReviewPage";

vi.mock("../src/api", async () => {
  const actual = await vi.importActual<typeof import("../src/api")>("../src/api");
  return { ...actual, fetchHistory: vi.fn(), fetchMatchReplay: vi.fn() };
});
import * as api from "../src/api";

const item = (over: Partial<HistoryItem>): HistoryItem => ({
  source: "match", id: "m1", game: "chess", mode: "online", level: null, strength: null, opponent: "Dad", opponentGuest: false,
  seat: 0, result: "won", winner: 0, reason: "resigned", moveCount: 31, finishedAt: "2026-12-14T18:00:00.000Z",
  ratingChange: 12, replayable: true, ...over
});

beforeEach(() => {
  window.history.replaceState(null, "", "/games/history");
  vi.mocked(api.fetchHistory).mockReset();
  vi.mocked(api.fetchMatchReplay).mockReset();
});

describe("Game history", () => {
  it("lists every game with its result, opponent and rating, each opening its review", async () => {
    vi.mocked(api.fetchHistory).mockResolvedValue([
      item({}),
      item({ id: "d1", game: "dots", result: "lost", winner: 1, reason: "target", moveCount: 40, ratingChange: null }),
      item({ source: "record", id: "r1", mode: "computer", level: "hard", opponent: null, result: "drawn", winner: null, reason: "agreed", moveCount: 20, ratingChange: -4 }),
      item({ source: "result", id: "7", game: "checkers", mode: "computer", level: "easy", opponent: null, seat: null, result: "won", winner: null, reason: null, moveCount: null, ratingChange: null, replayable: false })
    ]);
    render(<HistoryPage game={null} />);
    const links = await screen.findAllByRole("link", { name: /·/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/games/chess/review/m/m1", "/games/dots/review/m/d1", "/games/chess/review/r1"]);
    expect(links[0]).toHaveTextContent("Won");
    expect(links[0]).toHaveTextContent("Chess · vs Dad");
    expect(links[0]).toHaveTextContent("16 moves");
    expect(links[0]).toHaveTextContent("by resignation");
    expect(links[0]).toHaveTextContent("rating +12");
    expect(links[1]).toHaveTextContent("Lost");
    expect(links[1]).toHaveTextContent("40 moves");
    expect(links[2]).toHaveTextContent("vs Computer (Hard)");
    expect(links[2]).toHaveTextContent("rating -4");
    // A result with no moves is listed, not opened.
    expect(screen.getByText(/moves not kept/)).toBeInTheDocument();
    expect(screen.getByText(/Checkers · vs Computer \(Easy\)/).closest("a")).toBeNull();
  });

  it("narrows the list to one game", async () => {
    vi.mocked(api.fetchHistory).mockResolvedValue([]);
    const user = userEvent.setup();
    render(<HistoryPage game={null} />);
    expect(await screen.findByText(/No finished games yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dominoes" }));
    expect(api.fetchHistory).toHaveBeenLastCalledWith("dominoes");
    expect(await screen.findByText("No finished games of Dominoes yet.")).toBeInTheDocument();
    expect(window.location.search).toBe("?game=dominoes");
  });
});

describe("a finished match of another game", () => {
  it("steps through a game of Dots from the start", async () => {
    const replay: MatchReplay = {
      id: "d1", game: "dots", options: { size: 10, targetCaptures: 1 }, seed: null,
      moves: [{ x: 0, y: 0 }, { x: 5, y: 5 }],
      players: [{ id: "mum", name: "Мама" }, { id: "dad", name: "Dad" }],
      seat: 0, winner: 0, finishReason: "resigned", finishedAt: "2026-12-14T18:00:00.000Z"
    };
    vi.mocked(api.fetchMatchReplay).mockResolvedValue(replay);
    const user = userEvent.setup();
    render(<MatchReviewPage gameId="dots" matchId="d1" />);
    expect(await screen.findByText("You win")).toBeInTheDocument();
    expect(screen.getByText(/Мама – Dad/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Looking back: 0 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Forward" }));
    expect(screen.getByText("Looking back: 1 of 2")).toBeInTheDocument();
    expect(api.fetchMatchReplay).toHaveBeenCalledWith("d1");
  });

  it("says so when the match cannot be opened", async () => {
    vi.mocked(api.fetchMatchReplay).mockRejectedValue(new Error("Match not found"));
    render(<MatchReviewPage gameId="dots" matchId="zz" />);
    await waitFor(() => expect(screen.getByText("Unable to open the game")).toBeInTheDocument());
    expect(screen.getByText("Match not found")).toBeInTheDocument();
  });
});
