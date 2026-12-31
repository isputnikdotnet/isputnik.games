import { Check, Factory, FlaskConical, HandCoins, Lock, Pencil, Rocket, Wallet } from "lucide-react";
import { INVESTORS, factoryCost, offerOf } from "@isputnik/games-engine/aviation/airline/factory";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import { COMPANY, NEW_WAY } from "@isputnik/games-engine/aviation/airline/makers";
import { INVESTED, costOfStep, has, shareWorth, stepBar, stepOf, type Step, type StepId } from "@isputnik/games-engine/aviation/airline/progress";
import { aviationHref, follow } from "../../router";
import { leaveFrom } from "./return-to";
import { dateOf, sum } from "./airline-money";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { stepTitle } from "./progress-words";
import { t } from "./text";

/** The new company: the airline puts money into it step by step, and may build a factory with it. */
export function Makers({ desk, onFactory }: { desk: Desk; onFactory: () => void }) {
  const { state, designs, act, onStep } = desk;
  const joined = has(state, "company");
  return (
    <div className="split even">
      <div>
        <section className="card company">
          <h2><Rocket aria-hidden />{COMPANY}</h2>
          <p>{t("makers.about", { company: COMPANY })}</p>
          <dl className="facts">
            <div><dt>{t("makers.burns")}</dt><dd className="up">{t("makers.fewer", { percent: Math.round((1 - NEW_WAY.fuel) * 100) })}</dd></div>
            <div><dt>{t("makers.building")}</dt><dd className="up">{t("makers.fewer", { percent: Math.round((1 - NEW_WAY.unit) * 100) })}</dd></div>
            <div><dt>{t("makers.drawing")}</dt><dd className="up">{t("makers.fewer", { percent: Math.round((1 - NEW_WAY.work) * 100) })}</dd></div>
          </dl>
          {joined && <p>{t("makers.worth", { sum: sum(shareWorth(state)) })}</p>}
          <p className="hint">{t("makers.grows")}</p>
        </section>
        <h2>{t("makers.invest")}</h2>
        <p className="hint">{t("makers.investHint")}</p>
        <ol className="invest">{INVESTED.map((id) => <Investment key={id} state={state} step={stepOf(id)!} onInvest={() => act({ do: "progress", step: id })} onStep={onStep} />)}</ol>
      </div>
      <div>
        {state.factory
          ? <section className="card deal"><h2><Factory aria-hidden />{t("factory.yours")}</h2><p>{t("factory.yoursHint")}</p><div className="go"><button type="button" className="save" onClick={onFactory}>{t("factory.open")}</button></div></section>
          : <Offer desk={desk} onFactory={onFactory} />}
        <section className="card deal">
          <h2><Pencil aria-hidden />{t("aircraftDesigner")}</h2>
          <p>{t("makers.designer")}</p>
          {designs.length > 0 && <p className="hint">{t("makers.drawn", { count: designs.length })}</p>}
          <div className="go"><a className="plain bordered" href={aviationHref(true)} onClick={(event) => { leaveFrom("makers"); follow(event, aviationHref(true)); }}><Pencil aria-hidden />{t("makers.draw")}</a></div>
        </section>
      </div>
    </div>
  );
}

/** Money for a factory: from investors, or from the bank account. */
function Offer({ desk: { state, act, onStep }, onFactory }: { desk: Desk; onFactory: () => void }) {
  const cost = factoryCost(state);
  const { given, owed } = offerOf(state);
  const open = has(state, "company");
  const take = (investors: boolean): void => { if (act({ do: "factory", investors })) onFactory(); };
  return (
    <section className="card deal">
      <h2><Factory aria-hidden />{t("factory.build")}</h2>
      <p>{t("factory.about", { company: COMPANY })}</p>
      {!open && <Locked step="company" onSee={onStep} />}
      <div className="money">
        <div>
          <h3><HandCoins aria-hidden />{t("factory.investors")}</h3>
          <p>{t("factory.give", { sum: sum(given), rest: sum(given - cost) })}</p>
          <p className="hint">{t("factory.take", { percent: Math.round(INVESTORS * 100), sum: sum(owed) })}</p>
          <button type="button" className="save" disabled={!open} onClick={() => take(true)}>{t("factory.accept")}</button>
        </div>
        <div>
          <h3><Wallet aria-hidden />{t("factory.alone")}</h3>
          <p>{t("factory.costs", { sum: sum(cost) })}</p>
          <p className="hint">{t("factory.keep")}</p>
          <button type="button" className="plain bordered" disabled={!open || state.cash < cost} onClick={() => take(false)}>{t("factory.pay", { sum: sum(cost) })}</button>
        </div>
      </div>
    </section>
  );
}

/** One more sum for the company, and what it opens. */
function Investment({ state, step, onInvest, onStep }: { state: State; step: Step; onInvest: () => void; onStep: (step: StepId) => void }) {
  const { id, points, months } = step;
  const bar = stepBar(state, step);
  const working = state.research?.step === id;
  return (
    <li className={bar === "already" ? "is-met" : undefined}>
      {bar === "already" ? <Check aria-hidden /> : working ? <FlaskConical aria-hidden /> : bar ? <Lock aria-hidden /> : <Rocket aria-hidden />}
      <div>
        <b>{stepTitle(id)}</b>
        <small>{working ? t("progress.state.working", { date: dateOf(state.research!.until) }) : bar === "already" ? t("makers.invested") : [t("progress.points", { count: points }), sum(costOfStep(state, step)), months && t("progress.time", { count: months })].filter(Boolean).join(", ")}</small>
      </div>
      {bar === null ? <button type="button" className="save" onClick={onInvest}>{t("makers.put", { sum: sum(costOfStep(state, step)) })}</button>
        : bar !== "already" && !working && <button type="button" className="link" onClick={() => onStep(id)}>{t("progress.needs")}</button>}
    </li>
  );
}
