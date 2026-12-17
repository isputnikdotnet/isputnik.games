import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { replayRun, Torpedo, torpedo, type TorpedoInput } from "@isputnik/games-engine";
import { Periscope } from "../src/games/torpedo/Periscope";
import { courseX, HORIZON, laneYs, screenX, wakePoint } from "../src/games/torpedo/view";
import { TorpedoPage } from "../src/games/torpedo/TorpedoPage";
import { soundsOf } from "../src/games/torpedo/sounds";
import { CARD_HOLD_MS, START_DELAY } from "../src/games/torpedo/useTorpedoRun";
import { SessionContext } from "../src/session";

vi.mock("../src/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/api")>()),
  reportArcadeScore: vi.fn()
}));
import * as api from "../src/api";

const member = { status: "ready" as const, user: { id: "kid", name: "Kid", role: "member" as const, lang: "en", theme: "minimalist" }, guests: true, version: "test", stage: null };

describe("the periscope's sounds", () => {
  it("sounds the launch, the lanes passed, a hit, the bonus and the end", () => {
    expect(soundsOf([{ kind: "launch" }], "play")).toEqual(["torpedoLaunch"]);
    expect(soundsOf([{ kind: "pass", lane: "near" }], "play")).toEqual(["torpedoPing"]);
    expect(soundsOf([{ kind: "hit" }, { kind: "bonus" }], "play")).toEqual(["torpedoHit", "torpedoBonus"]);
    expect(soundsOf([{ kind: "miss" }, { kind: "roundOver" }, { kind: "over" }], "play")).toEqual(["torpedoMiss", "torpedoOver"]);
  });

  it("keeps the demo silent", () => {
    expect(soundsOf([{ kind: "hit" }], "demo")).toEqual([]);
  });
});

