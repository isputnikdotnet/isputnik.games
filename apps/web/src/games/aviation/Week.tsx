import { useMemo } from "react";
import { HOURS } from "@isputnik/games-engine/aviation/airline/economy";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { timetable, weekOf } from "@isputnik/games-engine/aviation/airline/week";
import { russian, t } from "./text";
import { cityName, fixed, whole } from "./words";

const COLOURS = ["#45b5c6", "#f2a33a", "#7fd6a8", "#b48cf0", "#f07c7c", "#8fb4ff", "#d9d26a", "#e58fc4"];
const colourOf = (task: number): string => (task < 0 ? "#8a98a3" : COLOURS[task % COLOURS.length]!);
/** So many aircraft are drawn; the others of a large fleet do the same. */
const DRAWN = 3;

/** The week of all aircraft of a model: which flights, how many hours, and what is free. */
export function WeekOf({ home, state, model, open }: { home: Place; state: State; model: string; open: boolean }) {
  const week = useMemo(() => weekOf(home, state, model), [home, state, model]);
  const rows = useMemo(() => timetable(week).slice(0, DRAWN), [week]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, at) => new Intl.DateTimeFormat(russian() ? "ru-RU" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2026, 0, 5 + at))), []);
  const name = (to: string, from?: string): string => (from ? `${cityName(from)} – ${cityName(to)}` : cityName(to));
  const more = week.tasks.map(({ to, from, each }) => ({ name: name(to, from), count: Math.floor(week.free / each + 1e-6) })).filter(({ count }) => count > 0).slice(0, 2);
  return (
    <details className="week" open={open}>
      <summary>{t("week.title")}<span>{t("week.used", { used: whole(week.used), all: whole(week.hours) })}</span></summary>
      {week.tasks.length > 0 && <>
        <div className="week-days" aria-hidden>{days.map((day) => <span key={day}>{day}</span>)}</div>
        {rows.map((trips, at) => (
          <div key={at} className="week-row" aria-hidden>{trips.map(({ task, start, hours }, trip) => <i key={trip} title={task < 0 ? t("week.charter") : name(week.tasks[task]!.to, week.tasks[task]!.from)} style={{ left: `${(start / HOURS) * 100}%`, width: `${(hours / HOURS) * 100}%`, background: colourOf(task) }} />)}</div>
        ))}
        {week.count > rows.length && <p className="hint">{t("week.others", { count: week.count - rows.length })}</p>}
        <ul>
          {week.tasks.map(({ to, from, flights, each }, at) => <li key={`${from ?? ""} ${to}`}><i style={{ background: colourOf(at) }} aria-hidden /><b>{name(to, from)}</b><span>{t("week.task", { flights, each: fixed(each, 1), all: whole(flights * each) })}</span></li>)}
          {week.charter > 0 && <li><i style={{ background: colourOf(-1) }} aria-hidden /><b>{t("week.charter")}</b><span>{t("week.hours", { all: whole(week.charter) })}</span></li>}
        </ul>
      </>}
      <p className="hint">{more.length ? t("week.free", { free: whole(week.free), cities: more.map(({ name: city, count }) => t("week.more", { city, count })).join(t("week.or")) }) : t(week.tasks.length ? "week.full" : "week.empty", { free: whole(week.free) })}</p>
      <p className="hint">{t("week.about")}</p>
    </details>
  );
}
