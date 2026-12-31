import { useState } from "react";
import { AlertTriangle, Pencil, Rocket } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { GOES_ON, type State } from "@isputnik/games-engine/aviation/airline/game";
import { TODAY, yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { makingIn } from "@isputnik/games-engine/aviation/airline/world";
import { modelOf, soldNow } from "@isputnik/games-engine/aviation/airline/market";
import { builtOf, MOST_PART, PARTS, SOLD, START, STEP, costFor, discount, fortuneOf, lineNow, getsOf, makerWorth, makersNow, isKnown, marginOf, partOf, payout, spentOn, stakeWorth, study, type Project, type Study } from "@isputnik/games-engine/aviation/airline/makers";
import { BRIEFS } from "@isputnik/games-engine/aviation/design/briefs";
import { dateOf, sum } from "./airline-money";
import { airlineOf } from "./Briefs";
import type { Desk } from "./Headquarters";
import { SideView } from "./SideView";
import { countryName, tens, whole, fixed, unit } from "./words";
import { t } from "./text";
import { aviationHref, follow } from "../../router";


/** Parts of the makers, and an aircraft of the airline's own. */
export function Makers({ desk, paint, onFleet }: { desk: Desk; paint: Airline["paint"]; onFleet: () => void }) {
  const { home, state, act } = desk;
  const makers = [...new Set([...state.stakes.map(({ maker }) => maker), ...makersNow(state)])];
  return (
    <div className="split even">
      <div>
      <h2>{t("makers.own")}</h2>
      {state.lines.map((line) => {
        const { sold, income } = lineNow(state, line, home.country);
        return (
          <section key={line.model} className="card">
            <h3>{modelOf(line.model).name}</h3>
            <SideView model={modelOf(line.model)} paint={paint} />
            <dl className="facts">
              <div><dt>{t("makers.sold")}</dt><dd>{whole(Math.floor(line.sold))}</dd></div>
              <div><dt>{t("makers.thisMonth")}</dt><dd>{whole(Math.round(sold))}</dd></div>
              <div><dt>{t("makers.earns", { percent: fixed(getsOf(line.part), line.part % 2) })}</dt><dd>{sum(income)}</dd></div>
            </dl>
            <p className="hint">{t("makers.youPay", { sum: sum(line.unit), price: sum(modelOf(line.model).price) })}</p>
            <div className="go"><button type="button" className="plain bordered" onClick={onFleet}>{t("makers.rentBuy")}</button></div>
          </section>
        );
      })}
      {state.project ? <Building state={state} project={state.project} paint={paint} onStop={() => act({ do: "giveUp" })} onRest={(on) => act({ do: "pause", on })} /> : makingIn(home.country) ? <Choose desk={desk} paint={paint} /> : <p className="hint">{t("makers.notHere", { country: countryName(home.country) })}</p>}

      </div>
      <div>
      <h2>{t("makers.part")}</h2>
      <p className="hint">{t("makers.partHint")}</p>
      {makers.map((maker) => {
        const part = partOf(state, maker);
        const { worth, lean } = fortuneOf(state.seed, maker, state.month);
        const step = (makerWorth(state, maker) * STEP) / 100;
        const models = soldNow(state).filter((model) => model.maker === maker);
        const stake = state.stakes.find((each) => each.maker === maker);
        return (
          <section key={maker} className="card">
            <h3>{maker}</h3>
            <p className="hint">{models.length ? t("makers.builds", { number: models.length, seats: spread(models.map(({ seats }) => seats)) }) : t("makers.notListed")} {t("makers.worth", { sum: sum(makerWorth(state, maker)) })} <b className={worth >= 1 ? "up" : "down"}>{t(worth >= 1 ? "makers.moreThan" : "makers.lessThan", { percent: Math.round(Math.abs(worth - 1) * 100) })}</b></p>
            {lean && <p className="hint down">{t("makers.lean")}</p>}
            {stake && (
              <dl className="facts">
                <div><dt>{t("makers.youOwn")}</dt><dd>{part}%</dd></div>
                <div><dt>{t("makers.worthNow")}</dt><dd>{sum(stakeWorth(state, stake))}</dd></div>
                <div><dt>{t("makers.pays")}</dt><dd>{sum(payout(state, stake))}</dd></div>
              </dl>
            )}
            {stake && models[0] && <p className="hint">{t("makers.cheaper", { percent: Math.round(discount(state, models[0]) * 100) })}</p>}
            <div className="go">
              {stake && <button type="button" className="plain bordered" onClick={() => act({ do: "share", maker, how: "sell" })}>{t("makers.sell", { percent: STEP, sum: sum(step * SOLD) })}</button>}
              {part < MOST_PART ? <button type="button" className="save" disabled={state.cash < step} onClick={() => act({ do: "share", maker, how: "buy" })}>{t("makers.buy", { percent: STEP, sum: sum(step) })}</button> : <span className="hint">{t("makers.most", { percent: MOST_PART })}</span>}
            </div>
          </section>
        );
      })}
      </div>
    </div>
  );
}

const spread = (seats: number[]): string => { const [low, high] = [Math.min(...seats), Math.max(...seats)]; return low === high ? `${low}` : `${low}–${high}`; };

function Building({ state, project, paint, onStop, onRest }: { state: State; project: Project; paint: Airline["paint"]; onStop: () => void; onRest: (on: boolean) => void }) {
  const [stopping, setStopping] = useState(false);
  const done = builtOf(state, project);
  const needs = project.monthly * GOES_ON;
  const left = project.until - state.month;
  const model = modelOf(project.model);
  return (
    <section className="card">
      <h3>{model.name}</h3>
      <SideView model={model} paint={paint} />
      <div className="use"><i style={{ width: `${done * 100}%` }} /></div>
      {project.paused && <p className="check warning">{t("makers.resting", { sum: sum(needs) })}</p>}
      <p className="hint">{!project.paused && t(project.tested ? "makers.ready" : "makers.readyIf", { date: dateOf(project.until) })} {t("makers.paid", { paid: sum(spentOn(state, project)), left: sum(project.monthly * left), monthly: sum(project.monthly) })}</p>
      {stopping
        ? <div className="go"><span>{t("makers.stopAsk")}</span><button type="button" className="plain" onClick={() => setStopping(false)}>{t("keepIt")}</button><button type="button" className="danger" onClick={onStop}>{t("makers.stop")}</button></div>
        : <div className="go"><button type="button" className="plain bordered" onClick={() => setStopping(true)}>{t("makers.stopIt")}</button>
          {project.paused ? <button type="button" className="save" disabled={state.cash < needs} onClick={() => onRest(false)}>{t("makers.goOn")}</button> : <button type="button" className="plain bordered" onClick={() => onRest(true)}>{t("makers.rest")}</button>}</div>}
    </section>
  );
}

function Choose({ desk: { home, state, designs: all, act }, paint }: { desk: Desk; paint: Airline["paint"] }) {
  const year = yearNow(state);
  // One with the parts of a later year has to wait.
  const saved = all.filter(({ design }) => isKnown(design, year));
  const [id, setId] = useState<string | null>(null);
  const [part, setPart] = useState<number>(PARTS[0]);
  const chosen = saved.find((item) => item.id === id) ?? null;
  const made = chosen ? study(chosen.design, home.country, year) : null;
  return (
    <>
      <p className="hint">{t("makers.drawHint")}{year < TODAY && ` ${t("makers.ofYear", { year })}`}</p>
      {saved.length < all.length && <p className="hint">{t("makers.tooNew", { count: all.length - saved.length })}</p>}
      <div className="go"><a className="plain bordered" href={aviationHref(true)} onClick={(event) => follow(event, aviationHref(true))}><Pencil aria-hidden />{saved.length ? t("makers.drawAnother") : t("makers.draw")}</a></div>
      {saved.length > 0 && (
        <label className="field"><span>{t("makers.saved")}</span>
          <select value={id ?? ""} onChange={(event) => setId(event.target.value || null)}>
            <option value="">{t("makers.choose")}</option>
            {saved.map((item) => <option key={item.id} value={item.id}>{item.design.name}{item.design.year ? ` (${item.design.year})` : ""}</option>)}
          </select>
        </label>
      )}
      {typeof made === "string" && <p className="check warning">{t(`unfit.${made}`)}</p>}
      {chosen && made && typeof made !== "string" && <Plan state={state} made={made} part={part} paint={paint} onPart={setPart} onStart={() => act({ do: "develop", design: chosen.design, part })} />}
    </>
  );
}

function Plan({ state, made, part, paint, onPart, onStart }: { state: State; made: Study; part: number; paint: Airline["paint"]; onPart: (part: number) => void; onStart: () => void }) {
  const { model, months, better, rate, briefs, risky, unit: own } = made;
  const cost = costFor(made);
  const all = (cost * part) / 100;
  const first = all * START;
  const monthly = (all - first) / months;
  const last = state.history.slice(-12);
  const earns = last.length ? last.reduce((total, { profit }) => total + profit, 0) / last.length : 0;
  const short = state.cash - first + (earns - monthly) * months < 0;
  // Years of sales until the money is back; it sells slowly in the first.
  const each = marginOf(made) * getsOf(1);
  const back = Math.round(Math.max(0, cost - made.state * each) / (rate * each) / 12 + 0.5);
  const seat = Math.round(Math.abs(1 - 1 / better) * 100);
  const already = state.lines.some((line) => line.model === model.id);
  return (
    <section className="card">
      <h3>{model.name}</h3>
      <SideView model={model} paint={paint} />
      <dl className="facts">
        <div><dt>{t("seats")}</dt><dd>{model.seats}</dd></div>
        <div><dt>{t("fact.flies")}</dt><dd>{unit("km", tens(model.range))}</dd></div>
        <div><dt>{t("fact.runway")}</dt><dd>{unit("m", tens(model.runway))}</dd></div>
        <div><dt>{t("fact.fuel")}</dt><dd>{unit("L", fixed(model.fuel, 1))}</dd></div>
        <div><dt>{t("plan.yourPrice")}</dt><dd>{sum(own)}</dd></div>
        <div><dt>{t("plan.othersPay")}</dt><dd>{sum(model.price)}</dd></div>
      </dl>
      <p className="hint">{seat === 0 ? t("plan.same") : <>{t("plan.seatCosts")} <b className={better > 1 ? "up" : "down"}>{t(better > 1 ? "plan.less" : "plan.more", { percent: seat })}</b></>} {rate < 1 ? t("plan.buyFew") : t("plan.buy", { number: Math.round(rate) })}</p>
      {briefs.length > 0 && <p className="hint up">{t("plan.briefs", { names: BRIEFS.filter((brief) => briefs.includes(brief.id)).map(airlineOf).join(", "), number: made.first })}</p>}
      {made.helped > 0 && <p className="hint up">{t(made.state ? "plan.state" : "plan.helped", { percent: Math.round(made.helped * 100), number: made.state })}</p>}
      <p>{t("plan.part")}</p>
      <div className="kinds parts-of" role="group" aria-label={t("plan.part")}>
        {PARTS.map((each) => <button key={each} type="button" aria-pressed={part === each} onClick={() => onPart(each)}>{each}%</button>)}
      </div>
      <dl className="figures">
        <div><dt>{t("plan.now")}</dt><dd>{sum(first)}</dd></div>
        <div><dt>{t("plan.monthly", { count: months })}</dt><dd>{sum(monthly)}</dd></div>
        <div className="sum"><dt>{t("plan.later")}</dt><dd className="up">{t("plan.about", { sum: sum((rate * marginOf(made) * getsOf(part)) / 100) })}</dd></div>
      </dl>
      <p className={back > 7 ? "hint down" : "hint"}>{back > 15 ? t("plan.never") : t("plan.back", { count: back })}{back > 5 && ` ${t("plan.tip")}`}</p>
      <p className="hint">{t(risky ? "plan.risky" : "plan.mayTake")}</p>
      {short && <p className="check warning"><AlertTriangle aria-hidden /> {t("plan.short")}</p>}
      <div className="go"><button type="button" className="save" disabled={state.cash < first || already} onClick={onStart}><Rocket aria-hidden />{already ? t("plan.already") : t("plan.build", { sum: sum(first) })}</button></div>
    </section>
  );
}
