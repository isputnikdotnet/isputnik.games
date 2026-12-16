// The match engine (docs/football-plan.md › Match engine). A match is a chain
// of possessions across five zones and three lanes. Each step, the side on the
// ball picks an action by its tactics and where the ball is; the players
// involved contest it, attributes against attributes plus a seeded draw; the
// ball advances, moves across, is lost, or there is a foul, a shot or a goal.
//
// A match runs in segments — the first half, the second half and, in a
// knockout tie, extra time — each from a plain-JSON state, so a manager can
// change tactics and make substitutions at half-time without the half already
// played being redone. The log is the one record of what happened: the score,
// the statistics and the ratings are read from it, and so will the 2D view.
import { FORMATION_SLOTS, positionRating, type Lane, type Unit } from "./ratings.js";
import { Rng } from "./rng.js";
import type { Attributes, Card, Formation, Goal, MatchSummary, Player, Tactics, TeamStats } from "./types.js";

/** Which side: 0 home, 1 away. */
export type SideIndex = 0 | 1;

export const ACTION = { pass: 0, carry: 1, long: 2, cross: 3, shot: 4, foul: 5, card: 6, sub: 7, injury: 8, kickoff: 9, period: 10, setPiece: 11 } as const;
export type ActionKind = (typeof ACTION)[keyof typeof ACTION];

/** Shot outcomes; other actions are 0 lost, 1 won. */
export const SHOT = { off: 0, blocked: 1, saved: 2, goal: 3 } as const;

/** Which way the ball went, for drawing it: 0 stayed, 1 forward, 2 back, 3 wide, 4 inside. */
export type Hint = 0 | 1 | 2 | 3 | 4;

/**
 * One step of the log:
 * [second, side, zone (0 own box … 4 opponent's box, from that side), lane,
 *  action, player, opponent (0 none), outcome, hint, xg ×100 (shots only)]
 * A card's outcome is 1 for yellow, 2 for red; a substitution's opponent is
 * the player coming on; a period marker's outcome is the period that starts.
 */
export type Step = [number, SideIndex, number, Lane, ActionKind, number, number, number, Hint, number];

export interface MatchSide {
  club: number;
  tactics: Tactics;
  /** Player ids in the formation's slot order. */
  eleven: number[];
  bench: number[];
  /** The manager's tactical skill, 1–20. */
  tactical: number;
}

export interface MatchInput {
  seed: number;
  home: MatchSide;
  away: MatchSide;
  /** Every player named on either side. */
  players: Record<number, Player>;
  /** A knockout tie that must have a winner today (a playoff final, or a
   *  second leg). For a second leg, the first leg's score from this match's
   *  home side's point of view. */
  knockout?: { firstLeg?: [number, number] };
  /** No home advantage (a final at a neutral ground). */
  neutral?: boolean;
}

interface SideState {
  club: number;
  tactics: Tactics;
  tactical: number;
  /** Player id per formation slot; 0 when the slot is empty (sent off, or injured with no sub left). */
  slots: number[];
  bench: number[];
  subsLeft: number;
  /** Player id → energy, 0–100. */
  energy: Record<number, number>;
  /** Player ids booked once. */
  booked: number[];
  /** Everyone who took part, for ratings and appearances. */
  played: number[];
}

export type MatchPhase = "first" | "halftime" | "second" | "fulltime-et" | "extra" | "penalties" | "finished";

export interface MatchState {
  rng: number;
  /** Seconds since kick-off of the period in play. */
  clock: number;
  /** Where the period in play ends, stoppage time included: drawn when it
   *  starts, so a period played in pieces ends where one straight run would. */
  end?: number;
  /** 1 first half, 2 second, 3 and 4 extra time. */
  period: number;
  phase: MatchPhase;
  neutral: boolean;
  knockout: { firstLeg?: [number, number] } | null;
  sides: [SideState, SideState];
  score: [number, number];
  /** Who has the ball, where. */
  ball: { side: SideIndex; zone: number; lane: Lane; break?: boolean };
  /** Who kicked off the first half. */
  kickedOff: SideIndex;
  log: Step[];
  /** Rating points ×100 per player, from 0; added to 6.0. */
  rating: Record<number, number>;
  possessionTime: [number, number];
  shootout: [number, number] | null;
}

/** What a manager may change at half-time. */
export interface HalfTimeChanges {
  tactics?: Partial<Omit<Tactics, "formation">>;
  /** [off, on] pairs; up to the substitutions left. */
  subs?: [number, number][];
}

const HALF = 45 * 60;
const EXTRA_HALF = 15 * 60;
const MAX_SUBS = 5;

// Tuning. These are the knobs the calibration test holds to real football.
const K = {
  skill: 0.1,
  numbers: 0.18,
  home: 0.09,
  base: {
    pass: [2.3, 2.0, 1.4, 0.5, 0.1],
    carry: [1.3, 1.2, 0.7, 0.2, -0.1],
    long: [0.15, 0.05, -0.3, -0.6, -0.8],
    cross: [0, 0, 0, -0.1, 0.0]
  },
  foulPerContest: 0.09,
  yellowPerFoul: 0.17,
  redPerFoul: 0.002,
  penaltyPerFoulInBox: 0.33,
  injuryPerContest: 0.00045,
  stepSeconds: 8.5,
  xg: {
    box: [0.075, 0.16, 0.075],
    edge: 0.032,
    header: 0.085,
    longRange: 0.02,
    penalty: 0.76,
    freeKick: 0.055,
    corner: 0.03
  },
  goalVsKeeper: 0.045,
  onTarget: 0.42,
  blocked: 0.22
};

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

