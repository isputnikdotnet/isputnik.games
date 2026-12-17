// The 2D view's model (docs/football-plan.md › The 2D view): a replay of the
// match log, never a second simulation. Each log step becomes one keyframe or
// two — where the ball is, who has it, who is named — and the view eases
// between keyframes. Everything here is a pure function of the log, so the
// same match always looks the same.
import { Football } from "@isputnik/games-engine";

const { ACTION, SHOT, FORMATION_SLOTS } = Football;

/** A point on the pitch: x 0 left goal line … 1 right, y 0 top touchline … 1 bottom. */
export interface Point {
  x: number;
  y: number;
}

export interface Keyframe {
  /** Replay time, in match seconds run end to end across the periods. */
  t: number;
  /** The log step this keyframe belongs to. */
  step: number;
  ball: Point;
  /** How high the ball travels on its way here, 0 along the ground … 1 a long ball. */
  lift: number;
  /** The side on the ball. */
  side: 0 | 1;
  /** Whether the home side attacks to the right at this point. */
  homeRight: boolean;
  /** The player on the ball and the opponent contesting it, drawn by it. */
  actor: number;
  opponent: number;
  /** Teams in their own halves: a kick-off. */
  kickoff: boolean;
  /** Who is on the pitch, per side, by formation slot (0 empty). */
  slots: [number[], number[]];
}

export interface Replay {
  frames: Keyframe[];
  /** Shirt numbers: the starting eleven 1–11 in slot order, then 12 upwards as they came on. */
  numbers: Record<number, number>;
  formations: [Football.Formation, Football.Formation];
}

interface SideInput {
  tactics: { formation: Football.Formation };
  slots: number[];
}

/** The position each player usually plays, to put a returning player back in the right empty slot. */
type PositionOf = (id: number) => string | undefined;

const UNIT: Record<string, string> = { GK: "GK", CB: "D", FB: "D", DM: "M", CM: "M", WM: "M", AM: "M", W: "A", ST: "A" };

