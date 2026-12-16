import { useGameRecord } from "../../shared/useGameRecord";
import { finishOf, type LoadedChessGame } from "./storage";

// A chess game on this device, kept for review when it ends (useGameRecord).
// Answers the record's id once the server has it, for the Review button.
export function useChessRecord(game: LoadedChessGame | null): string | null {
  const finished = game?.state.status.kind === "finished";
  const finish = finished ? finishOf(game!.state) : null;
  return useGameRecord(finished ? {
    game: "chess",
    key: game!.key,
    mode: game!.setup.mode,
    ...(game!.setup.mode === "computer" ? { level: game!.setup.level, seat: game!.setup.computerPlays === 0 ? 1 : 0 } : {}),
    moves: game!.state.moves,
    ...(finish ? { finish } : {})
  } : null);
}