function sideState(side: MatchSide, players: Record<number, Player>): SideState {
  const energy: Record<number, number> = {};
  for (const id of [...side.eleven, ...side.bench]) energy[id] = players[id]?.fitness ?? 100;
  return {
    club: side.club,
    tactics: { ...side.tactics },
    tactical: side.tactical,
    slots: [...side.eleven],
    bench: [...side.bench],
    subsLeft: MAX_SUBS,
    energy,
    booked: [],
    played: side.eleven.filter((id) => id)
  };
}

export function startMatch(input: MatchInput): MatchState {
  const rng = new Rng(input.seed);
  const kickedOff: SideIndex = rng.chance(0.5) ? 0 : 1;
  const state: MatchState = {
    rng: rng.state,
    clock: 0,
    period: 1,
    phase: "first",
    neutral: !!input.neutral,
    knockout: input.knockout ?? null,
    sides: [sideState(input.home, input.players), sideState(input.away, input.players)],
    score: [0, 0],
    ball: { side: kickedOff, zone: 2, lane: 1 },
    kickedOff,
    log: [],
    rating: {},
    possessionTime: [0, 0],
    shootout: null
  };
  for (const side of state.sides) for (const id of side.played) state.rating[id] = 0;
  state.log.push([0, kickedOff, 2, 1, ACTION.period, 0, 0, 1, 0, 0]);
  return state;
}

/** The engine's view of one match: the state plus the players it reads. */
class Engine {
  rng: Rng;
  constructor(public state: MatchState, public players: Record<number, Player>) {
    this.rng = new Rng(state.rng);
  }

  save() {
    this.state.rng = this.rng.state;
  }

  formation(side: SideIndex): Formation {
    return this.state.sides[side].tactics.formation;
  }

  /** An attribute adjusted for how tired the player is (physical ones feel
   *  it most), and a little for his mood: ±3% from a content 50. */
  attr(id: number, key: keyof Attributes, side: SideIndex): number {
    const player = this.players[id];
    const energy = this.state.sides[side].energy[id] ?? 100;
    const tiredness = key === "pace" || key === "stamina" || key === "strength" ? 0.3 : 0.12;
    const mood = 1 + ((player.morale ?? 50) - 50) * 0.0006;
    return player.attrs[key] * (1 - tiredness * (1 - energy / 100)) * mood;
  }

  /** The players on the pitch in a unit and lane (falling back to the unit, then anyone). */
  pickPlayer(side: SideIndex, units: Unit[], lane: Lane | null): number {
    const slots = FORMATION_SLOTS[this.formation(side)];
    const ids = this.state.sides[side].slots;
    const candidates: number[] = [];
    const weights: number[] = [];
    for (let i = 0; i < slots.length; i++) {
      const id = ids[i];
      if (!id || !units.includes(slots[i].unit)) continue;
      candidates.push(id);
      weights.push(lane === null || slots[i].lane === lane ? 3 : slots[i].lane === 1 || lane === 1 ? 1 : 0.3);
    }
    if (candidates.length) return candidates[this.rng.weighted(weights)];
    const anyone = ids.filter((id, i) => id && slots[i].unit !== "GK");
    return anyone.length ? this.rng.pick(anyone) : ids.find((id) => id) ?? 0;
  }

  unitCount(side: SideIndex, unit: Unit): number {
    const slots = FORMATION_SLOTS[this.formation(side)];
    const ids = this.state.sides[side].slots;
    let n = 0;
    for (let i = 0; i < slots.length; i++) if (ids[i] && slots[i].unit === unit) n++;
    return n;
  }

  onPitch(side: SideIndex): number {
    return this.state.sides[side].slots.filter((id) => id).length;
  }

  keeper(side: SideIndex): number {
    const ids = this.state.sides[side].slots;
    return ids[0] || ids.find((id) => id) || 0;
  }

  homeEdge(side: SideIndex): number {
    if (this.state.neutral) return 0;
    return side === 0 ? K.home : -K.home;
  }

  log(side: SideIndex, zone: number, lane: Lane, action: ActionKind, player: number, opponent: number, outcome: number, hint: Hint, xg = 0) {
    this.state.log.push([Math.round(this.state.clock), side, zone, lane, action, player, opponent, outcome, hint, Math.round(xg * 100)]);
  }

  rate(id: number, points: number) {
    if (!id) return;
    this.state.rating[id] = (this.state.rating[id] ?? 0) + points;
  }

