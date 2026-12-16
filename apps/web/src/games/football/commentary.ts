// The match log (match.ts Step tuples) read as the moments worth a line:
// goals, chances, saves, cards, changes, injuries and the whistles. The
// minute follows the period markers, since the clock starts again each half.
import { Football } from "@isputnik/games-engine";

export type MomentKind =
  | "kickoff" | "halftime" | "secondHalf" | "extraTime" | "extraSecond" | "fulltime"
  | "goal" | "penaltyGoal" | "saved" | "blocked" | "off" | "bigChance"
  | "yellow" | "red" | "sub" | "injury" | "corner" | "penaltyMissed" | "shootoutScored" | "shootoutMissed";

export interface Moment {
  minute: number;
  /** The log step it comes from (the log's length for the final whistle). */
  index: number;
  side: 0 | 1;
  kind: MomentKind;
  player: number;
  other: number;
  /** Chance quality, 0–1, for shots. */
  xg: number;
  /** The score after this moment. */
  score: [number, number];
}

const OFFSET = [0, 0, 45, 90, 105];

/** The minute on the clock for a second of a period, stoppage time capped. */
function minuteOf(period: number, second: number): number {
  return Math.min(OFFSET[period] + Math.floor(second / 60) + 1, period <= 2 ? OFFSET[period] + 45 + 9 : OFFSET[period] + 15 + 5);
}

/** The minute on the clock at every step of a log. */
export function stepMinutes(log: Football.Step[]): number[] {
  let period = 1;
  return log.map(([second, , , , action, , , outcome]) => {
    if (action === ACTION.period) {
      period = outcome;
      return OFFSET[outcome] ?? 0;
    }
    return minuteOf(period, second);
  });
}
const { ACTION, SHOT } = Football;

export function moments(log: Football.Step[], finished: boolean): Moment[] {
  const out: Moment[] = [];
  const score: [number, number] = [0, 0];
  let period = 1;
  let lastMinute = 0;
  log.forEach((step, index) => {
    const [second, side, , , action, player, other, outcome, , xg100] = step;
    const s = side as 0 | 1;
    if (action === ACTION.period) {
      period = outcome;
      const kind: MomentKind = outcome === 1 ? "kickoff" : outcome === 2 ? "secondHalf" : outcome === 3 ? "extraTime" : "extraSecond";
      if (outcome === 2) out.push({ minute: 45, index, side: s, kind: "halftime", player: 0, other: 0, xg: 0, score: [...score] });
      out.push({ minute: OFFSET[outcome] ?? 0, index, side: s, kind, player: 0, other: 0, xg: 0, score: [...score] });
      return;
    }
    const minute = minuteOf(period, second);
    lastMinute = Math.max(lastMinute, minute);
    const at = (kind: MomentKind, extra: Partial<Moment> = {}) => out.push({ minute, index, side: s, kind, player, other, xg: xg100 / 100, score: [...score], ...extra });
    if (action === ACTION.shot) {
      if (xg100 < 0) {
        // A kick in a shoot-out: not part of the score.
        at(outcome === SHOT.goal ? "shootoutScored" : "shootoutMissed");
        return;
      }
      if (outcome === SHOT.goal) {
        score[s]++;
        at(xg100 === 76 ? "penaltyGoal" : "goal", { score: [...score] });
      } else if (xg100 === 76) at("penaltyMissed");
      else if (outcome === SHOT.saved) at("saved");
      else if (xg100 >= 25) at("bigChance");
      else if (outcome === SHOT.blocked && xg100 >= 10) at("blocked");
      else if (xg100 >= 12) at("off");
    } else if (action === ACTION.card) at(outcome === 2 ? "red" : "yellow");
    else if (action === ACTION.sub) at("sub");
    else if (action === ACTION.injury) at("injury");
    else if (action === ACTION.setPiece && outcome === 2) at("corner");
  });
  if (finished) out.push({ minute: Math.max(lastMinute, 90), index: log.length, side: 0, kind: "fulltime", player: 0, other: 0, xg: 0, score: [...score] });
  return out;
}

/** The moments a reader of the commentary wants by default; corners and
 *  half-chances only when asked for everything. */
export const KEY_MOMENTS: ReadonlySet<MomentKind> = new Set<MomentKind>([
  "kickoff", "halftime", "secondHalf", "extraTime", "extraSecond", "fulltime", "goal", "penaltyGoal", "saved", "bigChance",
  "yellow", "red", "sub", "injury", "penaltyMissed", "shootoutScored", "shootoutMissed"
]);
