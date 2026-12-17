import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Checkers, Dots } from "@isputnik/games-engine";
import type { HistoryItem, MatchReplay, MyStats, ReviewRecord } from "../src/api";
import { activityWeeks } from "../src/pages/MyStatsSummary";
import { endingOf, useGameRecord } from "../src/shared/useGameRecord";
import { HistoryPage } from "../src/pages/HistoryPage";
import { MatchReviewPage } from "../src/games/MatchReviewPage";

vi.mock("../src/api", async () => {
  const actual = await vi.importActual<typeof import("../src/api")>("../src/api");
  return { ...actual, fetchHistory: vi.fn(), fetchMyStats: vi.fn(), fetchMatchReplay: vi.fn(), fetchGameRecord: vi.fn(), saveGameRecord: vi.fn() };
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
  vi.mocked(api.fetchMyStats).mockReset();
  vi.mocked(api.fetchMyStats).mockRejectedValue(new Error("offline"));
  vi.mocked(api.fetchMatchReplay).mockReset();
});

describe("Game history", () => {
  it("lists every game with its result, opponent and rating, each opening its review", async () => {
    vi.mocked(api.fetchHistory).mockResolvedValue([
      item({}),
      item({ id: "d1", game: "dots", result: "lost", winner: 1, reason: "target", moveCount: 40, ratingChange: null }),
      item({ source: "record", id: "r1", mode: "computer", level: "hard", opponent: null, result: "drawn", winner: null, reason: "agreed", moveCount: 20, ratingChange: -4 }),
      item({ source: "record", id: "r2", game: "dominoes", mode: "computer", level: "normal", opponent: null, result: "won", reason: "target", moveCount: 12, ratingChange: null }),
      item({ source: "result", id: "7", game: "checkers", mode: "computer", level: "easy", opponent: null, seat: null, result: "won", winner: null, reason: null, moveCount: null, ratingChange: null, replayable: false })
    ]);
    render(<HistoryPage game={null} />);
    const links = await screen.findAllByRole("link", { name: /·/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/games/chess/review/m/m1", "/games/dots/review/m/d1", "/games/chess/review/r1", "/games/dominoes/review/r2"]);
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
    render(<MatchReviewPage gameId="dots" source="match" id="d1" />);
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
    render(<MatchReviewPage gameId="dots" source="match" id="zz" />);
    await waitFor(() => expect(screen.getByText("Unable to open the game")).toBeInTheDocument());
    expect(screen.getByText("Match not found")).toBeInTheDocument();
  });
});

describe("a game played on this device", () => {
  it("steps through Checkers played two at one screen", async () => {
    const first = Checkers.legalMoves(Checkers.createGame())[0];
    const record: ReviewRecord = {
      source: "record", id: "rec7", game: "checkers", mode: "local", level: null, seat: null, opponent: null,
      winner: 1, reason: "resigned", moveCount: 1, finishedAt: "2026-12-15T18:00:00.000Z",
      moves: [first] as unknown as ReviewRecord["moves"], options: {}, seed: null
    };
    vi.mocked(api.fetchGameRecord).mockResolvedValue(record);
    const user = userEvent.setup();
    render(<MatchReviewPage gameId="checkers" source="record" id="rec7" />);
    expect(await screen.findByText("Black won")).toBeInTheDocument();
    expect(screen.getByText(/White – Black/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText("Looking back: 0 of 1")).toBeInTheDocument();
    expect(api.fetchGameRecord).toHaveBeenCalledWith("rec7");
  });

  it("sends a finished game once, with how it ended", async () => {
    vi.mocked(api.saveGameRecord).mockReset().mockResolvedValue({ recorded: true, id: "rec8" });
    const state = Dots.finish(Dots.applyMove(Dots.createGame({ size: 10, targetCaptures: null }), { x: 1, y: 1 }), "resigned", 1);
    const input = { game: "dots" as const, key: "dots-key-0042", mode: "local" as const, moves: state.moves, finish: endingOf(state.status) };
    const { result, rerender } = renderHook(({ on }) => useGameRecord(on ? input : null), { initialProps: { on: false } });
    expect(result.current).toBeNull();
    rerender({ on: true });
    await waitFor(() => expect(result.current).toBe("rec8"));
    rerender({ on: true });
    expect(api.saveGameRecord).toHaveBeenCalledTimes(1);
    expect(api.saveGameRecord).toHaveBeenCalledWith(expect.objectContaining({ finish: { reason: "resigned", resigning: 1 } }));
  });
});

const tally = (played: number, won: number, lost: number, drawn: number) => ({ played, won, lost, drawn });
const myStats = (over: Partial<MyStats> = {}): MyStats => ({
  since: "2026-12-01T05:00:00.000Z",
  month: {
    total: tally(3, 2, 1, 0),
    byGame: [{ game: "chess", ...tally(3, 2, 1, 0), lastPlayed: "2026-12-14T18:00:00.000Z" }],
    byMode: { online: tally(1, 1, 0, 0), computer: tally(2, 1, 1, 0), local: tally(0, 0, 0, 0) }
  },
  all: {
    total: tally(10, 6, 3, 1),
    byGame: [
      { game: "chess", ...tally(7, 4, 2, 1), lastPlayed: "2026-12-14T18:00:00.000Z" },
      { game: "dots", ...tally(3, 2, 1, 0), lastPlayed: "2026-11-02T18:00:00.000Z" }
    ],
    byMode: { online: tally(4, 3, 1, 0), computer: tally(5, 3, 2, 0), local: tally(1, 0, 0, 0) }
  },
  streak: 2,
  bestStreak: 4,
  chessRating: { rating: 1180, games: 7, provisional: false, change: 12 },
  puzzles: { rating: 1050, played: 9, solved: 6, streak: 1 },
  arcade: [{ game: "sputnik", variant: "A", best: 212, played: 5 }],
  recent: ["2026-12-14T18:00:00.000Z", "2026-12-14T19:00:00.000Z"],
  ...over
});

describe("My stats", () => {
  it("shows the member's numbers above the history, this month or all time", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchHistory).mockResolvedValue([item({})]);
    vi.mocked(api.fetchMyStats).mockResolvedValue(myStats());
    render(<HistoryPage game={null} />);
    expect(await screen.findByRole("heading", { name: "My stats" })).toBeInTheDocument();
    const tiles = () => screen.getAllByRole("definition").map((d) => d.textContent);
    await waitFor(() => expect(tiles()).toEqual(["3", "2", "2", "1180", "1050"]));
    expect(screen.getByText("best: 4 in a row")).toBeInTheDocument();
    expect(screen.getByText("2 games in the last 13 weeks · days played: 1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All time" }));
    expect(tiles()[0]).toBe("10");
    expect(screen.getByText("Two at one screen")).toBeInTheDocument();
    expect(screen.getByText("best 212 · 5 runs")).toBeInTheDocument();
  });

  it("opens a game's own history from its row", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchHistory).mockResolvedValue([item({})]);
    vi.mocked(api.fetchMyStats).mockResolvedValue(myStats());
    render(<HistoryPage game={null} />);
    await user.click(await screen.findByRole("button", { name: "All time" }));
    await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Dots" }));
    await waitFor(() => expect(api.fetchHistory).toHaveBeenLastCalledWith("dots"));
    expect(window.location.pathname + window.location.search).toBe("/games/stats?game=dots");
  });

  it("lays the last thirteen weeks out Monday first, ending this week", () => {
    // Wednesday 16 December 2026.
    const weeks = activityWeeks(["2026-12-14T12:00:00", "2026-12-14T13:00:00", "2026-12-15T12:00:00"], new Date(2026, 11, 16, 12));
    expect(weeks).toHaveLength(13);
    const last = weeks[12];
    expect(last[0].key).toBe("2026-12-14");
    expect(last.map((day) => day.count)).toEqual([2, 1, 0, 0, 0, 0, 0]);
    expect(last.map((day) => day.future)).toEqual([false, false, false, true, true, true, true]);
  });
});