  tick(seconds: number) {
    const s = this.state;
    s.clock += seconds;
    s.possessionTime[s.ball.side] += seconds;
    const minutes = seconds / 60;
    for (const sideIndex of [0, 1] as SideIndex[]) {
      const side = s.sides[sideIndex];
      const press = side.tactics.pressing;
      for (const id of side.slots) {
        if (!id) continue;
        const p = this.players[id];
        const drain = 0.2 + press * 0.06 + (p.attrs.workRate / 20) * 0.08 - (p.attrs.stamina / 20) * 0.1;
        side.energy[id] = Math.max(0, (side.energy[id] ?? 100) - drain * minutes);
      }
    }
  }

  /** Which units attack and defend at a zone (zone from the attacking side). */
  static attackUnits(zone: number): Unit[] {
    return zone <= 0 ? ["D", "GK"] : zone === 1 ? ["D", "M"] : zone === 2 ? ["M"] : zone === 3 ? ["M", "A"] : ["A", "M"];
  }
  static defendUnits(zone: number): Unit[] {
    return zone >= 4 ? ["D"] : zone === 3 ? ["D", "M"] : zone === 2 ? ["M"] : zone === 1 ? ["M", "A"] : ["A"];
  }

  chooseAction(side: SideIndex): "pass" | "carry" | "long" | "cross" | "shot" {
    const t = this.state.sides[side].tactics;
    const { zone, lane } = this.state.ball;
    // A side ahead sits deeper, a side behind pushes on, more so as time runs out.
    const lead = this.state.score[side] - this.state.score[1 - side];
    const late = this.state.period >= 2 ? 1 + this.state.clock / HALF : 0.6;
    const m = t.mentality - Math.max(-1.2, Math.min(1.2, lead * 0.65 * late));
    const wide = lane !== 1;
    const w = [
      [6, 1, 3.2, 0, 0],
      [6, 2, 2, 0, 0],
      [6, 2, 1.4, 0, 0.04],
      [4, 2, 0.4, wide ? 1.1 : 0.18, 0.22],
      [2, 1, 0, wide ? 0.85 : 0.12, 0.78]
    ][zone];
    const forward = 1 + 0.13 * m;
    const tempo = t.tempo - 1;
    const weights = [
      w[0] * (1 - 0.06 * m) * (1 - 0.15 * tempo) * (t.width === 0 && wide ? 0.9 : 1),
      w[1] * (1 + 0.1 * tempo),
      w[2] * forward * (1 + 0.35 * tempo),
      w[3] * forward * (1 + 0.25 * (t.width - 1)),
      w[4] * forward
    ];
    return (["pass", "carry", "long", "cross", "shot"] as const)[this.rng.weighted(weights)];
  }

  /** The chance an action comes off, before the draw. */
  contest(side: SideIndex, action: "pass" | "carry" | "long" | "cross", attacker: number, defender: number): number {
    const s = this.state;
    const other = (1 - side) as SideIndex;
    const { zone } = s.ball;
    const a = (k: keyof Attributes) => this.attr(attacker, k, side);
    const d = (k: keyof Attributes) => (defender ? this.attr(defender, k, other) : 4);
    const attack =
      action === "pass" ? a("passing") * 0.5 + a("vision") * 0.3 + a("composure") * 0.2
        : action === "carry" ? a("dribbling") * 0.5 + a("pace") * 0.3 + a("strength") * 0.2
          : action === "long" ? a("passing") * 0.6 + a("vision") * 0.4
            : a("crossing") * 0.8 + a("pace") * 0.2;
    const defend =
      action === "carry" ? d("tackling") * 0.4 + d("pace") * 0.35 + d("positioning") * 0.25
        : d("positioning") * 0.45 + d("tackling") * 0.35 + d("pace") * 0.2;
    const attackers = Engine.attackUnits(zone).reduce((n, unit) => n + this.unitCount(side, unit), 0);
    const defenders = Engine.defendUnits(zone).reduce((n, unit) => n + this.unitCount(other, unit), 0);
    const mine = s.sides[side].tactics;
    const theirs = s.sides[other].tactics;
    let x = K.base[action][zone] + K.skill * (attack - defend) + K.numbers * (attackers - defenders) * 0.5 + this.homeEdge(side);
    // Pressing wins the ball high up the pitch; a high line squeezes the
    // middle but leaves room behind for the long ball.
    if (zone <= 2) x -= 0.17 * (theirs.pressing - 1);
    if (action === "long" && zone >= 1) x += 0.28 * (theirs.line - 1);
    if (zone === 3 && action !== "long") x -= 0.1 * (theirs.line - 1);
    // Possession play keeps the ball; direct play gives more of it away,
    // but on the break it catches the other side out of shape.
    x -= 0.06 * (mine.tempo - 1);
    if (s.ball.break && action !== "pass") x += 0.22 * mine.tempo - 0.12 * (theirs.line === 0 ? 1 : 0);
    // Fewer players: every contest is harder.
    x += 0.22 * (this.onPitch(side) - this.onPitch(other));
    return sigmoid(x);
  }

  turnover(atZone: number, lane: Lane) {
    const s = this.state;
    // Won in open play: the first action after it is a break, before the other side is back in shape.
    s.ball = { side: (1 - s.ball.side) as SideIndex, zone: 4 - atZone, lane: (2 - lane) as Lane, break: true };
  }

