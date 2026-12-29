import { useTranslation } from "react-i18next";
import { Chess, type ChessMove, type ChessState, type PlayerIndex } from "@isputnik/games-engine";
import { ChessBoard } from "./ChessBoard";
import { ChessPiece } from "./pieces";
import { formatClock, LOW_MS } from "./clockText";
import type { ChessClock } from "./useChessGame";

// The table both chess pages put on the game stage: the board between the
// two players — the one at the bottom is the side the board faces. Each
// player's strip lights while it is their move and shows what they have
// taken, with the material lead in pawns.
export function ChessTable({
  state,
  orientation,
  movable,
  onMove,
  names,
  hint,
  unmarked,
  clock,
  computer = null,
  thinking = false
}: {
  state: ChessState;
  orientation: PlayerIndex;
  movable: PlayerIndex | null;
  onMove: (move: ChessMove) => void;
  names: [string, string];
  hint?: { from: string; to?: string } | null;
  unmarked?: number;
  /** Each side's time, in a game played on the clock. */
  clock?: ChessClock | null;
  /** The computer's seat: its pieces slide to where they go, so its answer is seen. */
  computer?: PlayerIndex | null;
  /** The computer is choosing its move. */
  thinking?: boolean;
}) {
  const { taken, points } = Chess.material(state);
  const turn = state.status.kind === "playing" ? state.status.turn : null;
  const strip = (seat: PlayerIndex) => (
    <PlayerStrip
      seat={seat}
      name={names[seat]}
      taken={taken[seat]}
      lead={points[seat] - points[seat === 0 ? 1 : 0]}
      active={turn === seat}
      thinking={thinking && computer === seat}
      time={clock ? clock.left[seat] : null}
      running={clock?.running === seat}
    />
  );
  return (
    <div className="chess-main">
      {strip(orientation === 0 ? 1 : 0)}
      <div className="chess-board-wrap">
        <ChessBoard state={state} orientation={orientation} movable={movable} onMove={onMove} hint={hint} unmarked={unmarked} slides={computer} />
      </div>
      {strip(orientation)}
    </div>
  );
}

const ORDER = "qrbnp";

function PlayerStrip({ seat, name, taken, lead, active, thinking, time, running }: {
  seat: PlayerIndex; name: string; taken: string; lead: number; active: boolean; thinking: boolean; time: number | null; running: boolean;
}) {
  const { t } = useTranslation();
  // What White took are Black's pieces, drawn black; and the other way round.
  const pieces = taken.split("").sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return (
    <div className={`chess-player is-${seat === 0 ? "white" : "black"}${active ? " is-active" : ""}`}>
      <span className="chess-player-pip" aria-hidden="true" />
      <div className="chess-player-info">
        <span className="chess-player-name" title={name}>
          {name}
          {/* The status line says it in words. */}
          {thinking && <span className="chess-thinking" aria-hidden="true"><i /><i /><i /></span>}
        </span>
        {(pieces.length > 0 || lead > 0) && (
          <span className="chess-player-material">
            <span className="chess-taken" aria-label={t("chess.taken")}>
              {pieces.map((kind, i) => <ChessPiece key={i} letter={seat === 0 ? kind : kind.toUpperCase()} />)}
            </span>
            {lead > 0 && <span className="chess-lead">+{lead}</span>}
          </span>
        )}
      </div>
      {time !== null && (
        <span
          className={`chess-clock${running ? " is-running" : ""}${time < LOW_MS ? " is-low" : ""}${time <= 0 ? " is-out" : ""}`}
          role="timer"
          aria-label={t("chess.clock.aria", { player: name, time: formatClock(time) })}
        >
          {formatClock(time)}
        </span>
      )}
    </div>
  );
}
