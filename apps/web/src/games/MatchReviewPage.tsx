import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { List } from "lucide-react";
import {
  getGame, otherPlayer,
  type CheckersState, type DominoesState, type DotsState, type GameEvent, type GameStatus, type PlayerIndex, type StarBattleState, type Tile
} from "@isputnik/games-engine";
import type { TFunction } from "i18next";
import { fetchGameRecord, fetchMatchReplay, type MatchReplay, type ReviewRecord } from "../api";
import { Comms } from "../shared/Comms";
import { GameStage } from "../shared/GameStage";
import { MessageBox } from "../shared/MessageBox";
import type { CommsLine } from "../shared/commsLines";
import { PHONE, PHONE_ARENA, useMediaQuery } from "../shared/useMediaQuery";
import { follow, href } from "../router";
import { CATALOG } from "./catalog";
import { ReplayControls, ReplayNote, useReplay } from "./chess/replay";
import { CheckersTable } from "./checkers/CheckersTable";
import { DotsBoard } from "./dots/DotsBoard";
import { dotsLines } from "./dots/comms";
import { DominoesTable } from "./dominoes/DominoesTable";
import { DominoesScore } from "./dominoes/DominoesPanel";
import { dominoesLines } from "./dominoes/comms";
import { SectorPanel, StarBattleBoards } from "./starbattle/StarBattleBoards";
import { starBattleLines } from "./starbattle/comms";

type State = { status: GameStatus };

/** A finished game to step through: an online match, or one kept from this
 *  member's device — the same rules played again either way. */
interface Reviewed {
  game: string;
  options: unknown;
  seed: number | null;
  moves: unknown[];
  /** Each seat's name as the board shows it: "You" for the member. */
  names: [string, string];
  /** Each seat's own name, for the line under the result. */
  players: [string, string];
  /** The member's seat; null when they played both sides at one screen. */
  seat: PlayerIndex | null;
  winner: PlayerIndex | null;
  finishReason: string | null;
  finishedAt: string;
}

function fromMatch(match: MatchReplay, t: TFunction): Reviewed {
  const players: [string, string] = [match.players[0].name, match.players[1].name];
  const names: [string, string] = [match.seat === 0 ? t("match.you") : players[0], match.seat === 1 ? t("match.you") : players[1]];
  return { ...match, names, players };
}

/** A game from one device: the member against the computer, or two at one
 *  screen (Dots: Blue and Red; Checkers: White and Black). */
function fromRecord(record: ReviewRecord, t: TFunction): Reviewed {
  let names: [string, string];
  if (record.seat !== null) {
    const computer = t("chess.players.computer");
    names = record.seat === 0 ? [t("match.you"), computer] : [computer, t("match.you")];
  } else if (record.game === "checkers") {
    names = [t("checkers.white"), t("checkers.black")];
  } else {
    names = [t("dots.players.blue"), t("dots.players.red")];
  }
  return {
    game: record.game, options: record.options ?? {}, seed: record.seed, moves: record.moves,
    names, players: names, seat: record.seat, winner: record.winner, finishReason: record.reason, finishedAt: record.finishedAt
  };
}

interface Replayed {
  /** The position before any move, then after each one. */
  positions: State[];
  /** What each move did, by the move's index (null: nothing worth a line). */
  events: (GameEvent | null)[];
}

/** Plays the match through the rules again, as the server does: a game ended
 *  by resignation, agreement or the clock ends that way after its last move. */
function replayMatch(match: Reviewed): Replayed {
  const game = getGame(match.game);
  if (!game) throw new Error(`Unknown game "${match.game}"`);
  let state = game.createGame(match.options, match.seed ?? undefined) as State;
  const positions: State[] = [state];
  const events: (GameEvent | null)[] = [];
  for (const move of match.moves) {
    const next = game.applyMove(state, move) as State;
    events.push(game.narrate?.(state, move, next) ?? null);
    positions.push(next);
    state = next;
  }
  const reason = match.finishReason;
  if (state.status.kind === "playing" && (reason === "agreed" || reason === "resigned")) {
    positions[positions.length - 1] = game.finish(state, reason, match.winner === null ? undefined : otherPlayer(match.winner)) as State;
  } else if (state.status.kind === "playing" && reason === "timeout" && game.timeout) {
    positions[positions.length - 1] = game.timeout(state, state.status.turn) as State;
  }
  return { positions, events };
}