  /** A foul by `defender` on `attacker`: a card perhaps, then a free kick or a penalty. */
  foul(side: SideIndex, attacker: number, defender: number): void {
    const s = this.state;
    const other = (1 - side) as SideIndex;
    const { zone, lane } = s.ball;
    this.log(other, 4 - zone, (2 - lane) as Lane, ACTION.foul, defender, attacker, 0, 0);
    this.rate(defender, -0.05);
    if (this.rng.chance(K.redPerFoul)) this.card(other, defender, true);
    else if (this.rng.chance((K.yellowPerFoul + (s.sides[other].tactics.pressing - 1) * 0.03) * (s.sides[other].booked.includes(defender) ? 0.25 : 1))) this.card(other, defender, false);
    this.tick(20);
    if (zone === 4 && this.rng.chance(K.penaltyPerFoulInBox)) {
      this.shoot(side, "penalty");
      return;
    }
    if (zone === 3 && this.rng.chance(0.2)) {
      this.shoot(side, "freeKick");
      return;
    }
    if (zone >= 3 && this.rng.chance(0.35)) {
      this.cross(side, true);
      return;
    }
    this.log(side, zone, lane, ACTION.setPiece, attacker, 0, 1, 0);
    delete s.ball.break;
  }

  card(side: SideIndex, id: number, straightRed: boolean): void {
    const st = this.state.sides[side];
    const second = !straightRed && st.booked.includes(id);
    if (!straightRed && !second) {
      st.booked.push(id);
      this.log(side, 0, 1, ACTION.card, id, 0, 1, 0);
      this.rate(id, -0.3);
      return;
    }
    this.log(side, 0, 1, ACTION.card, id, 0, 2, 0);
    this.rate(id, -1.5);
    const slot = st.slots.indexOf(id);
    if (slot >= 0) st.slots[slot] = 0;
    // A keeper sent off: the manager brings on the reserve keeper for an outfield player.
    if (slot === 0) this.replaceKeeper(side);
  }

  replaceKeeper(side: SideIndex) {
    const st = this.state.sides[side];
    const reserve = st.bench.find((id) => this.players[id]?.positions.GK);
    if (reserve && st.subsLeft > 0) {
      const outIndex = st.slots.findIndex((id, i) => i > 0 && id);
      if (outIndex > 0) {
        const off = st.slots[outIndex];
        st.slots[outIndex] = 0;
        this.substitute(side, off, reserve, 0);
        return;
      }
    }
    // Otherwise an outfield player goes in goal.
    const stand = st.slots.findIndex((id, i) => i > 0 && id);
    if (stand > 0) {
      st.slots[0] = st.slots[stand];
      st.slots[stand] = 0;
    }
  }

  substitute(side: SideIndex, off: number, on: number, slotOverride?: number): boolean {
    const st = this.state.sides[side];
    if (st.subsLeft <= 0 || !st.bench.includes(on)) return false;
    const slot = slotOverride ?? st.slots.indexOf(off);
    if (slot < 0) return false;
    st.slots[slot] = on;
    st.bench = st.bench.filter((id) => id !== on);
    st.subsLeft--;
    if (!st.played.includes(on)) st.played.push(on);
    this.state.rating[on] ??= 0;
    this.log(side, 0, 1, ACTION.sub, off, on, 1, 0);
    return true;
  }

  injure(side: SideIndex, id: number) {
    const st = this.state.sides[side];
    this.log(side, 0, 1, ACTION.injury, id, 0, 0, 0);
    st.energy[id] = 0;
    const slot = st.slots.indexOf(id);
    if (slot < 0) return;
    const position = FORMATION_SLOTS[st.tactics.formation][slot].position;
    const best = this.bestBench(side, position);
    if (!best || !this.substitute(side, id, best)) st.slots[slot] = 0;
  }

  bestBench(side: SideIndex, position: Parameters<typeof positionRating>[1]): number {
    const st = this.state.sides[side];
    let best = 0;
    let bestRating = -1;
    for (const id of st.bench) {
      const player = this.players[id];
      if (!player || (position !== "GK" && player.positions.GK)) continue;
      const rating = positionRating(player, position);
      if (rating > bestRating) {
        best = id;
        bestRating = rating;
      }
    }
    return best;
  }

