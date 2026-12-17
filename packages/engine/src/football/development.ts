// A year older: players grow toward their potential (faster when they play),
// decline from thirty, retire between 33 and 38; each club takes in two or
// three youngsters and the free-agent pool is topped up, so the population
// stays steady season after season.
import { makePlayer, SQUAD_SHAPE, TIER_LEVEL } from "./generate.js";
import { bestPosition, playerLevel, POSITION_WEIGHTS } from "./ratings.js";
import { Rng } from "./rng.js";
import { academyLevel, prospectCount } from "./academy.js";
import { coachingOf, declineFactor, FOCUS_ATTRIBUTES, growthFactor, type Coaching } from "./training.js";
import { ATTRIBUTES, PHYSICAL, type Attribute, type News, type Player, type World } from "./types.js";
import { asClubOf, eachSeat, isMemberClub, memberClubs } from "./seats.js";

const clamp = (value: number, min = 1, max = 20) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Free agents kept around for clubs to sign. */
export const FREE_AGENT_POOL = 120;

/** A year older. `coaching` is the club's staff and training (average when
 *  left out): it speeds growth, steers it toward the focus, and slows the
 *  decline of the legs. */
export function develop(player: Player, rng: Rng, coaching?: Coaching): void {
  const level = playerLevel(player);
  const { position } = bestPosition(player);
  const weights = POSITION_WEIGHTS[position];
  const played = Math.min(1, player.stats.apps / 30);
  player.age++;
  let change: Partial<Record<Attribute, number>> = {};
  if (player.age <= 24 && player.potential > level) {
    const growth = (player.potential - level) * (0.16 + 0.24 * played) * (0.7 + rng.next() * 0.6) * (coaching ? growthFactor(coaching) : 1);
    const focus = coaching && coaching.training.focus !== "balanced" ? FOCUS_ATTRIBUTES[coaching.training.focus] : null;
    for (const key of ATTRIBUTES) {
      if (key === "goalkeeping" && position !== "GK") continue;
      change[key] = growth * (weights[key] ? 1.15 : 0.6) * (focus ? (focus.includes(key) ? 1.3 : 0.85) : 1);
    }
  } else if (player.age < 30) {
    for (const key of ATTRIBUTES) change[key] = (rng.next() - 0.5) * 0.3;
  } else {
    const physical = (0.25 + 0.15 * (player.age - 30)) * (0.6 + rng.next() * 0.8) * (coaching ? declineFactor(coaching) : 1);
    const technical = player.age >= 32 ? 0.12 * (player.age - 31) * (0.5 + rng.next()) : 0;
    change = {};
    for (const key of ATTRIBUTES) change[key] = PHYSICAL.includes(key) ? -physical : -technical;
    // Experience: a little more composure and positioning into the early thirties.
    if (player.age <= 33) {
      change.composure = (change.composure ?? 0) + 0.15;
      change.positioning = (change.positioning ?? 0) + 0.1;
    }
  }
  for (const key of ATTRIBUTES) {
    const delta = change[key];
    if (delta) player.attrs[key] = round1(clamp(player.attrs[key] + delta));
  }
  player.potential = round1(Math.max(player.potential, playerLevel(player)));
}

export function retires(player: Player, rng: Rng): boolean {
  if (player.age >= 38) return true;
  if (player.club === null && player.age >= 31) return rng.chance(0.35 + 0.1 * (player.age - 31));
  if (player.age < 33) return false;
  return rng.chance(0.14 * (player.age - 32) + (playerLevel(player) < 8 ? 0.15 : 0));
}

/** Ages every player, retires the old and brings in the young. */
export function newGeneration(world: World, rng: Rng, news: News[]): void {
  // Only members' staffs differ from the average.
  const staffs = new Map(memberClubs(world).map((id) => [id, coachingOf(world, id)]));
  for (const key in world.players) {
    const player = world.players[key];
    // A player away on loan trains with the club he plays for.
    develop(player, rng, player.club === null ? undefined : staffs.get(player.club));
    if (retires(player, rng)) {
      if (player.club !== null) news.push({ season: world.season, date: 0, kind: "retired", club: player.club, player: player.id });
      delete world.players[key];
    }
  }
  eachSeat(world, () => {
    world.prospects = [];
  });
  for (const club of world.clubs) {
    // The member's academy puts forward more youngsters, and better, the
    // higher its level, for the member to choose from (academy.ts); AI clubs
    // take two or three straight into the squad.
    const mine = isMemberClub(world, club.id);
    const facilities = mine ? academyLevel(club) - 1 : 0;
    const intake = mine ? prospectCount(academyLevel(club)) : rng.int(2, 3);
    for (let i = 0; i < intake; i++) {
      const position = rng.pick(SQUAD_SHAPE);
      const age = rng.int(16, 18);
      // Youth come in against the world as it began, less however far it has
      // climbed since: players develop a little faster than they fade, and
      // without this pull the divisions creep upward over the decades.
      const level = clamp(TIER_LEVEL[club.tier] - 4.2 + (club.reputation - 40) / 40 - (world.levelShift ?? 0) + facilities * 0.35 + rng.normal() * 1.1, 3, 15);
      const player = makePlayer(rng, world.nextId.player++, world.season, position, level, age, club.id);
      // Youngsters arrive with room to grow; the best of them a lot.
      player.potential = round1(clamp(level + 1.5 + facilities * 0.45 + rng.next() * 4.5 + (rng.chance(0.08) ? 3 : 0)));
      player.contract = { wage: Math.max(100, Math.round(player.contract.wage * 0.6 / 10) * 10), until: world.season + 2 };
      if (mine) {
        player.club = null;
        asClubOf(world, club.id, () => (world.prospects ??= []).push(player));
      } else world.players[player.id] = player;
    }
  }
  // Free agents nobody signed drift out of the game, the least wanted first;
  // then the pool is topped back up with journeymen.
  const unsigned = Object.values(world.players).filter((p) => p.club === null).sort((a, b) => playerLevel(a) - playerLevel(b));
  for (let i = 0; unsigned.length - i > FREE_AGENT_POOL * 1.5; i++) delete world.players[unsigned[i].id];
  let free = Math.min(unsigned.length, Math.round(FREE_AGENT_POOL * 1.5));
  for (; free < FREE_AGENT_POOL; free++) {
    const position = rng.pick(SQUAD_SHAPE);
    const age = clamp(Math.round(24 + rng.normal() * 3.5), 18, 33);
    const player = makePlayer(rng, world.nextId.player++, world.season, position, clamp(7.5 + rng.normal() * 1.8, 3, 14), age, null);
    world.players[player.id] = player;
  }
}

