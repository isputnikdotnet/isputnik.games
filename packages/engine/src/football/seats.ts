// Shared worlds (docs/football-plan.md › Shared worlds): several members in one
// world, one club each. The world's own member fields (userClub, career, job
// offers, …) hold the member *in focus*; every other member's are kept in
// `world.seats`, with the same names. A solo world has no seats and nothing
// here changes it.
//
// The engine's member logic reads the fields in focus, so:
// - a request from one member runs with that member in focus (focus());
// - a step that is the member's own (job offers, reminders, bids for their
//   players) runs once per member, each in focus in turn (eachSeat());
// - a step about one club runs as the member who manages it (asClubOf());
// - a question about clubs ("is it a member's?") asks isMemberClub().

import type { World } from "./types.js";

/** The fields that belong to a member rather than the world. */
export const SEAT_KEYS = ["member", "userClub", "paused", "talks", "scouting", "career", "observer", "jobOffers", "settings", "prospects"] as const;
export type SeatKey = (typeof SEAT_KEYS)[number];
export type Seat = Pick<World, SeatKey>;

/** The member fields in focus, taken off the world. */
function take(world: World): Seat {
  const seat: Record<string, unknown> = {};
  for (const key of SEAT_KEYS) if (world[key] !== undefined) seat[key] = world[key];
  return seat as unknown as Seat;
}

/** A member's fields put on the world in focus. */
function put(world: World, seat: Seat): void {
  const target = world as unknown as Record<string, unknown>;
  for (const key of SEAT_KEYS) {
    const value = seat[key];
    if (value === undefined) delete target[key];
    else target[key] = value;
  }
  world.userClub ??= null;
}

/** Swaps the member in focus with seat `index`. Done twice, it undoes itself. */
function swap(world: World, index: number): void {
  const seats = world.seats!;
  const away = take(world);
  put(world, seats[index]);
  seats[index] = away;
}

/** Every member's club, the one in focus first (the others in no set order). */
export function memberClubs(world: World): number[] {
  const out: number[] = [];
  if (world.userClub !== null) out.push(world.userClub);
  for (const seat of world.seats ?? []) if (seat.userClub !== null && seat.userClub !== undefined) out.push(seat.userClub);
  return out;
}

/** Is this club managed by a member (any member)? */
export function isMemberClub(world: World, clubId: number | null | undefined): boolean {
  if (clubId === null || clubId === undefined) return false;
  if (world.userClub === clubId) return true;
  return (world.seats ?? []).some((seat) => seat.userClub === clubId);
}

/** The members of a world, the one in focus first. */
export function members(world: World): string[] {
  const out: string[] = [];
  if (world.member !== undefined) out.push(world.member);
  for (const seat of world.seats ?? []) if (seat.member !== undefined) out.push(seat.member);
  return out;
}

/** Puts a member in focus. A solo world has its one member in focus already. */
export function focus(world: World, member: string): void {
  if (world.member === member || !world.seats?.length) {
    if (world.member !== undefined && world.member !== member) throw new Error("Not a member of this world");
    return;
  }
  const index = world.seats.findIndex((seat) => seat.member === member);
  if (index < 0) throw new Error("Not a member of this world");
  swap(world, index);
}

/** Runs a member's own step once for each member, each in focus in turn;
 *  the member in focus before is in focus after. */
export function eachSeat(world: World, step: () => void): void {
  step();
  const count = world.seats?.length ?? 0;
  for (let index = 0; index < count; index++) {
    swap(world, index);
    try {
      step();
    } finally {
      swap(world, index);
    }
  }
}

/** Runs a step as the member who manages a club (it must be a member's). */
export function asClubOf(world: World, clubId: number, step: () => void): void {
  if (world.userClub === clubId) {
    step();
    return;
  }
  const index = (world.seats ?? []).findIndex((seat) => seat.userClub === clubId);
  if (index < 0) throw new Error("Not a member's club");
  swap(world, index);
  try {
    step();
  } finally {
    swap(world, index);
  }
}

/** A new member, with no club yet, beside those already in the world. */
export function addSeat(world: World, member: string): void {
  if (members(world).includes(member)) throw new Error("Already a member of this world");
  if (world.member === undefined) throw new Error("The world's owner joins first");
  (world.seats ??= []).push({ member, userClub: null });
}

/** A member leaves: their club goes back to an AI manager (the caller's job,
 *  through the board), their own business ends. Never the member in focus. */
export function removeSeat(world: World, member: string): void {
  if (world.member === member) throw new Error("The member in focus can't be removed");
  world.seats = (world.seats ?? []).filter((seat) => seat.member !== member);
}