  /** A shot, from open play or a set piece; updates the score and who has the ball. */
  shoot(side: SideIndex, kind: "open" | "header" | "longRange" | "penalty" | "freeKick" | "corner", shooterId?: number, assist?: number): void {
    const s = this.state;
    const other = (1 - side) as SideIndex;
    const { zone, lane } = s.ball;
    const shooter = shooterId ?? this.pickPlayer(side, kind === "penalty" || kind === "freeKick" ? ["A", "M"] : Engine.attackUnits(zone), kind === "open" ? lane : null);
    const keeper = this.keeper(other);
    const xg =
      kind === "penalty" ? K.xg.penalty
        : kind === "freeKick" ? K.xg.freeKick
          : kind === "header" ? K.xg.header
            : kind === "corner" ? K.xg.corner
              : kind === "longRange" || zone <= 2 ? K.xg.longRange
                : zone === 3 ? K.xg.edge
                  : K.xg.box[lane];
    const finishing = kind === "header"
      ? this.attr(shooter, "heading", side) * 0.7 + this.attr(shooter, "strength", side) * 0.3
      : this.attr(shooter, "shooting", side) * 0.65 + this.attr(shooter, "composure", side) * 0.35;
    const keeping = keeper ? this.attr(keeper, "goalkeeping", other) : 3;
    const scoreChance = Math.min(0.95, xg * Math.exp(K.goalVsKeeper * (finishing - keeping)));
    let outcome: number;
    if (this.rng.chance(scoreChance)) outcome = SHOT.goal;
    else if (kind !== "penalty" && this.rng.chance(K.blocked)) outcome = SHOT.blocked;
    else outcome = this.rng.chance(K.onTarget * (kind === "penalty" ? 2 : 1)) ? SHOT.saved : SHOT.off;
    this.log(side, kind === "penalty" ? 4 : zone, kind === "penalty" ? 1 : lane, ACTION.shot, shooter, keeper, outcome, 0, xg);
    this.rate(shooter, outcome === SHOT.goal ? 1.0 : outcome === SHOT.saved ? 0.1 : -0.05);
    this.tick(kind === "penalty" ? 60 : 10);
    if (outcome === SHOT.goal) {
      s.score[side]++;
      this.rate(assist ?? 0, 0.5);
      for (const id of s.sides[other].slots) this.rate(id, FORMATION_SLOTS[this.formation(other)][s.sides[other].slots.indexOf(id)]?.unit === "D" || id === keeper ? -0.25 : -0.05);
      for (const id of s.sides[side].slots) this.rate(id, 0.05);
      // The assist is in the log: the last successful pass or cross before the shot.
      this.tick(45);
      s.ball = { side: other, zone: 2, lane: 1 };
      this.log(other, 2, 1, ACTION.kickoff, 0, 0, 1, 0);
      return;
    }
    if (outcome === SHOT.saved) {
      this.rate(keeper, 0.2);
      if (this.rng.chance(0.3)) {
        this.corner(side);
        return;
      }
      s.ball = { side: other, zone: 0, lane: 1 };
      return;
    }
    if (outcome === SHOT.blocked && this.rng.chance(0.4)) {
      this.corner(side);
      return;
    }
    this.tick(12);
    s.ball = { side: other, zone: 1, lane: 1 };
  }

  corner(side: SideIndex) {
    const s = this.state;
    s.ball = { side, zone: 4, lane: this.rng.chance(0.5) ? 0 : 2 };
    this.tick(25);
    this.log(side, 4, s.ball.lane, ACTION.setPiece, 0, 0, 2, 0);
    this.cross(side, true);
  }

  /** A cross into the box: a header at goal, or cleared. */
  cross(side: SideIndex, setPiece: boolean): void {
    const s = this.state;
    const other = (1 - side) as SideIndex;
    const { lane } = s.ball;
    const crosser = setPiece ? this.pickPlayer(side, ["M", "A"], null) : this.pickPlayer(side, ["A", "M"], lane);
    const target = this.pickPlayer(side, ["A", "M"], 1);
    const marker = this.pickPlayer(other, ["D"], 1);
    const delivery = this.attr(crosser, "crossing", side);
    const aerial = this.attr(target, "heading", side) * 0.6 + this.attr(target, "strength", side) * 0.4;
    const defence = marker ? this.attr(marker, "heading", other) * 0.6 + this.attr(marker, "positioning", other) * 0.4 : 3;
    const win = sigmoid(-0.55 + K.skill * 0.6 * (delivery - 10) + K.skill * 0.8 * (aerial - defence) + this.homeEdge(side));
    this.log(side, 4, lane, ACTION.cross, crosser, marker, win > 0 && this.rng.chance(win) ? 1 : 0, 4);
    const won = s.log[s.log.length - 1][7] === 1;
    this.tick(4);
    if (won) {
      this.rate(crosser, 0.05);
      s.ball = { side, zone: 4, lane: 1 };
      this.shoot(side, setPiece ? "corner" : "header", target, crosser);
      return;
    }
    this.rate(marker, 0.05);
    if (!setPiece && this.rng.chance(0.3)) {
      this.corner(side);
      return;
    }
    this.turnover(4, lane);
  }

