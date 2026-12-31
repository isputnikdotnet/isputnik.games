import { useState } from "react";
import { Check, Factory, HandCoins, Landmark, Lightbulb, Lock, Rocket, Wallet } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { BUILDING, INVESTORS, companyName, offerOf, type Factory as Company } from "@isputnik/games-engine/aviation/airline/factory";
import { NEW_WAY, helpIn } from "@isputnik/games-engine/aviation/airline/makers";
import { SMALL_SEATS, has } from "@isputnik/games-engine/aviation/airline/progress";
import { IDEAS, PIECES, POWER_KINDS, WINDOWS } from "@isputnik/games-engine/aviation/design/pieces";
import { dateOf, sum } from "./airline-money";
import { IDEA_ICONS, PIECE_ICONS, POWER_ICONS } from "./factory-words";
import { PaintedAircraft } from "./Hangar";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { t } from "./text";

/** The airline's own aircraft company: founding it, and what it can do by now. */
export function Makers({ desk, name, paint, onFactory }: { desk: Desk; name: string; paint: Airline["paint"]; onFactory: () => void }) {
  const { state } = desk;
  return (
    <div className="split even">
      <div>{state.factory ? <Yours desk={desk} company={state.factory} airline={name} onFactory={onFactory} /> : <Found desk={desk} onFactory={onFactory} />}</div>
      <div>
        {!state.factory && <div className="look-view"><PaintedAircraft name={name} paint={paint} /></div>}
        <section className="card deal">
          <h2><Lightbulb aria-hidden />{t(state.factory ? "makers.know" : "makers.why")}</h2>
          {state.factory ? <Known company={state.factory} /> : (
            <ul className="reasons">
              <li>{t("makers.reason.fuel", { percent: Math.round((1 - NEW_WAY.fuel) * 100) })}</li>
              <li>{t("makers.reason.price", { percent: Math.round((1 - NEW_WAY.unit) * 100) })}</li>
              <li>{t("makers.reason.sell")}</li>
              <li>{t("makers.reason.help", { percent: Math.round(helpIn(desk.home.country) * 100) })}</li>
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** The company gets a name, and money for its factory. */
function Found({ desk, onFactory }: { desk: Desk; onFactory: () => void }) {
  const { home, state, act } = desk;
  const [title, setTitle] = useState("");
  const { cost, grant, rest, given, owed } = offerOf(state, home.country);
  const open = has(state, "company");
  const name = companyName(title);
  const take = (investors: boolean): void => { if (act({ do: "factory", investors, name })) onFactory(); };
  return (
    <section className="card deal">
      <h2><Rocket aria-hidden />{t("makers.found")}</h2>
      <p>{t("makers.foundAbout", { count: BUILDING })}</p>
      {!open && <Locked desk={desk} step="company" />}
      <label className="field"><span>{t("makers.nameIt")}</span><input type="text" value={title} maxLength={20} disabled={!open} placeholder={t("makers.example")} onChange={(event) => setTitle(event.target.value)} /></label>
      <p className="grant"><Landmark aria-hidden /><span><b>{t(rest > 0 ? "makers.grant" : "makers.grantAll", { sum: sum(grant) })}</b> {t("makers.grantWhy", { cost: sum(cost) })}</span></p>
      <h3>{t(rest > 0 ? "makers.restAsk" : "makers.moreAsk")}</h3>
      <div className="money">
        <div>
          <h3><HandCoins aria-hidden />{t("factory.investors")}</h3>
          <p>{t(rest > 0 ? "factory.give" : "factory.giveMore", { sum: sum(given), rest: sum(given - rest) })}</p>
          <p className="hint">{t("factory.take", { percent: Math.round(INVESTORS * 100), sum: sum(owed) })}</p>
          <button type="button" className="save" disabled={!open || !name} onClick={() => take(true)}>{t("factory.accept")}</button>
        </div>
        <div>
          <h3><Wallet aria-hidden />{t("factory.alone")}</h3>
          <p>{rest > 0 ? t("factory.costs", { sum: sum(rest) }) : t("factory.noNeed")}</p>
          <p className="hint">{t("factory.keep")}</p>
          <button type="button" className="plain bordered" disabled={!open || !name || state.cash < rest} onClick={() => take(false)}>{rest > 0 ? t("factory.pay", { sum: sum(rest) }) : t("factory.begin")}</button>
        </div>
      </div>
      {open && !name && <p className="hint">{t("makers.nameFirst")}</p>}
    </section>
  );
}

function Yours({ desk, company, airline, onFactory }: { desk: Desk; company: Company; airline: string; onFactory: () => void }) {
  const { state } = desk;
  const waits = state.month < company.ready;
  const open = has(state, "future");
  return (
    <>
      <section className="card company">
        <h2><Rocket aria-hidden />{company.name || airline}</h2>
        <p>{waits ? t("factory.rising", { date: dateOf(company.ready) }) : state.lines.length ? t("makers.finished", { count: state.lines.length }) : t("makers.finishedNone")}</p>
        <div className="go"><button type="button" className="save" onClick={onFactory}><Factory aria-hidden />{t("factory.open")}</button></div>
      </section>
      <h2>{t("makers.can")}</h2>
      <p className="hint">{t("makers.canHint")}</p>
      <ol className="invest">
        <li className="is-met"><Check aria-hidden /><div><b>{t("makers.kind.small", { seats: SMALL_SEATS })}</b><small>{t("makers.now")}</small></div></li>
        {(["sizes", "shapes", "engines", "draw"] as const).map((id) => (
          <li key={id} className={open ? "is-met" : undefined}>
            {open ? <Check aria-hidden /> : <Lock aria-hidden />}
            <div><b>{t(`makers.kind.${id}`)}</b><small>{t(open ? "makers.now" : "newAircraft.afterFirst")}</small></div>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Parts and inventions that are the company's own by now, and those that it could still have. */
function Known({ company: { own, known, engines } }: { company: Company }) {
  const none = !own.length && !known.length;
  return (
    <>
      <p className="hint">{t(none ? "makers.knowNone" : "makers.knowHint")}</p>
      <ul className="knows">
        {PIECES.map((piece) => { const Icon = PIECE_ICONS[piece]; return <li key={piece} className={own.includes(piece) ? "is-met" : undefined}><Icon aria-hidden />{t(`factory.piece.${piece}`)}</li>; })}
        {POWER_KINDS.filter((id) => engines.includes(id)).map((id) => { const Icon = POWER_ICONS[id]; return <li key={id} className="is-met"><Icon aria-hidden />{t(`engineKind.${id}.title`)}</li>; })}
        {WINDOWS.filter((id) => known.includes(id)).map((id) => <li key={id} className="is-met"><i className={`pane is-${id}`} />{t(`makers.glass.${id}`)}</li>)}
        {IDEAS.map((id) => { const Icon = IDEA_ICONS[id]; return <li key={id} className={known.includes(id) ? "is-met" : undefined}><Icon aria-hidden />{t(`newAircraft.ideas.${id}.title`)}</li>; })}
      </ul>
    </>
  );
}