// A finished game of Dots, Star Battle, Dominoes or Checkers, to step through
// from Game history — an online match, or one played on the member's device:
// the board at any move, what each move did, and Start · Back · Play ·
// Forward · End. It opens at the final position. Only the players can open
// it (the server answers no one else); hidden things — the other fleet, the
// other hand — are shown, the game being over.
export function MatchReviewPage({ gameId, source, id }: { gameId: string; source: "match" | "record"; id: string }) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE);
  const narrow = useMediaQuery(PHONE_ARENA);
  const [match, setMatch] = useState<Reviewed | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const load = source === "match"
      ? fetchMatchReplay(id).then((answer) => fromMatch(answer, t))
      : fetchGameRecord(id).then((answer) => fromRecord(answer, t));
    load.then(
      (answer) => {
        if (!live) return;
        if (answer.game !== gameId) setError(t("history.review.wrongGame"));
        else setMatch(answer);
      },
      (failure: unknown) => live && setError(failure instanceof Error ? failure.message : String(failure))
    );
    return () => {
      live = false;
    };
  }, [gameId, source, id, t]);

  const replayed = useMemo(() => {
    if (!match) return null;
    try {
      return replayMatch(match);
    } catch {
      return null;
    }
  }, [match]);
  const replay = useReplay(match?.moves.length ?? 0);
  const title = CATALOG[gameId] ? t(CATALOG[gameId].name) : gameId;
  const back = (
    <a className="secondary-button" href={href("history")} onClick={(event) => follow(event, href("history"))}>
      <List size={16} aria-hidden="true" /> {t("history.title")}
    </a>
  );

  if (error || (match && !replayed)) {
    return (
      <GameStage
        className="review-stage"
        title={title}
        board={<div className="puzzle-board-wait" />}
        notices={<MessageBox tone="error" title={t("history.review.errorTitle")}>{error ?? t("history.review.broken")}</MessageBox>}
        actions={back}
      />
    );
  }
  if (!match || !replayed) {
    return <GameStage className="review-stage" title={title} board={<div className="puzzle-board-wait" />} score={<p className="muted">{t("history.loading")}</p>} />;
  }

  const { names } = match;
  // At one screen the member was both sides: the board is drawn from the first's.
  const seat: PlayerIndex = match.seat ?? 0;
  const shown = replayed.positions[replay.ply];
  const feed = replayed.events.slice(0, replay.ply).filter((event): event is GameEvent => event !== null);
  const result = match.winner === null
    ? t("history.drawn")
    : match.seat === null
      ? t("history.sideWon", { side: names[match.winner] })
      : match.winner === match.seat ? t("match.won") : t("match.lost", { name: names[otherPlayer(match.seat)] });
  const when = new Date(match.finishedAt).toLocaleDateString(i18n.language, { day: "numeric", month: "long", year: "numeric" });

  let board: React.ReactNode;
  let extra: React.ReactNode = null;
  let lines: CommsLine[];
  switch (gameId) {
    case "dots":
      board = <DotsBoard state={shown as DotsState} onPlace={() => undefined} disabled />;
      lines = dotsLines(feed, seat, names, t);
      break;
    case "checkers":
      board = <CheckersTable names={match.players} state={shown as CheckersState} movable={null} orientation={seat} onMove={() => undefined} />;
      lines = feed.map((event, index) => ({ key: `move-${index}`, kind: "event", who: event.by === seat ? "you" : "them", name: names[event.by], text: String(event.notation ?? "") }));
      break;
    case "dominoes": {
      const state = shown as DominoesState;
      const lastPlay = [...feed].reverse().find((event) => event.kind === "play");
      board = (
        <DominoesTable
          state={state}
          me={seat}
          names={names}
          active={false}
          selected={null}
          lastTile={lastPlay && !lastPlay.hand ? (lastPlay.tile as Tile) : null}
          phone={phone}
          onPick={() => undefined}
          onLay={() => undefined}
          onDraw={() => undefined}
          reveal
        />
      );
      extra = <DominoesScore totals={state.totals} target={state.target} hand={state.hand} me={seat} names={names} />;
      lines = dominoesLines(feed, seat, names, t);
      break;
    }
    case "starbattle": {
      const sectors = { state: shown as StarBattleState, viewer: seat, names, canFire: false, onFire: () => undefined, revealEnemy: true };
      board = narrow ? <StarBattleBoards {...sectors} /> : <SectorPanel side="enemy" {...sectors} />;
      if (!narrow) extra = <SectorPanel side="own" compact {...sectors} />;
      lines = starBattleLines(feed, seat, names, t("starbattle.columns"), t);
      break;
    }
    default:
      return <MessageBox tone="info" title={t("app.notFound")} />;
  }

  return (
    <GameStage
      className={`review-stage match-review is-${gameId}`}
      title={title}
      board={board}
      score={
        <div className="chess-status">
          <p className="chess-status-line is-finished">{result}</p>
          <p className="muted chess-reason">{[t("history.review.players", { first: match.players[0], second: match.players[1] }), when].join(" · ")}</p>
          <ReplayNote replay={replay} />
        </div>
      }
      notices={extra}
      log={<Comms lines={lines} />}
      actions={
        <>
          <ReplayControls replay={replay} />
          {back}
        </>
      }
    />
  );
}
