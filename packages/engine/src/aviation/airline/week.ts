/** What the aircraft of a model do in a week: the hours each route takes, what is free, and a
 *  timetable that shows it can be done. */
import { CHARTER_HOURS } from "./events.js";
import { HOURS, hoursOf } from "./economy.js";
import { countOf, lengthOf, type State } from "./game.js";
import { modelOf } from "./market.js";
import type { Place } from "./places.js";

export interface Task { to: string; from?: string;
  /** Return flights a week, and the hours one takes with its time on the ground. */
  flights: number; each: number }
/** A return flight, or a part of it when it goes over the end of the week: hours from Monday morning. */
export interface Trip { task: number; start: number; hours: number }
export interface Week { count: number; hours: number; used: number; free: number; tasks: Task[]; charter: number }

export function weekOf(home: Place, state: State, id: string): Week {
  const model = modelOf(id);
  const tasks = state.routes.filter((route) => route.model === id)
    .map((route): Task => ({ to: route.to, ...(route.from ? { from: route.from } : {}), flights: route.flights, each: hoursOf(model, lengthOf(home, route)) }))
    .sort((one, two) => two.flights * two.each - one.flights * one.each);
  const charter = state.events.filter((event) => event.kind === "charter" && event.model === id).length * CHARTER_HOURS;
  const count = countOf(state, id);
  const used = tasks.reduce((sum, { flights, each }) => sum + flights * each, 0) + charter;
  return { count, hours: HOURS * count, used, free: Math.max(0, HOURS * count - used), tasks, charter };
}

/** One way to fly it all, aircraft by aircraft: the flights of a route spread over the week, and the free
 *  time between them. A flight that doesn't fit in one week is finished by another aircraft. */
export function timetable({ count, tasks, charter }: Week): Trip[][] {
  const rows = Array.from({ length: count }, () => ({ left: HOURS, trips: [] as { task: number; hours: number; at: number }[] }));
  const all = tasks.flatMap(({ flights, each }, task) => Array.from({ length: flights }, (_, at) => ({ task, hours: each, at: (at + 0.5) / flights })))
    .concat(charter > 0 ? [{ task: -1, hours: charter, at: 1 }] : []).sort((one, two) => one.at - two.at);
  for (const trip of all) {
    let { hours } = trip;
    while (hours > 1e-6) {
      const row = rows.reduce((best, each) => (each.left > best.left ? each : best));
      const part = Math.min(hours, row.left);
      if (part <= 1e-6) break;
      row.trips.push({ ...trip, hours: part });
      row.left -= part;
      hours -= part;
    }
  }
  return rows.map(({ left, trips }) => {
    const gap = trips.length ? left / trips.length : 0;
    let start = 0;
    return trips.map(({ task, hours }) => { const trip = { task, start, hours }; start += hours + gap; return trip; });
  });
}
