import { Briefcase, Check, Landmark, PenLine, PlaneTakeoff, type LucideIcon } from "lucide-react";
import { BEGIN_MONTHS, BUSINESS_SEATS, CONTRACT_KINDS, CONTRACT_LASTS, MISSED_MOST, MOST_CONTRACTS, OFFER_MONTHS, isFlown, type ContractKind, type Offered } from "@isputnik/games-engine/aviation/airline/contracts";
import { hasTimeFor } from "@isputnik/games-engine/aviation/airline/game";
import { distance, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { has } from "@isputnik/games-engine/aviation/airline/progress";
import { Forecast } from "./Forecast";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { dateGen, dateOf, sum } from "./airline-money";
import { t } from "./text";
import { cityName, countryName, tens, unit } from "./words";

const ICONS: Record<ContractKind, LucideIcon> = { region: PlaneTakeoff, business: Briefcase, official: Landmark };

/** Flights that somebody pays for every month. */
export function Contracts({ desk, onVisit }: { desk: Desk; onVisit: (to: Place) => void }) {
  const { home, state, act } = desk;
  const closed = CONTRACT_KINDS.find((kind) => !has(state, kind));
  const full = state.contracts.length >= MOST_CONTRACTS;
  return (
    <>
      <p className="hint">{t("contracts.about")}</p>
      <section className="group">
        <h2>{t("contracts.yours")}</h2>
        {state.contracts.length === 0 && <p className="hint">{t("contracts.none")}</p>}
        <div className="planes">
          {state.contracts.map((each) => {
            const flown = isFlown(each, state.routes);
            const late = state.month - each.since >= BEGIN_MONTHS;
            return (
              <Contract key={each.place} home={home} each={each} lasts={t("contracts.ends", { date: dateOf(each.until) })}>
                <p className={flown ? "hint up" : late ? "hint down" : "hint"}>{flown ? t("contracts.flown") : late && each.missed > 0 ? t("contracts.missed", { count: each.missed, most: MISSED_MOST }) : t("contracts.wait", { date: dateOf(each.since + BEGIN_MONTHS) })}</p>
                {!flown && !hasTimeFor(home, state, each) && <p className="check warning">{t("contracts.noTime")}</p>}
                <div className="go"><button type="button" className={flown ? "plain bordered" : "save"} onClick={() => onVisit(placeOf(each.place)!)}>{t(state.routes.some(({ to }) => to === each.place) ? "contracts.see" : "contracts.open")}</button></div>
              </Contract>
            );
          })}
        </div>
        {state.finished > 0 && <p className="hint">{t("contracts.finished", { count: state.finished })}</p>}
      </section>
      <section className="group">
        <h2>{t("contracts.offers")}</h2>
        {full && <p className="hint">{t("contracts.full", { count: MOST_CONTRACTS })}</p>}
        {!full && state.tenders.length === 0 && has(state, "region") && <p className="hint">{t("contracts.noOffers", { count: OFFER_MONTHS })}</p>}
        <div className="planes">
          {state.tenders.map((each) => (
            <Contract key={each.place} home={home} each={each} lasts={`${t("contracts.lasts")}: ${t("contracts.months", { count: CONTRACT_LASTS[each.kind] })}`}>
              <p className="hint">{t(each.kind === "region" && placeOf(each.place)!.country !== home.country ? "contracts.text.regionAbroad" : `contracts.text.${each.kind}`, { seats: BUSINESS_SEATS })} {isFlown(each, state.routes) ? <b className="up"><Check aria-hidden />{t("contracts.already")}</b> : t("contracts.begin", { count: BEGIN_MONTHS })} {t("contracts.until", { date: dateGen(each.until) })}</p>
              <Forecast desk={desk} to={placeOf(each.place)!} need={{ flights: each.flights, business: each.kind === "business" }} paid={{ sum: each.sum, months: CONTRACT_LASTS[each.kind], flown: state.routes.some(({ to, from }) => to === each.place && !from) }} />
              <div className="go">
                <button type="button" className="plain bordered" onClick={() => onVisit(placeOf(each.place)!)}>{t("contracts.see")}</button>
                <button type="button" className="save" disabled={full} onClick={() => act({ do: "sign", place: each.place })}><PenLine aria-hidden />{t("contracts.sign")}</button>
              </div>
            </Contract>
          ))}
        </div>
        {closed && <Locked desk={desk} step={closed} named />}
      </section>
    </>
  );
}

function Contract({ home, each, lasts, children }: { home: Place; each: Offered; lasts: string; children: React.ReactNode }) {
  const Icon = ICONS[each.kind];
  const to = placeOf(each.place)!;
  return (
    <section className="card contract">
      <h3><Icon aria-hidden />{cityName(to.id)}</h3>
      <p className="hint">{t(`contracts.name.${each.kind}`)}. {countryName(to.country)}, {unit("km", tens(distance(home, to)))}</p>
      <dl className="facts">
        <div><dt>{t("contracts.pays")}</dt><dd className="up">{sum(each.sum)}</dd></div>
        <div><dt>{t("contracts.flights")}</dt><dd>{each.flights}</dd></div>
      </dl>
      <p className="hint">{lasts}</p>
      {children}
    </section>
  );
}
