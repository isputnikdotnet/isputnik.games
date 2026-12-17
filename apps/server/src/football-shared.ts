// Shared worlds on the server (docs/football-plan.md › Shared worlds). Several
// members in one world, one club each. A shared world's dates play when every
// member with a club (or watching) has pressed Ready, when the owner plays the
// date, or at the time the owner set for each day. Matches run straight
// through: there is no stopping at half-time in a world others are waiting on,
// and each member watches their match as a replay afterwards.
import { Football } from "@isputnik/games-engine";
import type { Db } from "./db.js";
import { MatchError } from "./matches.js";
import { dateView, loadRow, parseWorld, store, type WorldRow } from "./football.js";

type World = Football.World;

/** Members of one world, its owner included. */
export const MEMBERS_MAX = 8;

interface MemberRow {
  world_id: string;
  member_id: string;
  status: "invited" | "joined";
  ready: number | null;
  invited_by: string | null;
  created_at: string;
}

interface ScheduleRow {
  world_id: string;
  at: string;
  time_zone: string;
  due: string;
}

/** The date a Ready mark is for. */
const dateKey = (world: World) => world.season * 100 + world.date;

function rows(db: Db, worldId: string): MemberRow[] {
  return db.prepare("SELECT * FROM football_world_members WHERE world_id = ? ORDER BY created_at, member_id").all(worldId) as MemberRow[];
}

/** Has anyone but the owner been asked in? A world shared once stays shared. */
export function isShared(db: Db, worldId: string): boolean {
  return !!db.prepare("SELECT 1 FROM football_world_members WHERE world_id = ? LIMIT 1").get(worldId);
}

/** Puts a member in focus; a world nobody else has joined needs nothing. */
export function focusOn(world: World, member: string): World {
  if (world.seats?.length) {
    try {
      Football.focus(world, member);
    } catch {
      throw new MatchError(404, "No such world");
    }
  }
  return world;
}

