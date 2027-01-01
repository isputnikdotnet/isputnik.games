import { useCallback, useEffect, useState } from "react";
import { newGameKey } from "../../shared/gameKey";
import { Chess, clockRunning, flagged, timeLeft, type ChessMove, type PlayerIndex, type TimeControl } from "@isputnik/games-engine";
import { clearChessGame, loadChessGame, loadChessSetup, saveChessGame, saveChessSetup, shelveChessGame, takeShelvedGame, type ChessSetup, type LoadedChessGame } from "./storage";
import { thinkTime } from "./thinkTime";

// One local game of chess: the position, the setup it was started with, and
// the moves on it. Every change goes through the engine and is saved at once;
// the computer takes its turn from an effect, after thinking it over for a
// moment (thinkTime.ts) while the table shows that it does.
export const COMPUTER_PACE = { scale: 1 };

/** How often a running clock is redrawn and checked for a fallen flag. */
const TICK_MS = 200;

/** The clock as the table shows it: each side's time left, and whose is running. */
export interface ChessClock {
  control: TimeControl;
  left: [number, number];
  running: PlayerIndex | null;
}

export interface ChessGameController {
  game: LoadedChessGame | null;
  thinking: boolean;
  start(setup: ChessSetup): void;
  move(move: ChessMove): void;
  undo(): void;
  /** Ends the game as a draw both players agreed (two at one screen). */
  agreeDraw(): void;
  /** The person at the screen gives up; with two, the side to move does. */
  resign(): void;
  /** Changes how well the computer plays (a numbered level, 1-10), from its
   *  next move on; the next new game starts at this level too. */
  setLevel(level: number): void;
  abandon(): void;
  /** Puts the game in progress aside on this device (Save and leave). */
  shelve(): void;
  /** Takes a game put aside back onto the board. */
  resume(id: string): void;
  /** The seat a person at this screen may move now, or null. */
  humanToMove: PlayerIndex | null;
  /** The clock, in a game that has one. */
  clock: ChessClock | null;
}

export function isComputerSeat(setup: ChessSetup, player: PlayerIndex): boolean {
  return setup.mode === "computer" && setup.computerPlays === player;
}

/** The seat of the person playing the computer; null when two share the screen. */
export function humanSeat(setup: ChessSetup): PlayerIndex | null {
  return setup.mode === "computer" ? (setup.computerPlays === 0 ? 1 : 0) : null;
}