  /** One step of play. */
  step(): void {
    const s = this.state;
    const side = s.ball.side;
    const other = (1 - side) as SideIndex;
    const { zone, lane } = s.ball;
    const action = this.chooseAction(side);
    const tempo = s.sides[side].tactics.tempo - 1;
    this.tick(K.stepSeconds * (1 - 0.12 * tempo) * (0.6 + this.rng.next() * 0.8));

    if (action === "shot") {
      this.shoot(side, zone <= 3 ? "longRange" : "open", undefined, this.lastPasser(side));
      return;
    }
    if (action === "cross") {
      this.cross(side, false);
      return;
    }
    const attacker = this.pickPlayer(side, Engine.attackUnits(zone), lane);
    const defender = this.pickPlayer(other, Engine.defendUnits(zone), (2 - lane) as Lane);
    const attackerHurt = this.rng.chance(K.injuryPerContest);
    const defenderHurt = !attackerHurt && this.rng.chance(K.injuryPerContest);
    if (attackerHurt) this.injure(side, attacker);
    else if (defenderHurt) this.injure(other, defender);
    const p = this.contest(side, action, attacker, defender);
    const won = this.rng.chance(p);
    if (won && this.rng.chance(K.foulPerContest * (1 + 0.25 * (s.sides[other].tactics.pressing - 1)))) {
      this.foul(side, attacker, defender);
      return;
    }
    if (!won) {
      // Sometimes the ball just goes out of play, and the other side has it there.
      this.log(side, zone, lane, ACTION[action], attacker, defender, 0, 0);
      this.rate(attacker, -0.04);
      this.rate(defender, 0.06);
      this.turnover(zone, lane);
      if (this.rng.chance(0.25)) this.tick(12);
      return;
    }
    // Where the ball goes when the action comes off.
    let nextZone = zone;
    let nextLane = lane;
    let hint: Hint = 0;
    const width = s.sides[side].tactics.width;
    if (action === "long") {
      nextZone = Math.min(4, zone + 2);
      hint = 1;
    } else if (action === "carry" || this.rng.chance(0.52 + 0.05 * s.sides[side].tactics.mentality)) {
      nextZone = Math.min(4, zone + 1);
      hint = 1;
    }
    if (zone >= 3 && action === "pass" && this.rng.chance(0.15)) {
      nextZone = zone - 1;
      hint = 2;
    }
    if (this.rng.chance(0.3)) {
      const goWide = this.rng.chance(0.35 + 0.15 * width);
      const target: Lane = goWide ? (this.rng.chance(0.5) ? 0 : 2) : 1;
      if (target !== lane) {
        hint = hint || (target === 1 ? 4 : 3);
        nextLane = target;
      }
    }
    this.log(side, nextZone, nextLane, ACTION[action], attacker, defender, 1, hint);
    this.rate(attacker, 0.03);
    s.ball = { side, zone: nextZone, lane: nextLane };
  }

  /** The player who last passed or crossed successfully for this side in the
   *  current possession: the assist if a shot goes in. */
  lastPasser(side: SideIndex): number | undefined {
    const log = this.state.log;
    for (let i = log.length - 1; i >= 0 && i > log.length - 8; i--) {
      const step = log[i];
      if (step[1] !== side) return undefined;
      if ((step[4] === ACTION.pass || step[4] === ACTION.long) && step[7] === 1) return step[5];
    }
    return undefined;
  }

  /** The manager's in-play substitutions: from the hour, one about every
   *  eight minutes, the most tired player first (a booked defender counts as
   *  tireder), while the bench has someone near as good. */
  autoSubs(side: SideIndex) {
    const s = this.state;
    const st = s.sides[side];
    if (st.subsLeft <= 1 || s.period < 2) return;
    const minute = s.clock / 60 + (s.period === 2 ? 45 : 90);
    const made = MAX_SUBS - st.subsLeft;
    // A side that lost a player to injury has made that change already.
    const due = minute < 58 ? 0 : Math.min(4, 1 + Math.floor((minute - 58) / 8));
    if (made >= due) return;
    const slots = FORMATION_SLOTS[st.tactics.formation];
    let worst = -1;
    let worstEnergy = Infinity;
    for (let i = 1; i < st.slots.length; i++) {
      const id = st.slots[i];
      if (!id) continue;
      const energy = st.energy[id] - (st.booked.includes(id) && slots[i].unit === "D" ? 12 : 0);
      if (energy < worstEnergy) {
        worst = i;
        worstEnergy = energy;
      }
    }
    if (worst < 0) return;
    const off = st.slots[worst];
    const on = this.bestBench(side, slots[worst].position);
    if (!on) return;
    const gap = positionRating(this.players[off], slots[worst].position) - positionRating(this.players[on], slots[worst].position);
    // A sharper manager makes the change only when it helps.
    if (gap > 2.5 + (20 - st.tactical) / 10) return;
    this.substitute(side, off, on);
  }
}

/** Plays the current period to its end: the first half stops at half-time,
 *  the second at full time (or extra time in a level knockout tie). */
export function playPeriod(state: MatchState, players: Record<number, Player>, stopAfter?: number): MatchState {
  if (state.phase === "halftime") resume(state);
  if (state.phase === "fulltime-et") {
    state.phase = "extra";
    state.period = 3;
    state.clock = 0;
    state.ball = { side: state.kickedOff, zone: 2, lane: 1 };
    state.log.push([0, state.kickedOff, 2, 1, ACTION.period, 0, 0, 3, 0, 0]);
  }
  const engine = new Engine(state, players);
  if (state.end === undefined) {
    const length = state.period <= 2 ? HALF : EXTRA_HALF;
    const stoppage = state.period <= 2 ? 60 + engine.rng.next() * (state.period === 1 ? 120 : 240) : 30 + engine.rng.next() * 90;
    state.end = length + stoppage;
  }
  while (state.clock < state.end) {
    // A change during play: stop once the log is past the step asked for
    // (in normal time only); the next call carries on from here.
    if (stopAfter !== undefined && state.period <= 2 && state.log.length > stopAfter) {
      engine.save();
      return state;
    }
    engine.step();
    engine.autoSubs(0);
    engine.autoSubs(1);
  }
  engine.save();
  state.end = undefined;
  endPeriod(state, engine);
  return state;
}

