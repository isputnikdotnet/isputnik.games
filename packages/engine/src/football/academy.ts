// The youth academy (docs/football-plan.md › Players › The academy): a level
// of its own, 1–5, built on the Ground page like the training ground. Each
// summer the member's academy puts forward its prospects: more of them, and
// better, the higher the level, with their potential read more closely. The
// member signs the ones wanted before the season's first match; the rest
// leave. AI clubs take their youngsters straight into the squad as before.
import { SQUAD_MAX } from "./market.js";
import { TransferRefused } from "./refusal.js";
import type { Club, News, Player, World } from "./types.js";

export const ACADEMY_MAX = 5;
/** The cost of reaching each academy level. */
export const ACADEMY_COST = [0, 0, 200_000, 600_000, 1_500_000, 4_000_000];

export function academyLevel(club: Club): number {
  return club.academy ?? 1;
}

/** Prospects the academy puts forward each summer. */
export function prospectCount(level: number): number {
  return 2 + level;
}

/** How far either side of the truth the member reads a prospect's potential. */
export function prospectSpread(level: number): number {
  return [3, 3, 2.4, 1.8, 1.3, 0.8][level] ?? 3;
}

/** The member signs one of the academy's prospects. */
export function signProspect(world: World, playerId: number): Player {
  const club = world.clubs.find((c) => c.id === world.userClub);
  const index = (world.prospects ?? []).findIndex((p) => p.id === playerId);
  if (!club || index < 0) throw new TransferRefused("notListed");
  if (world.paused) throw new TransferRefused("halfTime");
  const size = Object.values(world.players).filter((p) => p.club === club.id).length;
  if (size >= SQUAD_MAX) throw new TransferRefused("squadFull");
  const [player] = world.prospects!.splice(index, 1);
  player.club = club.id;
  world.players[player.id] = player;
  return player;
}

/** The member lets a prospect go now. */
export function releaseProspect(world: World, playerId: number): void {
  const before = world.prospects?.length ?? 0;
  world.prospects = (world.prospects ?? []).filter((p) => p.id !== playerId);
  if (world.prospects.length === before) throw new TransferRefused("notListed");
}

/** At the season's first match the prospects nobody signed leave. */
export function prospectsLeave(world: World, news: News[]): void {
  const left = world.prospects?.length ?? 0;
  if (!left) return;
  world.prospects = [];
  if (world.userClub !== null) news.push({ season: world.season, date: world.date, kind: "prospectsLeft", club: world.userClub, amount: left });
}
