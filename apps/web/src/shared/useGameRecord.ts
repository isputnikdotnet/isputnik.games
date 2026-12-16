import { useEffect, useState } from "react";
import type { GameStatus, PlayerIndex } from "@isputnik/games-engine";
import { saveGameRecord, type RecordInput } from "../api";

/** Games sent in this page's life, by game and key, with the id the server gave each. */
const sent = new Map<string, string | null>();

// When a board game on this device ends, its moves go to the server to be kept
// for Game history, against the computer or two at one screen; `input` is
// null until then. Like a computer result, one that fails to send goes again
// the next time the finished game is opened. Answers the record's id once the
// server has it; null until then.
export function useGameRecord(input: RecordInput | null): string | null {
  const name = input ? `${input.game}:${input.key}` : null;
  const [id, setId] = useState<string | null>(name ? sent.get(name) ?? null : null);

  useEffect(() => {
    if (!input || !name) return;
    if (sent.has(name)) {
      setId(sent.get(name) ?? null);
      return;
    }
    sent.set(name, null);
    saveGameRecord(input).then((saved) => {
      sent.set(name, saved.id);
      setId(saved.id);
    }, () => sent.delete(name));
    // The key names the ending: nothing else about it changes once it is over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return name ? id : null;
}

/** How a game the rules did not end was ended, for the server to end it the
 *  same way: a draw agreed or a resignation (the loser resigned). */
export function endingOf(status: GameStatus): RecordInput["finish"] {
  if (status.kind !== "finished" || (status.reason !== "agreed" && status.reason !== "resigned")) return undefined;
  return {
    reason: status.reason,
    ...(status.reason === "resigned" && status.winner !== null ? { resigning: (status.winner === 0 ? 1 : 0) as PlayerIndex } : {})
  };
}