function resume(state: MatchState) {
  state.phase = "second";
  state.period = 2;
  state.clock = 0;
  const second = (1 - state.kickedOff) as SideIndex;
  state.ball = { side: second, zone: 2, lane: 1 };
  state.log.push([0, second, 2, 1, ACTION.period, 0, 0, 2, 0, 0]);
}

function endPeriod(state: MatchState, engine: Engine) {
  if (state.period === 1) {
    state.phase = "halftime";
    return;
  }
  if (state.period === 3) {
    state.period = 4;
    state.clock = 0;
    const side = (1 - state.kickedOff) as SideIndex;
    state.ball = { side, zone: 2, lane: 1 };
    state.log.push([0, side, 2, 1, ACTION.period, 0, 0, 4, 0, 0]);
    playExtraSecond(state, engine);
    return;
  }
  if (state.period === 2 && state.knockout && isLevel(state)) {
    state.phase = "fulltime-et";
    return;
  }
  if (state.period === 4 && state.knockout && isLevel(state)) shootout(state, engine);
  state.phase = "finished";
}

function playExtraSecond(state: MatchState, engine: Engine) {
  const stoppage = 30 + engine.rng.next() * 90;
  while (state.clock < EXTRA_HALF + stoppage) {
    engine.step();
    engine.autoSubs(0);
    engine.autoSubs(1);
  }
  engine.save();
  if (state.knockout && isLevel(state)) shootout(state, engine);
  state.phase = "finished";
}

function isLevel(state: MatchState): boolean {
  const first = state.knockout?.firstLeg;
  if (!first) return state.score[0] === state.score[1];
  // Aggregate over two legs; no away-goals rule.
  return state.score[0] + first[0] === state.score[1] + first[1];
}

function shootout(state: MatchState, engine: Engine) {
  const taken: [number, number] = [0, 0];
  const scored: [number, number] = [0, 0];
  const takers = state.sides.map((side) => side.slots.filter((id) => id));
  const kick = (side: SideIndex) => {
    const list = takers[side];
    const taker = list[(list.length - 1 - (taken[side] % list.length) + list.length) % list.length];
    const keeper = engine.keeper((1 - side) as SideIndex);
    const p = sigmoid(1.25 + 0.06 * ((players(engine, taker, "shooting") + players(engine, taker, "composure")) / 2 - players(engine, keeper, "goalkeeping")));
    taken[side]++;
    const goal = engine.rng.chance(p);
    if (goal) scored[side]++;
    state.log.push([Math.round(state.clock), side, 4, 1, ACTION.shot, taker, keeper, goal ? SHOT.goal : SHOT.saved, 0, -1]);
  };
  for (let round = 0; round < 5; round++) {
    kick(0);
    if (decided(5)) break;
    kick(1);
    if (decided(5)) break;
  }
  while (scored[0] === scored[1]) {
    kick(0);
    kick(1);
  }
  engine.save();
  state.shootout = scored;

  function decided(rounds: number) {
    const left0 = rounds - taken[0];
    const left1 = rounds - taken[1];
    return scored[0] + left0 < scored[1] || scored[1] + left1 < scored[0];
  }
}

function players(engine: Engine, id: number, key: keyof Attributes) {
  return id ? engine.players[id].attrs[key] : 3;
}

/** A manager's changes at half-time. Invalid substitutions are skipped. */
export function applyHalfTime(state: MatchState, players: Record<number, Player>, side: SideIndex, changes: HalfTimeChanges): MatchState {
  if (state.phase !== "halftime" && state.phase !== "fulltime-et") throw new Error("Changes are made at half-time or before extra time");
  return applyChanges(state, players, side, changes);
}

/** A manager's changes at any point of the match: tactics, and substitutions
 *  while there are some left. Invalid substitutions are skipped. */
export function applyChanges(state: MatchState, players: Record<number, Player>, side: SideIndex, changes: HalfTimeChanges): MatchState {
  if (state.phase === "finished" || state.phase === "penalties") throw new Error("The match is over");
  const st = state.sides[side];
  if (changes.tactics) st.tactics = { ...st.tactics, ...changes.tactics };
  const engine = new Engine(state, players);
  for (const [off, on] of changes.subs ?? []) {
    if (st.slots.includes(off)) engine.substitute(side, off, on);
  }
  engine.save();
  return state;
}

/** What an AI manager does at half-time: chase a game, protect a lead, rest
 *  the tired. A better manager reads the match better. */
