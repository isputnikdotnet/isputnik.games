// What a manager decides before a match: the tactics that go with a style,
// and the best eleven and bench for the formation. The AI clubs use it for
// every match; "Pick for me" will use the same code for the member's club.
import { FORMATION_SLOTS, positionRating, playerLevel } from "./ratings.js";
import { coachAllowance } from "./training.js";
import { expectedIncome, weeklyWages } from "./finance.js";
import type { Club, Formation, Player, Style, Tactics, World } from "./types.js";
import { isMemberClub } from "./seats.js";

export function styleTactics(formation: Formation, style: Style): Tactics {
  switch (style) {
    case "possession": return { formation, mentality: 0, tempo: 0, width: 1, pressing: 1, line: 2 };
    case "direct": return { formation, mentality: 1, tempo: 2, width: 1, pressing: 1, line: 1 };
    case "counter": return { formation, mentality: -1, tempo: 2, width: 1, pressing: 0, line: 0 };
    case "defensive": return { formation, mentality: -1, tempo: 1, width: 0, pressing: 1, line: 0 };
  }
}

export function squadOf(world: World, clubId: number): Player[] {
  const squad: Player[] = [];
  for (const key in world.players) {
    const player = world.players[key];
    if (player.club === clubId) squad.push(player);
  }
  return squad;
}

export function available(player: Player): boolean {
  return player.injury === 0 && player.suspension === 0;
}

/** The best eleven for a formation (fitness counts), then a bench of seven
 *  with a reserve keeper. Greedy: the best player–slot pair first. */
export function pickLineup(squad: readonly Player[], formation: Formation): { eleven: number[]; bench: number[] } {
  const slots = FORMATION_SLOTS[formation];
  const pool = squad.filter(available);
  const eleven: number[] = slots.map(() => 0);
  const used = new Set<number>();
  const score = (player: Player, slot: number) =>
    positionRating(player, slots[slot].position) - Math.max(0, 88 - player.fitness) * 0.07;
  for (let filled = 0; filled < slots.length; filled++) {
    let best: [number, number, number] | null = null;
    for (let slot = 0; slot < slots.length; slot++) {
      if (eleven[slot]) continue;
      for (const player of pool) {
        if (used.has(player.id)) continue;
        const value = score(player, slot);
        if (!best || value > best[2]) best = [slot, player.id, value];
      }
    }
    if (!best) break;
    eleven[best[0]] = best[1];
    used.add(best[1]);
  }
  const rest = pool.filter((player) => !used.has(player.id));
  const bench: number[] = [];
  const keeper = rest.filter((player) => player.positions.GK).sort((a, b) => playerLevel(b) - playerLevel(a))[0];
  if (keeper) bench.push(keeper.id);
  for (const player of rest.filter((p) => !p.positions.GK).sort((a, b) => playerLevel(b) - playerLevel(a))) {
    if (bench.length >= 7) break;
    bench.push(player.id);
  }
  return { eleven, bench };
}

/** The board's budgets for the season, from cash and expected income. */
export function setBudgets(world: World, club: Club): void {
  const income = expectedIncome(world, club);
  const share = club.personality === "ambitious" ? 0.5 : club.personality === "thrifty" ? 0.25 : 0.35;
  // Wages may take most of the income, more when the bank is full, less while a loan is owed.
  const spare = Math.max(0, club.cash - income * 0.5) * 0.25;
  const lean = club.personality === "thrifty" ? 0.9 : club.personality === "ambitious" ? 1.05 : 1;
  const loan = club.boardLoan > 0 ? 0.85 : 1;
  club.wageBudget = Math.round(((income * 0.84 + spare) * lean * loan) / 52 / 10) * 10;
  // The member pays coaches (training.ts): the board allows for an ordinary pair.
  if (isMemberClub(world, club.id) && world.coaches) club.wageBudget += coachAllowance(club.tier);
  club.transferBudget = club.boardLoan > 0 || club.transferBan ? 0 : Math.max(0, Math.round((club.cash * share) / 1000) * 1000);
  // A club already over its wage budget has less to spend on fees.
  const over = weeklyWages(world, club.id) - club.wageBudget;
  if (over > 0) club.transferBudget = Math.max(0, club.transferBudget - over * 52);
}
