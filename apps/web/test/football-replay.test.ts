import { describe, expect, it } from "vitest";
import { Football } from "@isputnik/games-engine";
import { moments, stepMinutes } from "../src/games/football/commentary";
import { buildReplay, frameAt, frameOfStep, shapeAt, startingSlots } from "../src/games/football/replay";

const world = Football.createWorld(5);

function played(seed: number) {
  const clubs = world.clubs.filter((c) => c.tier === 3);
  const fixture = { id: seed, seed, home: clubs[0].id, away: clubs[1].id, competition: "league" } as Football.Fixture;
  const input = Football.matchInput(world, fixture);
  const state = Football.playMatch(input);
  const positionOf = (id: number) => Football.bestPosition(input.players[id]).position;
  return { input, state, positionOf };
}

describe("football 2D replay", () => {
  it("reads the kick-off line-ups back from the final ones", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { input, state, positionOf } = played(seed);
      const start = startingSlots(state.log, state.sides, positionOf);
      expect(start[0]).toEqual(input.home.eleven);
      expect(start[1]).toEqual(input.away.eleven);
    }
  });

  it("runs forward in time, inside the ground, and numbers everyone who played", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { state, positionOf } = played(seed);
      const replay = buildReplay(state.log, state.sides, positionOf);
      expect(replay.frames.length).toBeGreaterThanOrEqual(state.log.length);
      replay.frames.forEach((frame, i) => {
        if (i) expect(frame.t).toBeGreaterThanOrEqual(replay.frames[i - 1].t);
        expect(frame.ball.x).toBeGreaterThan(-0.05);
        expect(frame.ball.x).toBeLessThan(1.05);
        expect(frame.ball.y).toBeGreaterThanOrEqual(0);
        expect(frame.ball.y).toBeLessThanOrEqual(1);
        // Never more than eleven a side, and the shape has a place for each.
        const shape = shapeAt(replay, frame);
        for (const side of frame.slots) for (const id of side) if (id) expect(shape.has(id)).toBe(true);
      });
      for (const side of state.sides) for (const id of side.played) expect(replay.numbers[id]).toBeGreaterThan(0);
      // The final line-ups are the last frame's.
      const last = replay.frames[replay.frames.length - 1];
      expect(last.slots[0]).toEqual(state.sides[0].slots);
      expect(last.slots[1]).toEqual(state.sides[1].slots);
    }
  });

  it("swaps ends at half-time and puts a goal in the net", () => {
    const { state, positionOf } = played(3);
    const replay = buildReplay(state.log, state.sides, positionOf);
    expect(replay.frames[0].homeRight).toBe(true);
    const second = replay.frames.find((frame) => state.log[frame.step][4] === Football.ACTION.period && state.log[frame.step][7] === 2)!;
    expect(second.homeRight).toBe(false);
    for (let seed = 1; seed <= 12; seed++) {
      const game = played(seed);
      const r = buildReplay(game.state.log, game.state.sides, game.positionOf);
      r.frames.forEach((frame, i) => {
        const step = game.state.log[frame.step];
        // A penalty goes to the spot first: the step's last frame is the shot.
        const lastOfStep = r.frames[i + 1]?.step !== frame.step;
        if (lastOfStep && step[4] === Football.ACTION.shot && step[7] === Football.SHOT.goal) {
          expect(frame.ball.x < 0 || frame.ball.x > 1).toBe(true);
          expect(Math.abs(frame.ball.y - 0.5)).toBeLessThan(3.66 / 68);
        }
      });
    }
  });

  it("finds frames by time and by step, and the minute of every step", () => {
    const { state, positionOf } = played(4);
    const replay = buildReplay(state.log, state.sides, positionOf);
    const middle = replay.frames[Math.floor(replay.frames.length / 2)];
    expect(replay.frames[frameAt(replay.frames, middle.t)].t).toBe(middle.t);
    expect(frameAt(replay.frames, -1)).toBe(-1);
    const step = Math.floor(state.log.length / 2);
    expect(replay.frames[frameOfStep(replay.frames, step)].step).toBeGreaterThanOrEqual(step);
    const minutes = stepMinutes(state.log);
    expect(minutes).toHaveLength(state.log.length);
    for (const moment of moments(state.log, true)) if (moment.index < state.log.length) expect(minutes[moment.index]).toBe(moment.minute);
  });
});
