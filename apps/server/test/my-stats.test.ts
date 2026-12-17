import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Db } from "../src/db.js";
import { answerInvitation, createMatch, playMove, rememberMember, resign } from "../src/matches.js";
import { saveRecord } from "../src/records.js";
import { recordComputerResult } from "../src/stats.js";
import { myStats } from "../src/my-stats.js";

const mum = { id: "mum", name: "Мама" };
const dad = { id: "dad", name: "Dad" };
const mv = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
const FOOLS = ["f2f3", "e7e5", "g2g4", "d8h4"].map(mv);

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  rememberMember(db, mum);
  rememberMember(db, dad);
});

/** An online chess match between mum (seat 0) and dad; `loser` resigns. */
function match(loser: "mum" | "dad", when: string) {
  const created = createMatch(db, mum, { game: "chess", options: {}, opponent: dad, seat: 0 });
  answerInvitation(db, "dad", created.id, "accept");
  playMove(db, "mum", created.id, mv("e2e4"), 0);
  resign(db, loser, created.id);
  db.prepare("UPDATE matches SET finished_at = ? WHERE id = ?").run(when, created.id);
}

function computer(game: string, result: "won" | "lost" | "drawn", key: string, when: string) {
  recordComputerResult(db, "mum", { game, level: "normal", result, key });
  db.prepare("UPDATE computer_results SET finished_at = ? WHERE game_key = ?").run(when, key);
}

describe("my stats", () => {
  it("counts every kind of game, by month, game and mode, with runs of wins", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    computer("checkers", "won", "game-key-0001", "2026-08-02T10:00:00.000Z");
    computer("checkers", "won", "game-key-0002", "2026-08-03T10:00:00.000Z");
    computer("checkers", "won", "game-key-0003", "2026-08-04T10:00:00.000Z");
    computer("dots", "drawn", "game-key-0004", "2026-12-01T10:00:00.000Z");
    match("dad", "2026-12-05T10:00:00.000Z");
    match("mum", "2026-12-06T10:00:00.000Z");
    match("dad", "2026-12-10T10:00:00.000Z");
    // Two at one screen: counted as played, with no side of its own.
    saveRecord(db, "mum", { game: "chess", key: "game-key-0005", mode: "local", seat: null, moves: FOOLS });
    db.prepare("UPDATE game_records SET finished_at = ?").run("2026-12-12T10:00:00.000Z");

    const stats = myStats(db, "mum", "2026-12-01T00:00:00.000Z", now);
    expect(stats.all.total).toEqual({ played: 8, won: 5, lost: 1, drawn: 1 });
    expect(stats.month.total).toEqual({ played: 5, won: 2, lost: 1, drawn: 1 });
    expect(stats.all.byMode.online).toEqual({ played: 3, won: 2, lost: 1, drawn: 0 });
    expect(stats.all.byMode.computer.played).toBe(4);
    expect(stats.all.byMode.local.played).toBe(1);
    expect(stats.all.byGame.map((row) => [row.game, row.played])).toEqual([["chess", 4], ["checkers", 3], ["dots", 1]]);
    expect(stats.all.byGame[0].lastPlayed).toBe("2026-12-12T10:00:00.000Z");
    // Newest first: a win, then the loss; three checkers wins were the best run.
    expect(stats.streak).toBe(1);
    expect(stats.bestStreak).toBe(3);
    expect(stats.chessRating.games).toBeGreaterThan(0);
    // The last thirteen weeks: August is out.
    expect(stats.recent).toHaveLength(5);
  });

  it("is all zeros before the first game", () => {
    const stats = myStats(db, "mum");
    expect(stats.all.total).toEqual({ played: 0, won: 0, lost: 0, drawn: 0 });
    expect(stats.streak).toBe(0);
    expect(stats.bestStreak).toBe(0);
    expect(stats.recent).toEqual([]);
  });
});
