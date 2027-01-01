import { useMemo } from "react";
import { OPENING } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { leaseOf } from "@isputnik/games-engine/aviation/airline/makers";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { prospectOf, type Need, type Prospect } from "@isputnik/games-engine/aviation/airline/prospect";
import type { Desk } from "./Headquarters";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, dollars, tens, whole } from "./words";

/** What a contract adds to a route: its money each month, and for how long. */
export interface Paid { sum: number; months: number; /** The route is flown already, so nothing is paid to open it. */ flown: boolean }

/** What flying there could bring, before the player decides: money, passengers and other airlines. */
export function Forecast({ desk: { home, state }, to, from = home, need, paid, onUse }: { desk: Pick<Desk, "home" | "state">; to: Place; from?: Place; need?: Need; paid?: Paid; onUse?: (plan: Prospect) => void }) {
  const { flights, business, model: only } = need ?? {};
  const plan = useMemo(() => prospectOf(home, state, to, from, { flights, business, model: only }), [home, state, to, from, flights, business, only]);
  if (!plan) return <p className="check warning">{t("forecast.none")}</p>;
  const { profit, first, early, passengers, load, share, market, rents, others } = plan;
  const model = modelOf(plan.model);
  const extra = paid?.sum ?? 0;
  const month = profit + extra;
  const back = month > 0 ? Math.ceil((OPENING + early) / month) : null;
  return (
    <section className="forecast" aria-label={t("forecast.title")}>
      <h3>{t("forecast.title")}</h3>
      <p className="hint">{t("forecast.plan", { count: plan.flights, model: model.name, ticket: dollars(market.fare * plan.price) })}</p>
      {rents > 0 && <p className="hint down">{t("forecast.rents", { count: rents, model: model.name, sum: sum(rents * leaseOf(state, plan.model)) })}</p>}
      <dl className="figures">
        {paid && <><div><dt>{t("forecast.flights")}</dt><dd className={tone(profit)}>{gain(profit)}</dd></div><div><dt>{t("forecast.contract")}</dt><dd className="up">{gain(extra)}</dd></div></>}
        <div className="sum"><dt>{t("forecast.month")}<small>{t("forecast.known")}</small></dt><dd className={tone(month)}>{gain(month)}</dd></div>
        {paid
          ? <div><dt>{t("forecast.whole", { count: paid.months })}</dt><dd className={tone(month * paid.months - (paid.flown ? 0 : early + OPENING))}>{gain(month * paid.months - (paid.flown ? 0 : early + OPENING))}</dd></div>
          : <><div><dt>{t("route.firstMonth")}</dt><dd className={tone(first)}>{gain(first)}</dd></div><div><dt>{t("forecast.back", { sum: sum(OPENING) })}</dt><dd>{back === null ? t("forecast.never") : t("forecast.months", { count: back })}</dd></div></>}
        <div><dt>{t("forecast.people")}<small>{t("forecast.share", { percent: Math.round(share * 100), filled: Math.round(load * 100) })}</small></dt><dd>{tens(passengers)}</dd></div>
        <div><dt>{t("forecast.others")}</dt><dd>{market.rivals < 0.5 ? t("forecast.nobody") : t("forecast.weekly", { count: Math.round(market.rivals), flights: whole(market.rivals) })}</dd></div>
      </dl>
      {others.length > 0 && <p className="hint">{t("forecast.later", { names: others.slice(0, 3).join(", ") })}</p>}
      {onUse && rents === 0 && <button type="button" className="plain bordered" onClick={() => onUse(plan)}>{t("forecast.use")}</button>}
      <p className="hint">{t("forecast.about", { city: cityName(to.id) })}</p>
    </section>
  );
}
