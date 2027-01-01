import type { TFunction } from "i18next";
import { Chess } from "@isputnik/games-engine";
import type { ChessSetup } from "./storage";

/** The ten numbered levels, as the options of a Choice. */
export function numberedLevelOptions(): { value: number; label: string }[] {
  return Chess.NUMBERED_LEVELS.map((_, index) => ({ value: index + 1, label: String(index + 1) }));
}

/** The computer's name in a finished game, with the level it played at. */
export function computerAt(strength: number, t: TFunction): string {
  const number = Chess.numberOfStrength(strength);
  return number === null ? t("history.computerStrength", { strength }) : t("history.computerLevel", { level: number });
}

/** What the computer plays at, in a few words: "level 5", "strength 47", "adaptive". */
export function strengthText(setup: Pick<ChessSetup, "levelMode" | "strength">, t: TFunction): string {
  if (setup.levelMode === "adaptive") return t("chess.strength.shortAdaptive");
  const number = setup.levelMode === "level" ? Chess.numberOfStrength(setup.strength) : null;
  return number === null ? t("chess.strength.shortCustom", { strength: setup.strength }) : t("chess.strength.shortLevel", { level: number });
}
