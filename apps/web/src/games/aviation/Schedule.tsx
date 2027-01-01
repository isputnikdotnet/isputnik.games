import { useMemo } from "react";
import { ArrowLeft, Minus, Plus, Swords } from "lucide-react";
import { worldNow } from "@isputnik/games-engine/aviation/airline/events";
import { OPENING, barred, basesOf, isBack, most, rentOf, resultOf, routeTo, startOf, type Route } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { PLACES, mayFly, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { prospectOf } from "@isputnik/games-engine/aviation/airline/prospect";
import { weekOf } from "@isputnik/games-engine/aviation/airline/week";
import type { Desk } from "./Headquarters";
import { WeekOf } from "./Week";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, dollars, tens, whole } from "./words";

/** So many ideas for the free time are shown. */
const IDEAS = 3;

/** All flights of the aircraft of a model: their week, what each route makes, and what else they could fly. */
export function Schedule({ desk, model: id, onBack, onVisit }: { desk: Desk; model: string; onBack: () => void; onVisit: (to: Place, from?: Place) => void }) {
  const { home, state, act } = desk;
  const model = modelOf(id);
  const week = useMemo(() => weekOf(home, state, id), [home, state, id]);
  const rows = state.routes.filter((route) => route.model === id).map((route) => {
    const from = startOf(home, route);
    const to = placeOf(route.to)!;
    const made = resultOf(home, state, route);
    return { route, from, to, made, left: made.profit / 1e6 - rentOf(home, state, route), limit: most(home, state, to, id, from), fare: worldNow(home, state, to, from).fare * route.price };
  }).sort((one, two) => two.left - one.left);
  const ideas = useMemo(() => basesOf(state).map((city) => placeOf(city)!).flatMap((from) =>
    PLACES.filter((to) => !isBack(home, state, from.id, to.id) && !routeTo(home, state, to, from) && mayFly(home.country, to.country) && !barred(home, to, id, from) && most(home, state, to, id, from) > 0)
      .flatMap((to) => { const plan = prospectOf(home, state, to, from, { model: id }); return plan && plan.profit > 0 ? [{ to, from, plan }] : []; }))
    .sort((one, two) => two.plan.profit - one.plan.profit).slice(0, IDEAS), [home, state, id]);
  const set = (route: Route, flights: number): void => { act({ do: "plan", to: route.to, ...(route.from ? { from: route.from } : {}), model: id, flights, price: route.price }); };
  const total = rows.reduce((all, { left }) => all + left, 0);
  const people = rows.reduce((all, { made }) => all + made.passengers, 0);
  return (
    <div className="schedule">
      <button type="button" className="plain back" onClick={onBack}><ArrowLeft aria-hidden />{t("schedule.back")}</button>
      <h2 className="big">{t("schedule.title", { count: week.count, model: model.name })}</h2>
      <dl className="facts">
        <div><dt>{t("schedule.makes")}</dt><dd className={tone(total)}>{gain(total)}</dd></div>
        <div><dt>{t("forecast.people")}</dt><dd>{tens(people)}</dd></div>
        <div><dt>{t("schedule.used")}</dt><dd>{week.hours ? Math.round((week.used / week.hours) * 100) : 0}%</dd></div>
        <div><dt>{t("schedule.free")}</dt><dd>{whole(week.free)}</dd></div>
      </dl>
      <WeekOf home={home} state={state} model={id} open />
      <h2>{t("schedule.routes")}</h2>
      {rows.length === 0 && <p className="hint">{t("schedule.none")}</p>}
      <ul className="plan-rows">
        {rows.map(({ route, from, to, made, left, limit, fare }) => {
          const name = `${cityName(from.id)} – ${cityName(to.id)}`;
          return (
            <li key={`${from.id} ${to.id}`}>
              <div className="of-route"><button type="button" className="link" onClick={() => onVisit(to, from)}>{name}</button><small>{t("schedule.line", { people: tens(made.passengers), percent: Math.round(made.load * 100), ticket: dollars(fare) })}{route.foe && <span className="foe"><Swords aria-hidden />{route.foe.rival}</span>}</small></div>
              <div className="per-week" role="group" aria-label={t("schedule.change", { city: name })}>
                <button type="button" className="plain bordered square" aria-label={t("schedule.fewer", { city: name })} disabled={route.flights <= 1} onClick={() => set(route, route.flights - 1)}><Minus aria-hidden /></button>
                <span aria-live="polite"><b>{route.flights}</b><small>{t("schedule.weekly")}</small></span>
                <button type="button" className="plain bordered square" aria-label={t("schedule.more", { city: name })} disabled={route.flights >= limit} onClick={() => set(route, route.flights + 1)}><Plus aria-hidden /></button>
              </div>
              <b className={`earns ${tone(left)}`}>{gain(left)}</b>
            </li>
          );
        })}
      </ul>
      {rows.length > 0 && <p className="hint">{t("routes.after")}</p>}
      <h2>{t("schedule.add")}</h2>
      {ideas.length === 0 ? <p className="hint">{t("schedule.noIdeas")}</p> : (
        <ul className="plan-rows">
          {ideas.map(({ to, from, plan }) => (
            <li key={`${from.id} ${to.id}`}>
              <div className="of-route"><button type="button" className="link" onClick={() => onVisit(to, from)}>{cityName(from.id)} – {cityName(to.id)}</button><small>{t("schedule.idea", { flights: plan.flights, people: tens(plan.passengers), others: whole(plan.market.rivals) })}</small></div>
              <button type="button" className="plain bordered" disabled={state.cash < OPENING} onClick={() => act({ do: "plan", to: to.id, ...(from === home ? {} : { from: from.id }), model: id, flights: plan.flights, price: plan.price })}>{t("route.openFor", { sum: sum(OPENING) })}</button>
              <b className={`earns ${tone(plan.profit)}`}>{gain(plan.profit)}</b>
            </li>
          ))}
        </ul>
      )}
      {ideas.length > 0 && <p className="hint">{t("schedule.ideasAbout")}</p>}
    </div>
  );
}
