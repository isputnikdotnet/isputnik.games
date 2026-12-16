// Scouting, phase 3 (docs/football-plan.md › Transfers): the member knows
// his own players; anyone else is seen as ranges, wide and a little off,
// until a scout's report is bought. A report holds for the season it was
// made and the next.
import { post } from "./finance.js";
import { playerLevel } from "./ratings.js";
import { rngFor } from "./rng.js";
import { TransferRefused } from "./refusal.js";
import { ATTRIBUTES, type Attribute, type LedgerEntry, type Player, type World } from "./types.js";

/** What a report costs, by the member's division. */
export const SCOUT_COST: Record<1 | 2 | 3 | 4, number> = { 1: 25_000, 2: 8_000, 3: 3_000, 4: 1_500 };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Whether the member sees a player as he is. */
export function isKnown(world: World, player: Player): boolean {
  const mine = world.userClub;
  if (mine !== null && (player.club === mine || player.loan?.from === mine)) return true;
  const season = world.scouting?.[player.id];
  return season !== undefined && season >= world.season - 1;
}

export interface Estimate {
  level: [number, number];
  potential: [number, number];
  attrs: Record<Attribute, [number, number]>;
}

/** How an unscouted player looks: ranges that hold the truth, but not in
 *  their middle. The same all season, so looking again tells nothing new. */
export function estimate(world: World, player: Player): Estimate {
  const rng = rngFor(world.seed, "estimate", player.id, world.season);
  const level = playerLevel(player);
  const centre = level + (rng.next() * 2 - 1);
  const attrs = {} as Record<Attribute, [number, number]>;
  for (const key of ATTRIBUTES) {
    const value = Math.round(player.attrs[key]);
    const off = rng.int(-2, 2);
    attrs[key] = [Math.max(1, Math.min(value, value + off - 2)), Math.min(20, Math.max(value, value + off + 2))];
  }
  const potentialCentre = player.potential + (rng.next() * 4 - 2);
  return {
    level: [round1(Math.max(1, centre - 1.2)), round1(Math.min(20, centre + 1.2))],
    potential: [round1(Math.max(level - 1, potentialCentre - 3)), round1(Math.min(20, potentialCentre + 3))],
    attrs
  };
}

/** The member pays for a report on a player. */
export function scout(world: World, playerId: number, out: LedgerEntry[]): number {
  const club = world.clubs.find((c) => c.id === world.userClub);
  const player = world.players[playerId];
  if (!club || !player) throw new TransferRefused("notListed");
  if (world.paused) throw new TransferRefused("halfTime");
  if (isKnown(world, player)) return 0;
  const cost = SCOUT_COST[club.tier];
  post(world, out, club, "scouting", -cost, player.id);
  // Old reports go; the world keeps only what still counts.
  const reports: Record<number, number> = {};
  for (const [id, season] of Object.entries(world.scouting ?? {})) if (season >= world.season - 1 && world.players[Number(id)]) reports[Number(id)] = season;
  reports[playerId] = world.season;
  world.scouting = reports;
  return cost;
}