export function useChessGame(): ChessGameController {
  const [game, setGame] = useState<LoadedChessGame | null>(() => loadChessGame());
  const [thinking, setThinking] = useState(false);
  // The time as of the clock's last tick, for drawing it.
  const [now, setNow] = useState(() => Date.now());

  const change = useCallback((next: (current: LoadedChessGame) => LoadedChessGame | null) => {
    setGame((current) => {
      if (!current) return current;
      const updated = next(current);
      if (updated && updated !== current) saveChessGame(updated);
      return updated ?? current;
    });
  }, []);

  const start = useCallback((setup: ChessSetup) => {
    saveChessSetup(setup);
    const next = { setup, key: newGameKey(), state: Chess.createGame(), spent: [], turnStartedAt: Date.now() };
    saveChessGame(next);
    setGame(next);
  }, []);

  const move = useCallback((played: ChessMove) => {
    // Read the clock before the update: React may run an updater twice.
    const at = Date.now();
    change((current) => {
      if (current.state.status.kind !== "playing") return null;
      const think = Math.max(0, at - current.turnStartedAt);
      const clock = current.setup.clock;
      // A move made after the flag fell does not count: the game is lost on time.
      const out = clock ? flagged(clock, current.spent, think) : null;
      if (out !== null) return { ...current, state: Chess.timeout(current.state, out) };
      try {
        const state = Chess.applyMove(current.state, played);
        return { ...current, state, spent: [...current.spent, think], turnStartedAt: at };
      } catch {
        return null;
      }
    });
  }, [change]);

  const undo = useCallback(() => {
    const at = Date.now();
    change((current) => {
      if (current.state.moves.length === 0) return null;
      let state = Chess.undoMove(current.state);
      // Against the computer, undo takes back the pair — its reply and your
      // move — so it is your turn again rather than the computer's.
      if (current.setup.mode === "computer" && state.status.kind === "playing"
        && isComputerSeat(current.setup, state.status.turn) && state.moves.length > 0) {
        state = Chess.undoMove(state);
      }
      return { ...current, state, spent: current.spent.slice(0, state.moves.length), turnStartedAt: at };
    });
  }, [change]);

  const agreeDraw = useCallback(() => {
    change((current) => (current.state.status.kind === "playing"
      ? { ...current, state: Chess.finish(current.state, "agreed") }
      : null));
  }, [change]);

  const resign = useCallback(() => {
    change((current) => {
      const status = current.state.status;
      if (status.kind !== "playing") return null;
      const loser = humanSeat(current.setup) ?? status.turn;
      return { ...current, state: Chess.finish(current.state, "resigned", loser) };
    });
  }, [change]);

  const setLevel = useCallback((number: number) => {
    const strength = Chess.strengthOfNumber(number);
    const chosen = { level: Chess.levelOfStrength(strength), levelMode: "level", strength } as const;
    saveChessSetup({ ...loadChessSetup(), ...chosen });
    change((current) => (current.setup.strength === strength && current.setup.levelMode === "level"
      ? null
      : { ...current, setup: { ...current.setup, ...chosen } }));
  }, [change]);

  const abandon = useCallback(() => {
    clearChessGame();
    setGame(null);
  }, []);

  const shelve = useCallback(() => {
    if (game && game.state.status.kind === "playing") shelveChessGame(game);
    clearChessGame();
    setGame(null);
  }, [game]);

  const resume = useCallback((id: string) => {
    const taken = takeShelvedGame(id);
    if (!taken) return;
    // Its clock picks up from now: the time it spent on the shelf is not counted.
    const next = { ...taken, turnStartedAt: Date.now() };
    saveChessGame(next);
    setGame(next);
  }, []);

  const status = game?.state.status;
  const computerTurn = Boolean(game && status?.kind === "playing" && isComputerSeat(game.setup, status.turn));
  const control = game?.setup.clock ?? null;
  const ticking = Boolean(control && status?.kind === "playing" && clockRunning(game!.spent.length));

  // While a clock runs: redraw it, and end the game the moment a flag falls.
  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(() => {
      const at = Date.now();
      setNow(at);
      change((current) => {
        const clock = current.setup.clock;
        if (!clock || current.state.status.kind !== "playing") return null;
        const out = flagged(clock, current.spent, at - current.turnStartedAt);
        return out === null ? null : { ...current, state: Chess.timeout(current.state, out) };
      });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [ticking, change]);

  useEffect(() => {
    if (!computerTurn || !game) {
      setThinking(false);
      return;
    }
    setThinking(true);
    const { strength, clock } = game.setup;
    const state = game.state;
    const left = clock ? timeLeft(clock, game.spent, 0)[state.toMove] : null;
    const timer = window.setTimeout(() => {
      const answer = Chess.chooseChessMoveAt(state, strength, Math.random);
      setThinking(false);
      if (answer) move(answer);
    }, thinkTime(state, left, Math.random) * COMPUTER_PACE.scale);
    return () => window.clearTimeout(timer);
  }, [computerTurn, game, move]);

  return {
    game,
    thinking,
    start,
    move,
    undo,
    agreeDraw,
    resign,
    setLevel,
    abandon,
    shelve,
    resume,
    humanToMove: game && status?.kind === "playing" && !computerTurn ? status.turn : null,
    clock: game && control ? {
      control,
      left: timeLeft(control, game.spent, ticking ? Math.max(0, now - game.turnStartedAt) : 0),
      running: ticking && status?.kind === "playing" ? status.turn : null
    } : null
  };
}