describe("the periscope's lens", () => {
  it("keeps three bands near the horizon and matches engine collision positions", () => {
    const tubeY = 400;
    const lanes = laneYs(tubeY);
    expect(lanes.near - lanes.mid).toBe(14);
    expect(lanes.mid - lanes.far).toBe(12);
    for (const bearing of [-200, -73, 0, 150, 200])
      for (const lane of ["near", "mid", "far"] as const)
        // The engine rounds this to whole bearing units; the drawing does not.
        expect(courseX(bearing, lanes[lane], tubeY)).toBeCloseTo(screenX((bearing * (10_000 + Torpedo.LEAN * Torpedo.REACH[lane])) / 10_000), 6);
  });

  it("keeps the same distance bands on tall screens and reaches each on the exact collision tick", () => {
    for (const tubeY of [350, 600, 1000]) {
      const lanes = laneYs(tubeY);
      expect(lanes.far).toBeGreaterThan(HORIZON);
      expect(lanes.near - HORIZON).toBeLessThanOrEqual(32);
      for (const lane of Torpedo.LANES) {
        const point = wakePoint(150, Torpedo.RANGE[lane], tubeY);
        expect(point.y).toBeCloseTo(lanes[lane]);
        expect(point.x).toBeCloseTo(courseX(150, lanes[lane], tubeY));
      }
    }
  });

  it("shows arrival countdowns and disables fire while a torpedo is running", () => {
    const state = { ...Torpedo.createRun("standard", 1), torpedo: { bearing: 0, run: Torpedo.RANGE.near } };
    render(<Periscope mode="play" state={state} banner={null} onFire={() => {}} onHold={() => {}} onAim={() => {}} />);
    expect(screen.getByText("Passed")).toBeInTheDocument();
    expect(screen.getByText("0.4 s")).toBeInTheDocument();
    expect(screen.getByText("0.9 s")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Running…" })).toBeDisabled();
  });

  it("ignores a hit banner from an earlier run, whose tick lies ahead of the new run's clock", () => {
    // A run ended on a hit at tick 900; "Play again" starts a run at tick 0.
    const state = Torpedo.createRun("standard", 1);
    const { container } = render(
      <Periscope mode="play" state={state} banner={{ kind: "hit", points: 300, tick: 900 }} onFire={() => {}} onHold={() => {}} onAim={() => {}} />
    );
    const shade = container.querySelector('rect[fill="#02090b"]')!;
    expect(Number(shade.getAttribute("opacity"))).toBe(0);
    expect(container.querySelector(".torpedo-banner")).toBeNull();
  });
});

describe("TorpedoPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    // Puts Math.random back after the test that pins it.
    vi.restoreAllMocks();
  });

  const press = (code: string) => {
    fireEvent.keyDown(window, { code, key: code });
    fireEvent.keyUp(window, { code, key: code });
  };

  it("watches by itself, then starts on fire and shows the ships and their points", () => {
    render(<TorpedoPage />);
    expect(screen.getByText(/on watch by itself/)).toBeInTheDocument();
    for (const ship of ["Tanker", "Cargo ship", "Destroyer", "Patrol boat"]) expect(screen.getByText(ship)).toBeInTheDocument();
    press("Space");
    act(() => vi.advanceTimersByTime(START_DELAY + 100));
    expect(screen.getByText("Ten torpedoes: lead the ships and fire.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "10 torpedoes left" })).toBeInTheDocument();
    press("Space");
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("img", { name: "9 torpedoes left" })).toBeInTheDocument();
  });

  it("previews the launch trajectory as the periscope turns", () => {
    const state = Torpedo.createRun("standard", 1);
    const props = { banner: null, onFire: () => {}, onHold: () => {}, onAim: () => {} };
    const { container, rerender } = render(<Periscope mode="play" state={state} {...props} />);
    const target = () => container.querySelector(".torpedo-targets")!;
    expect(target().querySelectorAll("circle")).toHaveLength(1);
    expect(target().querySelector("text")).toBeNull();
    const position = target().getAttribute("transform");
    rerender(<Periscope mode="play" state={{ ...state, bearing: 100 }} {...props} />);
    expect(target().getAttribute("transform")).not.toBe(position);
    const expectedX = courseX(100, laneYs(400).mid, 400) - (screenX(100) - screenX(0));
    expect(target().getAttribute("transform")).toContain(`translate(${expectedX} `);
    expect(container.querySelectorAll(".torpedo-trajectory line")).toHaveLength(2);
    expect(target().closest(".torpedo-world")).toBeNull();
    expect(container.querySelector(".torpedo-range-labels")).toBeNull();
  });

  it("pauses and carries on", () => {
    render(<TorpedoPage />);
    press("Space");
    act(() => vi.advanceTimersByTime(START_DELAY + 100));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText(/^Paused/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Carry on" }));
    expect(screen.getByText("Ten torpedoes: lead the ships and fire.")).toBeInTheDocument();
  });

  it("plays a round to its card and sends a member's run to be replayed", async () => {
    // With some seeds the scripted shots earn a bonus round, and the card then
    // waits for it to be fired in before the run is over and reported: the
    // seed is pinned, so the run always ends here (the v0.25.2 image build and
    // the 0.35.0 Tests run failed on seeds that earned one, about one in 60).
    // The seed comes from crypto.getRandomValues; Math.random only where there
    // is no crypto, and in the demo's gunner.
    vi.spyOn(crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array) array[0] = 7;
      return array;
    });
    vi.spyOn(Math, "random").mockReturnValue(0.42);
    vi.mocked(api.reportArcadeScore).mockResolvedValue({ recorded: true, score: 0, best: 2100 });
    render(<SessionContext.Provider value={member}><TorpedoPage /></SessionContext.Provider>);
    press("Space");
    act(() => vi.advanceTimersByTime(START_DELAY + 100));
    // Ten shots, turning now and then, a torpedo's run apart.
    for (let i = 0; i < 10; i++) {
      fireEvent.keyDown(window, { code: i % 2 ? "ArrowLeft" : "KeyD" });
      act(() => vi.advanceTimersByTime(300));
      fireEvent.keyUp(window, { code: i % 2 ? "ArrowLeft" : "KeyD" });
      press("Space");
      // The last shot is watched closely: a hit on a near ship ends the run
      // early, and the card's hold below counts from then.
      if (i < 9) act(() => vi.advanceTimersByTime(3000));
    }
    for (let i = 0; i < 1000 && !screen.queryByText(/^Run over/); i++) act(() => vi.advanceTimersByTime(50));
    await act(async () => undefined);
    expect(screen.getByRole("region", { name: /Round over|Bonus round over/ })).toBeInTheDocument();

    expect(api.reportArcadeScore).toHaveBeenCalledTimes(1);
    const sent = vi.mocked(api.reportArcadeScore).mock.calls[0][0];
    expect(sent).toMatchObject({ game: "torpedo", variant: "standard" });
    // Thousands are set apart with a no-break space, which the matcher reads as a plain one.
    const score = replayRun(torpedo, "standard", sent.seed, sent.log as [number, TorpedoInput][], 1_000_000).score;
    expect(screen.getByRole("region", { name: /over/ })).toHaveTextContent(score.toLocaleString("ru-RU").replace(/\s/g, " "));
    expect(screen.getByText("On the family board. Your best: 2 100.")).toBeInTheDocument();

    // Fire still pressed at the end waits for the card to be read.
    press("Space");
    expect(screen.getByText(/^Run over/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(CARD_HOLD_MS));
    press("Space");
    expect(screen.queryByText(/^Run over/)).toBeNull();
    // Half a second alone; a whole round of frames can take ten times that on a
    // machine busy with the rest of the suite.
  }, 20_000);
});
