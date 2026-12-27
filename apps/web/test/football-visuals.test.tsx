import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { SkillRadar } from "../src/games/football/PlayerStats";
import { GroundPicture, stadiumStage } from "../src/games/football/Stadium";
import type { PlayerView } from "../src/games/football/api";

const attrs = { pace: 16, stamina: 14, strength: 12, passing: 15, crossing: 10, dribbling: 17, shooting: 18, tackling: 5, heading: 11, vision: 14, positioning: 12, composure: 15, workRate: 13, goalkeeping: 2 };
const player = { position: "ST", attrs, ranges: null } as PlayerView;

describe("football visual scouting", () => {
  it("never reveals hidden attributes through an unscouted radar", () => {
    const ranges = Object.fromEntries(Object.keys(attrs).map((key) => [key, [8, 12]])) as PlayerView["ranges"];
    const first = render(<SkillRadar player={{ ...player, ranges }} />);
    const drawing = first.container.innerHTML;
    first.unmount();
    const changed = Object.fromEntries(Object.keys(attrs).map((key) => [key, 20])) as PlayerView["attrs"];
    const second = render(<SkillRadar player={{ ...player, attrs: changed, ranges }} />);
    expect(second.container.innerHTML).toBe(drawing);
    expect(second.container.querySelector("title")?.textContent).toContain("8–12");
  });

  it("shows goalkeeping skills for keepers and outfield skills for strikers", () => {
    const view = render(<SkillRadar player={player} />);
    expect(view.container.querySelector("title")?.textContent).toContain("Shooting: 18");
    view.rerender(<SkillRadar player={{ ...player, position: "GK" }} />);
    expect(view.container.querySelector("title")?.textContent).toContain("Goalkeeping: 2");
    expect(view.container.querySelector("title")?.textContent).not.toContain("Shooting");
  });

  it("renders different fallback grounds across capacity bands", () => {
    const stages = [7999, 8000, 15000, 25000, 40000].map(stadiumStage);
    expect(stages).toEqual([1, 2, 3, 4, 5]);
    const pictures = stages.map((stage) => {
      const view = render(<GroundPicture stage={stage} ground={{ floodlights: false, stands: [] }} />);
      expect(view.container.querySelector("svg")?.getAttribute("data-stage")).toBe(String(stage));
      return view.container.innerHTML;
    });
    expect(new Set(pictures).size).toBe(5);
  });
});