export function aiHalfTime(state: MatchState, players: Record<number, Player>, side: SideIndex): HalfTimeChanges {
  const st = state.sides[side];
  const rng = new Rng((state.rng ^ (side ? 0x9e3779b9 : 0x7f4a7c15)) >>> 0);
  const goalDiff = state.score[side] - state.score[1 - side];
  const reads = rng.chance(0.35 + st.tactical / 30);
  const changes: HalfTimeChanges = {};
  if (reads) {
    const mentality = st.tactics.mentality;
    if (goalDiff < 0 && mentality < 2) changes.tactics = { mentality: (mentality + 1) as Tactics["mentality"] };
    else if (goalDiff >= 2 && mentality > -1) changes.tactics = { mentality: (mentality - 1) as Tactics["mentality"] };
  }
  const slots = FORMATION_SLOTS[st.tactics.formation];
  const subs: [number, number][] = [];
  const used = new Set<number>();
  for (let i = 1; i < st.slots.length && subs.length < 2; i++) {
    const id = st.slots[i];
    if (!id) continue;
    const tired = st.energy[id] < 70;
    const booked = st.booked.includes(id) && slots[i].unit === "D";
    if (!(tired || (booked && reads))) continue;
    let best = 0;
    let bestRating = -1;
    for (const benchId of st.bench) {
      if (used.has(benchId) || players[benchId]?.positions.GK) continue;
      const rating = positionRating(players[benchId], slots[i].position);
      if (rating > bestRating) {
        best = benchId;
        bestRating = rating;
      }
    }
    if (best && bestRating >= positionRating(players[id], slots[i].position) - 2.5) {
      subs.push([id, best]);
      used.add(best);
    }
  }
  if (subs.length) changes.subs = subs;
  return changes;
}

/** Plays a match from the start to the end, each manager's half-time
 *  decision taken by rule: every match the member doesn't watch. */
export function playMatch(input: MatchInput): MatchState {
  const state = startMatch(input);
  playPeriod(state, input.players);
  for (const side of [0, 1] as SideIndex[]) applyHalfTime(state, input.players, side, aiHalfTime(state, input.players, side));
  playPeriod(state, input.players);
  if (state.phase === "fulltime-et") playPeriod(state, input.players);
  return state;
}

export function emptyStats(): TeamStats {
  return { shots: 0, onTarget: 0, xg: 0, possession: 50, passes: 0, fouls: 0, corners: 0, yellows: 0, reds: 0 };
}

/** The score, goals, cards, statistics and ratings, all read from the log. */
export function summarize(state: MatchState): MatchSummary {
  const stats: [TeamStats, TeamStats] = [emptyStats(), emptyStats()];
  const goals: Goal[] = [];
  const cards: Card[] = [];
  let period = 1;
  let lastPass: [number | null, number | null] = [null, null];
  for (const step of state.log) {
    const [second, side, , , action, player, , outcome, , xg] = step;
    const club = state.sides[side].club;
    // Stoppage time counts as the period's last minute (45, 90, 105, 120).
    const start = [0, 0, 45, 90, 105][period];
    const end = [0, 45, 90, 105, 120][period];
    const minute = Math.min(end, start + Math.floor(second / 60) + 1);
    if (action === ACTION.period) {
      period = outcome;
      lastPass = [null, null];
      continue;
    }
    const t = stats[side];
    if (action === ACTION.pass || action === ACTION.long) {
      if (outcome === 1) {
        t.passes++;
        lastPass[side] = player;
      } else lastPass[side] = null;
      lastPass[1 - side] = null;
    } else if (action === ACTION.cross) {
      lastPass[side] = outcome === 1 ? player : null;
    } else if (action === ACTION.shot) {
      if (xg < 0) continue; // a shoot-out kick
      t.shots++;
      t.xg += xg / 100;
      if (outcome >= SHOT.saved) t.onTarget++;
      if (outcome === SHOT.goal) {
        const assist = lastPass[side] !== player ? lastPass[side] : null;
        const goal: Goal = { club, player, assist, minute };
        if (xg === Math.round(K.xg.penalty * 100)) goal.penalty = true;
        goals.push(goal);
      }
      lastPass = [null, null];
    } else if (action === ACTION.foul) {
      t.fouls++;
    } else if (action === ACTION.setPiece && outcome === 2) {
      t.corners++;
    } else if (action === ACTION.card) {
      if (outcome === 1) t.yellows++;
      else t.reds++;
      cards.push({ club, player, minute, red: outcome === 2 });
    }
  }
  const total = state.possessionTime[0] + state.possessionTime[1] || 1;
  stats[0].possession = Math.round((state.possessionTime[0] / total) * 100);
  stats[1].possession = 100 - stats[0].possession;
  for (const t of stats) t.xg = Math.round(t.xg * 100) / 100;
  const ratings: Record<number, number> = {};
  const goalDiff = state.score[0] - state.score[1];
  state.sides.forEach((side, index) => {
    const result = index === 0 ? Math.sign(goalDiff) : -Math.sign(goalDiff);
    for (const id of side.played) {
      const value = 6 + (state.rating[id] ?? 0) + 0.3 * result;
      ratings[id] = Math.round(Math.min(10, Math.max(3, value)) * 10);
    }
  });
  return { goals, cards, stats, ratings, attendance: 0, ...(state.shootout ? { shootout: state.shootout } : {}) };
}
