import { Calculator, Disc3, Plane, Trophy, ChessKnight, CircleDot, Orbit, RectangleVertical, Satellite, Ship, type LucideIcon } from "lucide-react";
import { ARCADE_GAMES, GAMES, SOLO_GAMES } from "@isputnik/games-engine";
import { loadDotsGame } from "./dots/storage";
import { loadStarBattleGame } from "./starbattle/storage";
import { loadChessGame } from "./chess/storage";
import { loadDominoesGame } from "./dominoes/storage";

import { loadCheckersGame } from "./checkers/storage";
import { crossmathInProgress } from "./crossmath/storage";

// What the lobby and the invite dialog show for each game in the engine's
// registries: an icon and the keys of its name and summary, the ways it can be
// played, and whether a local game of it is in progress on this device. A game
// without an entry here is not offered, whatever the engine knows.
export type GameNameKey = "games.crossmath.name" | "games.checkers.name" | "games.dots.name" | "games.starbattle.name" | "games.chess.name" | "games.dominoes.name" | "games.sputnik.name" | "games.torpedo.name" | "games.football.name" | "games.aviation.name";
export type GameSummaryKey = "games.crossmath.summary" | "games.checkers.summary" | "games.dots.summary" | "games.starbattle.summary" | "games.chess.summary" | "games.dominoes.summary" | "games.sputnik.summary" | "games.torpedo.summary" | "games.football.summary" | "games.aviation.summary";

/** Against the computer, two people at one screen, two people online, an
 *  arcade game (one person against the clock) or a puzzle (one person, no clock). */
export type GameMode = "computer" | "local" | "online" | "arcade" | "puzzle" | "career";

/** The lobby's games in order: the two-player ones, the arcade, then the puzzles. */
export const LOBBY_GAME_IDS: readonly string[] = [...[...GAMES, ...ARCADE_GAMES, ...SOLO_GAMES].map((game) => game.id), "football", "aviation"];

export interface CatalogEntry {
  icon: LucideIcon;
  name: GameNameKey;
  summary: GameSummaryKey;
  modes: GameMode[];
  /** The lobby calls the game new until this day (YYYY-MM-DD). */
  newUntil?: string;
  inProgress: () => boolean;
}

export const CATALOG: Record<string, CatalogEntry> = {
  checkers: { icon: Disc3, name: "games.checkers.name", summary: "games.checkers.summary", modes: ["computer", "local", "online"], newUntil: "2026-11-29", inProgress: () => loadCheckersGame()?.state.status.kind === "playing" },
  dots: {
    icon: CircleDot,
    name: "games.dots.name",
    summary: "games.dots.summary",
    modes: ["computer", "local", "online"],
    inProgress: () => loadDotsGame()?.state.status.kind === "playing"
  },
  starbattle: {
    icon: Satellite,
    name: "games.starbattle.name",
    summary: "games.starbattle.summary",
    // Two fleets hidden on one screen would be no game: no hot seat.
    modes: ["computer", "online"],
    inProgress: () => loadStarBattleGame()?.state.status.kind === "playing"
  },
  chess: {
    icon: ChessKnight,
    name: "games.chess.name",
    summary: "games.chess.summary",
    modes: ["computer", "local", "online"],
    newUntil: "2026-11-23",
    inProgress: () => loadChessGame()?.state.status.kind === "playing"
  },
  dominoes: {
    icon: RectangleVertical,
    name: "games.dominoes.name",
    summary: "games.dominoes.summary",
    // Hands are hidden, so no hot seat.
    modes: ["computer", "online"],
    newUntil: "2026-11-24",
    inProgress: () => loadDominoesGame()?.state.status.kind === "playing"
  },
  sputnik: {
    icon: Orbit,
    name: "games.sputnik.name",
    summary: "games.sputnik.summary",
    modes: ["arcade"],
    newUntil: "2026-11-30",
    // A run is not kept between visits: the handheld starts afresh.
    inProgress: () => false
  },
  torpedo: {
    icon: Ship,
    name: "games.torpedo.name",
    summary: "games.torpedo.summary",
    modes: ["arcade"],
    newUntil: "2026-12-01",
    // Nor is a torpedo run: the periscope starts afresh.
    inProgress: () => false
  },
  crossmath: {
    icon: Calculator,
    name: "games.crossmath.name",
    summary: "games.crossmath.summary",
    modes: ["puzzle"],
    newUntil: "2026-12-15",
    inProgress: crossmathInProgress
  },
  // Football Dynasty: a career kept on the server (docs/football-plan.md), not
  // in the engine's registries, so its card is listed by id.
  football: {
    icon: Trophy,
    name: "games.football.name",
    summary: "games.football.summary",
    modes: ["career"],
    newUntil: "2027-02-01",
    inProgress: () => false
  },
  // Aviation Dynasty: an airline kept on the server (docs/aviation-plan.md).
  aviation: {
    icon: Plane,
    name: "games.aviation.name",
    summary: "games.aviation.summary",
    modes: ["career"],
    newUntil: "2027-03-01",
    inProgress: () => false
  }
};

export function isNew(entry: CatalogEntry, today = new Date()): boolean {
  return entry.newUntil !== undefined && today.toISOString().slice(0, 10) < entry.newUntil;
}
