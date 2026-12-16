import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, upgradeDatabase, type Db } from "../src/db.js";
import { MatchError, answerDraw, answerInvitation, answerTakeback, createMatch, getMatch, playMove, rememberMember, resign } from "../src/matches.js";

const mum = { id: "mum", name: "Мама" };
const dad = { id: "dad", name: "Dad" };

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  rememberMember(db, mum);
  rememberMember(db, dad);
});

/** A chess match being played, mum White. */
function chessMatch(options: unknown = {}) {
  const created = createMatch(db, mum, { game: "chess", options, opponent: dad, seat: 0 });
  answerInvitation(db, "dad", created.id, "accept");
  return created.id;
}

const refused = (run: () => unknown) => {
  try {
    run();
  } catch (err) {
    return err instanceof MatchError ? err.status : -1;
  }
  return 0;
};

/** The board as a 64-letter string, a1 first. */
const pawnHome = (id: string) => (getMatch(db, "mum", id).state as unknown as { board: string }).board;

describe("takebacks in online chess", () => {
  it("takes back the asker's last move when the other side accepts", () => {
    const id = chessMatch();
    // Nothing of her own to take back yet.
    expect(getMatch(db, "mum", id).takeback).toEqual({ offeredBy: null, canOffer: false });
    expect(refused(() => answerTakeback(db, "mum", id, "offer"))).toBe(409);
    const before = pawnHome(id);

    playMove(db, "mum", id, { from: "e2", to: "e4" }, 0);
    expect(getMatch(db, "mum", id).takeback).toEqual({ offeredBy: null, canOffer: true });
    // Dad has made no move, so he has nothing to ask back.
    expect(getMatch(db, "dad", id).takeback).toEqual({ offeredBy: null, canOffer: false });

    expect(answerTakeback(db, "mum", id, "offer").takeback).toEqual({ offeredBy: 0, canOffer: false });
    expect(getMatch(db, "dad", id).takeback?.offeredBy).toBe(0);
    // Nobody accepts their own request.
    expect(refused(() => answerTakeback(db, "mum", id, "accept"))).toBe(409);

    const back = answerTakeback(db, "dad", id, "accept");
    expect(back).toMatchObject({ status: "playing", moveCount: 0, turn: 0 });
    expect(back.takeback).toEqual({ offeredBy: null, canOffer: false });
    expect(back.takebacks).toEqual([{ by: 0, toMove: 0 }]);
    expect(back.feed).toEqual([]);
    expect(pawnHome(id)).toEqual(before);
    // She plays something else from the same position.
    expect(playMove(db, "mum", id, { from: "d2", to: "d4" }, 0).moveCount).toBe(1);
  });

  it("takes back the reply too when the other side has already answered", () => {
    const id = chessMatch();
    playMove(db, "mum", id, { from: "e2", to: "e4" }, 0);
    playMove(db, "dad", id, { from: "e7", to: "e5" }, 1);
    answerTakeback(db, "mum", id, "offer");
    const back = answerTakeback(db, "dad", id, "accept");
    expect(back).toMatchObject({ moveCount: 0, turn: 0 });
    expect(back.takebacks).toEqual([{ by: 0, toMove: 0 }]);
  });

  it("is declined by an answer or by any move, and withdrawn by its maker", () => {
    const id = chessMatch();
    playMove(db, "mum", id, { from: "e2", to: "e4" }, 0);
    answerTakeback(db, "mum", id, "offer");
    expect(answerTakeback(db, "dad", id, "decline").takeback).toEqual({ offeredBy: null, canOffer: false });
    expect(getMatch(db, "mum", id).moveCount).toBe(1);

    // Mum may not ask again straight away: two moves first.
    expect(refused(() => answerTakeback(db, "mum", id, "offer"))).toBe(409);
    playMove(db, "dad", id, { from: "e7", to: "e5" }, 1);
    playMove(db, "mum", id, { from: "g1", to: "f3" }, 2);
    expect(getMatch(db, "mum", id).takeback?.canOffer).toBe(true);

    // Dad's move declines her request.
    answerTakeback(db, "mum", id, "offer");
    playMove(db, "dad", id, { from: "b8", to: "c6" }, 3);
    expect(getMatch(db, "dad", id).takeback?.offeredBy).toBeNull();
    expect(getMatch(db, "dad", id).moveCount).toBe(4);

    // Asked on his own turn, his own move ends it as well.
    answerTakeback(db, "dad", id, "offer");
    expect(refused(() => answerTakeback(db, "mum", id, "withdraw"))).toBe(409);
    expect(answerTakeback(db, "dad", id, "withdraw").takeback?.offeredBy).toBeNull();
  });

  it("clears a standing draw offer and keeps the clock to the moves left", () => {
    const id = chessMatch({ clock: { minutes: 3, increment: 2 } });
    playMove(db, "mum", id, { from: "e2", to: "e4" }, 0);
    playMove(db, "dad", id, { from: "e7", to: "e5" }, 1);
    playMove(db, "mum", id, { from: "g1", to: "f3" }, 2);
    answerDraw(db, "dad", id, "offer");
    answerTakeback(db, "mum", id, "offer");
    const back = answerTakeback(db, "dad", id, "accept");
    expect(back.moveCount).toBe(2);
    expect(back.draw?.offeredBy).toBeNull();
    const row = db.prepare("SELECT move_times, draw_offers FROM matches WHERE id = ?").get(id) as { move_times: string; draw_offers: string };
    expect(JSON.parse(row.move_times)).toHaveLength(2);
    // Dad's offer was made at move 3, now gone: it counts from move 2.
    expect(JSON.parse(row.draw_offers)).toEqual([null, 2]);
  });

  it("is only for chess, and only while the match is played", () => {
    const dots = createMatch(db, mum, { game: "dots", options: { size: 10, targetCaptures: 1 }, opponent: dad, seat: 0 });
    answerInvitation(db, "dad", dots.id, "accept");
    expect(getMatch(db, "mum", dots.id).takeback).toBeUndefined();
    expect(getMatch(db, "mum", dots.id).takebacks).toBeUndefined();
    expect(refused(() => answerTakeback(db, "mum", dots.id, "offer"))).toBe(400);

    const id = chessMatch();
    playMove(db, "mum", id, { from: "e2", to: "e4" }, 0);
    answerTakeback(db, "mum", id, "offer");
    resign(db, "dad", id);
    expect(refused(() => answerTakeback(db, "dad", id, "accept"))).toBe(409);
    expect(getMatch(db, "mum", id).takebacks).toEqual([]);
  });

  it("adds its columns to a database made before them", () => {
    const old = openDatabase(":memory:");
    old.exec("ALTER TABLE matches DROP COLUMN takeback_offer; ALTER TABLE matches DROP COLUMN takeback_offers; ALTER TABLE matches DROP COLUMN takebacks;");
    upgradeDatabase(old);
    const names = (old.prepare("PRAGMA table_info(matches)").all() as { name: string }[]).map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(["takeback_offer", "takeback_offers", "takebacks"]));
  });
});
