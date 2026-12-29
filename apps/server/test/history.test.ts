import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { openDatabase, type Db } from "../src/db.js";
import { buildApp } from "../src/app.js";
import { MatchError, answerInvitation, createMatch, playMove, rememberMember, replayOf, resign } from "../src/matches.js";
import { saveRecord } from "../src/records.js";
import { recordComputerResult } from "../src/stats.js";
import { historyFor } from "../src/history.js";

const mum = { id: "mum", name: "Мама" };
const dad = { id: "dad", name: "Dad" };
const mv = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
// Fool's mate: Black mates on move two.
const FOOLS = ["f2f3", "e7e5", "g2g4", "d8h4"].map(mv);

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  rememberMember(db, mum);
  rememberMember(db, dad);
});

/** A finished online match of `game`: mum (seat 0) and dad, dad resigning after mum's first move. */
function finished(game: string, options: unknown, first?: unknown) {
  const created = createMatch(db, mum, { game, options, opponent: dad, seat: 0 });
  answerInvitation(db, "dad", created.id, "accept");
  if (first) playMove(db, "mum", created.id, first, 0);
  resign(db, "dad", created.id);
  return created.id;
}

const at = (table: string, when: string, where = "1 = 1") => db.prepare(`UPDATE ${table} SET finished_at = ? WHERE ${where}`).run(when);

describe("game history", () => {
  it("lists every kind of finished game, newest first, from the member's side", () => {
    const chessId = finished("chess", {}, mv("e2e4"));
    at("matches", "2026-12-10T10:00:00.000Z", `id = '${chessId}'`);
    const dotsId = finished("dots", { size: 10, targetCaptures: 1 });
    at("matches", "2026-12-09T10:00:00.000Z", `id = '${dotsId}'`);
    saveRecord(db, "mum", { game: "chess", key: "game-key-0001", mode: "computer", level: "easy", seat: 1, moves: FOOLS });
    recordComputerResult(db, "mum", { game: "chess", level: "easy", result: "won", key: "game-key-0001", strength: 20 });
    at("game_records", "2026-12-08T10:00:00.000Z");
    recordComputerResult(db, "mum", { game: "checkers", level: "hard", result: "lost", key: "game-key-0002" });
    at("computer_results", "2026-12-07T10:00:00.000Z", "game = 'checkers'");
    // An unfinished match is not history.
    createMatch(db, mum, { game: "chess", options: {}, opponent: dad, seat: 0 });

    const mine = historyFor(db, "mum");
    expect(mine.map((item) => [item.source, item.game, item.result])).toEqual([
      ["match", "chess", "won"],
      ["match", "dots", "won"],
      ["record", "chess", "won"],
      ["result", "checkers", "lost"]
    ]);
    expect(mine[0]).toMatchObject({ opponent: "Dad", seat: 0, reason: "resigned", moveCount: 1, replayable: true });
    // A rated chess game says what it did to the rating; the computer game too, found by its key.
    expect(mine[0].ratingChange).toBeGreaterThan(0);
    expect(mine[2]).toMatchObject({ mode: "computer", level: "easy", strength: 20, ratingChange: expect.any(Number) });
    expect(mine[1].ratingChange).toBeNull();
    expect(mine[3]).toMatchObject({ mode: "computer", level: "hard", replayable: false, moveCount: null });

    // Dad sees the two matches from his side, and none of mum's own games.
    expect(historyFor(db, "dad").map((item) => [item.game, item.result])).toEqual([["chess", "lost"], ["dots", "lost"]]);
    expect(historyFor(db, "mum", { game: "dots" }).map((item) => item.id)).toEqual([dotsId]);
  });

  it("hands a finished match's moves to its players only, and not before it is over", () => {
    const id = finished("dominoes", {}, undefined);
    const replay = replayOf(db, "dad", id);
    expect(replay).toMatchObject({ id, game: "dominoes", seat: 1, winner: 0, finishReason: "resigned" });
    expect(typeof replay.seed).toBe("number");
    expect(() => replayOf(db, "nobody", id)).toThrow(MatchError);

    const on = createMatch(db, mum, { game: "chess", options: {}, opponent: dad, seat: 0 });
    answerInvitation(db, "dad", on.id, "accept");
    expect(() => replayOf(db, "mum", on.id)).toThrow(/not over/);
  });
});

describe("history API", () => {
  const SECRET = "s3cret-s3cret-s3cret";
  const as = (id: string, name: string, role = "member", extra: Record<string, string> = {}) => ({
    "x-isputnik-gateway": SECRET,
    "x-isputnik-user-id": id,
    "x-isputnik-user-name": encodeURIComponent(name),
    "x-isputnik-user-role": role,
    ...extra
  });
  let app: FastifyInstance;
  beforeEach(async () => {
    app = await buildApp({ gatewaySecret: SECRET, devUser: null, staticPath: "", dbPath: ":memory:", version: "0.0.0-test", stage: null });
  });
  afterEach(async () => {
    await app.close();
  });

  it("lists the member's games, opens a match's moves for its players, and refuses others", async () => {
    const made = await app.inject({ method: "POST", url: "/games/api/matches", headers: as("mum", "Мама"), payload: { game: "chess", options: {}, opponent: dad, seat: 0 } });
    const { id } = made.json();
    await app.inject({ method: "POST", url: `/games/api/matches/${id}/accept`, headers: as("dad", "Dad") });
    await app.inject({ method: "POST", url: `/games/api/matches/${id}/resign`, headers: as("dad", "Dad") });

    const list = await app.inject({ method: "GET", url: "/games/api/history", headers: as("mum", "Мама") });
    expect(list.json().items.map((item: { id: string }) => item.id)).toEqual([id]);
    expect((await app.inject({ method: "GET", url: "/games/api/history?game=nope", headers: as("mum", "Мама") })).statusCode).toBe(400);

    expect((await app.inject({ method: "GET", url: `/games/api/matches/${id}/replay`, headers: as("dad", "Dad") })).json()).toMatchObject({ id, moves: [] });
    expect((await app.inject({ method: "GET", url: `/games/api/matches/${id}/replay`, headers: as("kid", "Kid") })).statusCode).toBe(404);
    // A guest sees nothing of the family's games: only their own match.
    const asGuest = as("guest_abc123def456", "Alex", "guest", { "x-isputnik-guest-match": "m1234567890abcde" });
    const guestList = await app.inject({ method: "GET", url: "/games/api/history", headers: asGuest });
    expect(guestList.json().items).toEqual([]);
    expect((await app.inject({ method: "GET", url: `/games/api/matches/${id}/replay`, headers: asGuest })).statusCode).toBe(403);
  });
});