/** A stable number in [0, 1) from a step index and a salt, so jitter never changes between viewings. */
function hash(step: number, salt: number): number {
  let h = (step * 374761393 + salt * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const toPitch = (right: boolean, x: number, y: number): Point => (right ? { x, y } : { x: 1 - x, y: 1 - y });

/** Where in a zone and lane a step's ball ends, nudged by its movement hint. */
function cell(step: number, right: boolean, zone: number, lane: number, hint: Football.Hint): Point {
  let x = (zone + 0.5) / 5 + (hash(step, 6) - 0.5) * 0.1;
  let y = (lane + 0.5) / 3 + (hash(step, 7) - 0.5) * 0.12;
  if (hint === 1) x += 0.06;
  else if (hint === 2) x -= 0.06;
  else if (hint === 3) y += lane === 0 ? -0.1 : lane === 2 ? 0.1 : hash(step, 8) < 0.5 ? -0.12 : 0.12;
  else if (hint === 4) y += (0.5 - y) * 0.4;
  return toPitch(right, clamp(x, 0.03, 0.97), clamp(y, 0.04, 0.96));
}

/** The line-ups at kick-off, read back from the final ones through the log's changes. */
export function startingSlots(log: Football.Step[], sides: SideInput[], positionOf: PositionOf): [number[], number[]] {
  const slots = sides.map((side) => [...side.slots]) as [number[], number[]];
  const putBack = (side: 0 | 1, id: number) => {
    if (slots[side].includes(id)) return;
    const formation = FORMATION_SLOTS[sides[side].tactics.formation];
    const position = positionOf(id);
    let best = -1;
    let bestScore = Infinity;
    slots[side].forEach((filled, index) => {
      if (filled) return;
      const slot = formation[index];
      const score = slot.position === position ? 0 : UNIT[slot.position] === UNIT[position ?? ""] ? 1 : 2;
      if (score < bestScore) {
        best = index;
        bestScore = score;
      }
    });
    if (best >= 0) slots[side][best] = id;
  };
  for (let i = log.length - 1; i >= 0; i--) {
    const [, side, , , action, player, other, outcome] = log[i];
    const s = side as 0 | 1;
    if (action === ACTION.sub) {
      const at = slots[s].indexOf(other);
      if (at >= 0) slots[s][at] = player;
      else putBack(s, player);
    } else if ((action === ACTION.card && outcome === 2) || action === ACTION.injury) putBack(s, player);
  }
  return slots;
}

/** Builds the keyframes of a whole log. */
export function buildReplay(log: Football.Step[], sides: SideInput[], positionOf: PositionOf, numberOf?: (id: number) => number | null | undefined): Replay {
  const start = startingSlots(log, sides, positionOf);
  const numbers: Record<number, number> = {};
  const next = [12, 12];
  // A player's own shirt (an imported roster) where his side has no one else
  // wearing it; otherwise the starters 1–11 in slot order, then 12 upwards.
  const worn: [Set<number>, Set<number>] = [new Set(), new Set()];
  const own = (side: number, id: number) => {
    const shirt = numberOf?.(id);
    if (!shirt || worn[side].has(shirt)) return null;
    worn[side].add(shirt);
    return shirt;
  };
  const free = (side: number) => {
    while (worn[side].has(next[side])) next[side]++;
    worn[side].add(next[side]);
    return next[side]++;
  };
  start.forEach((slots, side) => slots.forEach((id) => { if (id) { const shirt = own(side, id); if (shirt) numbers[id] = shirt; } }));
  start.forEach((slots, side) => slots.forEach((id, index) => {
    if (!id || id in numbers) return;
    if (!worn[side].has(index + 1)) {
      worn[side].add(index + 1);
      numbers[id] = index + 1;
    } else numbers[id] = free(side);
  }));
  const current: [number[], number[]] = [[...start[0]], [...start[1]]];
  const frames: Keyframe[] = [];
  let period = 1;
  let base = 0;
  let last = 0;
  let ball: Point = { x: 0.5, y: 0.5 };
  let holder: 0 | 1 = 0;

  // Side frame (from that side's own goal, its left hand at y 0) to the pitch, and back.
  const homeRight = () => period % 2 === 1;
  const rightFor = (side: 0 | 1, shootout: boolean) => shootout || (side === 0) === homeRight();

  const push = (frame: Omit<Keyframe, "slots" | "homeRight" | "kickoff"> & { kickoff?: boolean }) => {
    frames.push({ kickoff: false, ...frame, homeRight: homeRight(), slots: [current[0], current[1]] });
  };

  for (let i = 0; i < log.length; i++) {
    const [second, sideRaw, zone, lane, action, player, other, outcome, hint, xg100] = log[i];
    const side = sideRaw as 0 | 1;
    const shootout = action === ACTION.shot && xg100 < 0;
    // Each period starts where the last one ended, so stoppage time never runs backwards.
    if (action === ACTION.period) {
      period = outcome;
      base = last;
    }
    let t = shootout ? last + 20 : Math.max(last, base + second);
    const right = rightFor(side, shootout);

    if (action === ACTION.period || action === ACTION.kickoff) {
      ball = { x: 0.5, y: 0.5 };
      holder = side;
      push({ t, step: i, ball, lift: 0, side, actor: 0, opponent: 0, kickoff: true });
    } else if (action === ACTION.sub) {
      current[side] = current[side].map((id) => (id === player ? other : id));
      if (!(other in numbers)) numbers[other] = own(side, other) ?? free(side);
      push({ t, step: i, ball, lift: 0, side: holder, actor: 0, opponent: 0 });
    } else if ((action === ACTION.card && outcome === 2) || action === ACTION.injury) {
      // Sent off, or carried off with no change left: the slot empties (a
      // change that follows fills it again).
      const after = log[i + 1];
      const replaced = after && after[4] === ACTION.sub && after[5] === player;
      if (!replaced) current[side] = current[side].map((id) => (id === player ? 0 : id));
      push({ t, step: i, ball, lift: 0, side: holder, actor: 0, opponent: 0 });
    } else if (action === ACTION.card || action === ACTION.foul) {
      push({ t, step: i, ball, lift: 0, side: holder, actor: action === ACTION.foul ? player : 0, opponent: action === ACTION.foul ? other : 0 });
    } else if (action === ACTION.shot) {
      const penalty = xg100 === 76 || shootout;
      if (penalty) {
        // To the spot first.
        ball = toPitch(right, 1 - 11 / 105, 0.5);
        push({ t: Math.max(last, t - 4), step: i, ball, lift: 0, side, actor: player, opponent: 0 });
      }
      const y = 0.5 + (hash(i, 1) - 0.5) * 0.08;
      const end =
        outcome === SHOT.goal ? { x: 1.012, y } :
        outcome === SHOT.saved ? { x: 0.985, y: 0.5 + (hash(i, 2) - 0.5) * 0.06 } :
        outcome === SHOT.blocked ? { x: clamp((right ? ball.x : 1 - ball.x) + 0.035, 0, 0.95), y: right ? ball.y : 1 - ball.y } :
        { x: 1.02, y: 0.5 + (hash(i, 3) < 0.5 ? -1 : 1) * (0.07 + hash(i, 4) * 0.12) };
      ball = toPitch(right, end.x, end.y);
      holder = side;
      push({ t: Math.max(t, last + 1), step: i, ball, lift: outcome === SHOT.off ? 0.6 : 0.25, side, actor: penalty ? 0 : player, opponent: outcome === SHOT.saved ? other : 0 });
      t = Math.max(t, last + 1);
    } else if (action === ACTION.setPiece) {
      if (outcome === 2) {
        const top = lane === 0 || (lane === 1 && hash(i, 5) < 0.5);
        ball = toPitch(right, 0.995, top ? 0.008 : 0.992);
      } else {
        ball = cell(i, right, zone, lane, 0);
      }
      holder = side;
      push({ t, step: i, ball, lift: 0, side, actor: player, opponent: 0 });
    } else {
      // A pass, carry, long ball or cross: the ball ends where the step ended.
      const won = outcome === 1;
      ball = cell(i, right, zone, lane, hint as Football.Hint);
      holder = won ? side : side === 0 ? 1 : 0;
      const lift = action === ACTION.long ? 1 : action === ACTION.cross ? 0.8 : 0;
      push({ t, step: i, ball, lift, side: holder, actor: won ? player : other, opponent: won ? other : player });
    }
    last = t;

  }
  return { frames, numbers, formations: [sides[0].tactics.formation, sides[1].tactics.formation] };
}

/** Where every player stands at a keyframe: the formation's shape, shifted
 *  toward the ball's side and zone, with the named players by the ball. */
export function shapeAt(replay: Replay, frame: Keyframe): Map<number, Point> {
  const out = new Map<number, Point>();
  for (const sideIndex of [0, 1] as const) {
    const right = (sideIndex === 0) === frame.homeRight;
    const formation = FORMATION_SLOTS[replay.formations[sideIndex]];
    // The ball in this side's frame.
    const bx = right ? frame.ball.x : 1 - frame.ball.x;
    const by = right ? frame.ball.y : 1 - frame.ball.y;
    const onBall = frame.side === sideIndex;
    frame.slots[sideIndex].forEach((id, index) => {
      if (!id) return;
      const slot = formation[index];
      let x: number;
      let y: number;
      if (index === 0) {
        x = 0.025 + (bx < 0.3 ? 0.015 : 0);
        y = 0.5 + (clamp(by, 0, 1) - 0.5) * 0.25;
      } else if (frame.kickoff) {
        x = Math.min(slot.depth * 0.55 + 0.05, onBall && slot.unit === "A" ? 0.49 : 0.46);
        y = slot.across;
      } else {
        const shift = (clamp(bx, 0, 1) - 0.5) * 0.5 + (onBall ? 0.07 : -0.07);
        x = clamp(slot.depth * 0.85 + 0.06 + shift, 0.06, 0.93);
        y = slot.across + (clamp(by, 0, 1) - slot.across) * 0.22;
      }
      out.set(id, right ? { x, y } : { x: 1 - x, y: 1 - y });
    });
  }
  // The players the step names, by the ball: the man on it just behind, his
  // opponent just goal-side.
  const ball = { x: clamp(frame.ball.x, 0.01, 0.99), y: clamp(frame.ball.y, 0.01, 0.99) };
  const forward = (frame.side === 0) === frame.homeRight ? 1 : -1;
  if (frame.actor && out.has(frame.actor)) out.set(frame.actor, { x: ball.x - forward * 0.012, y: ball.y + 0.012 });
  if (frame.opponent && out.has(frame.opponent)) out.set(frame.opponent, { x: ball.x + forward * 0.022, y: ball.y - 0.018 });
  return out;
}

/** The keyframe at or before a time (binary search). */
export function frameAt(frames: Keyframe[], t: number): number {
  let lo = 0;
  let hi = frames.length - 1;
  if (hi < 0 || t < frames[0].t) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The first keyframe of a log step, for starting the replay there. */
export function frameOfStep(frames: Keyframe[], step: number): number {
  const index = frames.findIndex((frame) => frame.step >= step);
  return index < 0 ? frames.length - 1 : index;
}