function nameOf(db: Db, id: string): string {
  return (db.prepare("SELECT name FROM members WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? id;
}

/** Whose Ready the date waits for: members with a club, or watching. */
function waitsFor(world: World): Set<string> {
  const out = new Set<string>();
  const add = (seat: { member?: string; userClub: number | null; observer?: boolean }) => {
    if (seat.member !== undefined && (seat.userClub !== null || seat.observer)) out.add(seat.member);
  };
  add(world);
  for (const seat of world.seats ?? []) add({ ...seat, userClub: seat.userClub ?? null });
  return out;
}

/** A shared world as a member sees it: who is in, who is ready, the schedule. */
export function sharedView(db: Db, row: WorldRow, world: World, member: string) {
  const all = rows(db, row.id);
  if (!all.length) return null;
  const key = dateKey(world);
  const seats = new Map<string, { userClub: number | null; observer?: boolean }>();
  seats.set(world.member ?? row.owner_id, { userClub: world.userClub, observer: world.observer });
  for (const seat of world.seats ?? []) if (seat.member !== undefined) seats.set(seat.member, { userClub: seat.userClub ?? null, observer: seat.observer });
  const waiting = waitsFor(world);
  const schedule = db.prepare("SELECT * FROM football_schedules WHERE world_id = ?").get(row.id) as ScheduleRow | undefined;
  return {
    owner: { id: row.owner_id, name: nameOf(db, row.owner_id) },
    isOwner: row.owner_id === member,
    /** The member asking. */
    me: member,
    members: all.filter((r) => r.status === "joined").map((r) => {
      const seat = seats.get(r.member_id);
      const club = seat?.userClub ?? null;
      return {
        id: r.member_id,
        name: nameOf(db, r.member_id),
        club,
        observer: club === null && !!seat?.observer,
        /** The date waits for this member's Ready. */
        playing: waiting.has(r.member_id),
        ready: r.ready === key
      };
    }),
    invited: all.filter((r) => r.status === "invited").map((r) => ({ id: r.member_id, name: nameOf(db, r.member_id) })),
    schedule: schedule ? { at: schedule.at, timeZone: schedule.time_zone, due: schedule.due } : null
  };
}

function ownerOnly(row: WorldRow, member: string) {
  if (row.owner_id !== member) throw new MatchError(403, "Only the world's owner can do that");
}

// ── Invitations ───────────────────────────────────────────────────────────

/** The owner asks members in. The owner joins the members' list then. */
export function invite(db: Db, owner: string, id: string, memberIds: string[]) {
  return db.transaction(() => {
    const row = loadRow(db, owner, id);
    ownerOnly(row, owner);
    const asked = [...new Set(memberIds)].filter((m) => m !== owner);
    if (!asked.length) throw new MatchError(400, "Choose someone to invite");
    const known = new Set(rows(db, id).map((r) => r.member_id));
    const fresh = asked.filter((m) => !known.has(m));
    if (Math.max(known.size, 1) + fresh.length > MEMBERS_MAX) throw new MatchError(409, `A world has up to ${MEMBERS_MAX} members`);
    const world = parseWorld(row.state);
    if (!known.has(owner)) {
      db.prepare("INSERT INTO football_world_members (world_id, member_id, status) VALUES (?, ?, 'joined')").run(id, owner);
      if (world.member === undefined) {
        world.member = owner;
        saveState(db, id, world);
      }
    }
    const insert = db.prepare("INSERT INTO football_world_members (world_id, member_id, status, invited_by) VALUES (?, ?, 'invited', ?)");
    for (const m of fresh) insert.run(id, m, owner);
    return { invited: fresh.length };
  })();
}

/** Worlds the member has been asked into and hasn't answered. */
export function invitationsFor(db: Db, member: string) {
  const asked = db.prepare(`
    SELECT m.world_id, m.created_at, w.owner_id, w.state FROM football_world_members m
    JOIN football_worlds w ON w.id = m.world_id
    WHERE m.member_id = ? AND m.status = 'invited'
    ORDER BY m.created_at DESC
  `).all(member) as { world_id: string; created_at: string; owner_id: string; state: string }[];
  return asked.map((r) => {
    const world = JSON.parse(r.state) as World;
    return {
      id: r.world_id,
      from: { id: r.owner_id, name: nameOf(db, r.owner_id) },
      season: world.season,
      roster: world.roster ?? null,
      members: (db.prepare("SELECT COUNT(*) AS n FROM football_world_members WHERE world_id = ? AND status = 'joined'").get(r.world_id) as { n: number }).n,
      createdAt: r.created_at
    };
  });
}

/** The member joins: a seat with no club yet, the club chosen next. */
export function join(db: Db, member: string, id: string) {
  return db.transaction(() => {
    const invited = db.prepare("SELECT * FROM football_world_members WHERE world_id = ? AND member_id = ? AND status = 'invited'").get(id, member) as MemberRow | undefined;
    if (!invited) throw new MatchError(404, "No such invitation");
    const row = db.prepare("SELECT * FROM football_worlds WHERE id = ?").get(id) as WorldRow;
    const world = parseWorld(row.state);
    world.member ??= row.owner_id;
    Football.addSeat(world, member);
    db.prepare("UPDATE football_world_members SET status = 'joined' WHERE world_id = ? AND member_id = ?").run(id, member);
    saveState(db, id, world);
    return { id };
  })();
}

/** The member says no; the owner can ask again. */
export function decline(db: Db, member: string, id: string) {
  const changed = db.prepare("DELETE FROM football_world_members WHERE world_id = ? AND member_id = ? AND status = 'invited'").run(id, member).changes;
  if (!changed) throw new MatchError(404, "No such invitation");
}

/** A member leaves, or the owner removes one (or withdraws an invitation).
 *  Their club goes back to a manager of the game's. The owner can't leave:
 *  the owner deletes the world. */
export function removeMember(db: Db, actor: string, id: string, memberId: string) {
  return db.transaction(() => {
    const row = loadRow(db, actor, id);
    if (memberId !== actor) ownerOnly(row, actor);
    if (memberId === row.owner_id) throw new MatchError(409, "The owner can't leave their own world; delete it instead");
    const target = db.prepare("SELECT * FROM football_world_members WHERE world_id = ? AND member_id = ?").get(id, memberId) as MemberRow | undefined;
    if (!target) throw new MatchError(404, "Not a member of this world");
    if (target.status === "joined") {
      const world = focusOn(parseWorld(row.state), row.owner_id);
      Football.leaveWorld(world, memberId);
      saveState(db, id, world);
    }
    db.prepare("DELETE FROM football_world_members WHERE world_id = ? AND member_id = ?").run(id, memberId);
  })();
}

function saveState(db: Db, id: string, world: World) {
  db.prepare("UPDATE football_worlds SET state = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(JSON.stringify(world), id);
}

// ── Playing ───────────────────────────────────────────────────────────────

/** The matches kept in full on a shared date: every member's, and the match
 *  of the day if anyone is watching the world. */
export function keptFixtures(world: World): number[] {
  const ids = new Set<number>();
  for (const club of Football.memberClubs(world)) {
    const fixture = Football.nextFixtureOf(world, club);
    if (fixture) ids.add(fixture.id);
  }
  if (world.observer || (world.seats ?? []).some((s) => s.observer && s.userClub === null)) {
    const featured = Football.featuredFixture(world);
    if (featured) ids.add(featured.id);
  }
  return [...ids];
}

/** Plays the next date of a shared world, as `member` sees it afterwards. */
function playShared(db: Db, id: string, member: string) {
  const row = db.prepare("SELECT * FROM football_worlds WHERE id = ?").get(id) as WorldRow;
  const world = focusOn(parseWorld(row.state), member);
  // Nobody can be part-way through a match in a shared world; a world shared
  // while its owner was watching one has it finished first.
  if (world.paused) {
    const result = world.paused.second ? Football.finishMatch(world) : Football.resumeDate(world, {});
    store(db, id, world, result, true);
    return { ...dateView(world, result), paused: null };
  }
  const result = Football.playDate(world, { keep: keptFixtures(world) });
  store(db, id, world, result, true);
  const schedule = db.prepare("SELECT * FROM football_schedules WHERE world_id = ?").get(id) as ScheduleRow | undefined;
  if (schedule) db.prepare("UPDATE football_schedules SET due = ? WHERE world_id = ?").run(nextDue(schedule.at, schedule.time_zone, new Date()).toISOString(), id);
  return { ...dateView(world, result), paused: null };
}

export interface ReadyInput {
  season: number;
  date: number;
  ready: boolean;
}

/** The member presses Ready (or takes it back). When the last one the date
 *  waits for is ready, it plays, and the answer carries it. */
export function setReady(db: Db, member: string, id: string, input: ReadyInput) {
  return db.transaction(() => {
    const row = loadRow(db, member, id);
    const world = focusOn(parseWorld(row.state), member);
    if (world.season !== input.season || world.date !== input.date) throw new MatchError(409, "That date has already been played", "move.refused");
    if (world.userClub === null && !world.observer) throw new MatchError(409, "Choose a club first");
    db.prepare("UPDATE football_world_members SET ready = ? WHERE world_id = ? AND member_id = ?").run(input.ready ? dateKey(world) : null, id, member);
    if (!input.ready) return { played: null };
    const ready = new Set((db.prepare("SELECT member_id FROM football_world_members WHERE world_id = ? AND status = 'joined' AND ready = ?").all(id, dateKey(world)) as { member_id: string }[]).map((r) => r.member_id));
    const everyone = [...waitsFor(world)].every((m) => ready.has(m));
    return { played: everyone ? playShared(db, id, member) : null };
  })();
}

/** The owner plays the date without waiting for everyone. */
export function playNow(db: Db, owner: string, id: string, input: { season: number; date: number }) {
  return db.transaction(() => {
    const row = loadRow(db, owner, id);
    ownerOnly(row, owner);
    const world = parseWorld(row.state);
    if (world.season !== input.season || world.date !== input.date) throw new MatchError(409, "That date has already been played", "move.refused");
    return { played: playShared(db, id, owner) };
  })();
}

/** Plays every shared world whose scheduled time has come. One failing world
 *  never stops the rest. */
export function playDue(db: Db, now = new Date(), log?: (worldId: string, err: unknown) => void): number {
  const due = db.prepare("SELECT * FROM football_schedules WHERE due <= ?").all(now.toISOString()) as ScheduleRow[];
  let played = 0;
  for (const schedule of due) {
    try {
      db.transaction(() => {
        const row = db.prepare("SELECT owner_id FROM football_worlds WHERE id = ?").get(schedule.world_id) as { owner_id: string } | undefined;
        if (!row) return;
        playShared(db, schedule.world_id, row.owner_id);
        played++;
      })();
    } catch (err) {
      log?.(schedule.world_id, err);
      // Try again tomorrow rather than every minute.
      db.prepare("UPDATE football_schedules SET due = ? WHERE world_id = ?").run(nextDue(schedule.at, schedule.time_zone, now).toISOString(), schedule.world_id);
    }
  }
  return played;
}

// ── Schedule ──────────────────────────────────────────────────────────────

export interface ScheduleInput {
  /** HH:MM in the owner's time zone; null takes the schedule off. */
  at: string | null;
  timeZone: string;
}

export function setSchedule(db: Db, owner: string, id: string, input: ScheduleInput) {
  const row = loadRow(db, owner, id);
  ownerOnly(row, owner);
  if (!isShared(db, id)) throw new MatchError(409, "Only a shared world plays on a schedule");
  if (input.at === null) {
    db.prepare("DELETE FROM football_schedules WHERE world_id = ?").run(id);
    return { schedule: null };
  }
  if (!validZone(input.timeZone)) throw new MatchError(400, "Unknown time zone");
  const due = nextDue(input.at, input.timeZone, new Date()).toISOString();
  db.prepare(`
    INSERT INTO football_schedules (world_id, at, time_zone, due) VALUES (?, ?, ?, ?)
    ON CONFLICT (world_id) DO UPDATE SET at = excluded.at, time_zone = excluded.time_zone, due = excluded.due
  `).run(id, input.at, input.timeZone, due);
  return { schedule: { at: input.at, timeZone: input.timeZone, due } };
}

function validZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Minutes a time zone is ahead of UTC at a moment. */
function offsetOf(zone: string, at: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d{1,2}):?(\d{2})?/.exec(name);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
}

/** The next moment after `after` that the clock in `zone` reads `at` (HH:MM). */
export function nextDue(at: string, zone: string, after: Date): Date {
  const [hh, mm] = at.split(":").map(Number);
  for (let day = 0; day < 3; day++) {
    const probe = new Date(after.getTime() + day * 86_400_000);
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(probe).map((p) => [p.type, p.value]));
    const wall = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), hh, mm);
    // The offset at the moment itself (it can differ from now's across a clock change).
    let moment = wall - offsetOf(zone, new Date(wall)) * 60_000;
    moment = wall - offsetOf(zone, new Date(moment)) * 60_000;
    if (moment > after.getTime()) return new Date(moment);
  }
  return new Date(after.getTime() + 86_400_000);
}
