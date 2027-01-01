import { useMemo, useState } from "react";
import { Check, Factory as Works, Hammer, PlaneTakeoff, Rocket, Route as RouteIcon } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { GROWING, INVESTORS, PAYS_WELL, growth, growthPays, stagesOf, type Factory } from "@isputnik/games-engine/aviation/airline/factory";
import { GOES_ON, type State } from "@isputnik/games-engine/aviation/airline/game";
import { ASKED, ASKING, BUILDS, LARGE_PLACES, askFor, askedFor, buildsNow, builtOf, getsOf, lineNow, lineStudy, mayTake, nothingTaken, placesOf, spentOn, type Line, type Project } from "@isputnik/games-engine/aviation/airline/makers";
import { fitsOf } from "@isputnik/games-engine/aviation/airline/manager";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { AircraftWizard } from "./AircraftWizard";
import { dateOf, gain, sum } from "./airline-money";
import { PIECE_ICONS } from "./factory-words";
import { PaintedAircraft } from "./Hangar";
import type { Desk } from "./Headquarters";
import type { Focus } from "./scene/viewer";
import { SideView } from "./SideView";
import { t } from "./text";
import { cityName, fixed, whole } from "./words";

/** The airline's own factory: the aircraft it is building, or the questions for the next one. */
export function FactoryPage({ desk, factory, name, paint, onFleet }: { desk: Desk; factory: Factory; name: string; paint: Airline["paint"]; onFleet: () => void }) {
  const { state } = desk;
  // The first aircraft is planned at once; later the player asks for the next.
  const [planning, setPlanning] = useState<{ version: Design | null } | null>(state.lines.length || state.project ? null : { version: null });
  const waits = state.month < factory.ready;
  const notes = (
    <>
      {waits && <p className="check note"><Hammer aria-hidden /><span>{t("factory.rising", { date: dateOf(factory.ready) })} {!state.project && t("factory.meanwhile")}</span></p>}
      {factory.owed > 0 && <p className="hint">{t("factory.owed", { percent: Math.round(INVESTORS * 100), sum: sum(factory.owed) })}</p>}
    </>
  );
  if (!state.project && planning) return (
    <>
      {notes}
      <AircraftWizard key={planning.version?.name ?? "new"} desk={desk} factory={factory} airline={name} paint={paint} version={planning.version} onLeave={state.lines.length ? () => setPlanning(null) : null} onStarted={() => setPlanning(null)} />
    </>
  );
  return (
    <>
      {notes}
      <div className={state.project ? undefined : "works"}>
      {state.project ? <Building desk={desk} project={state.project} name={name} paint={paint} /> : (
        <section className="card deal next-one">
          <h2><Rocket aria-hidden />{t("factory.next")}</h2>
          <p>{t("factory.nextHint")}</p>
          <div className="go"><button type="button" className="save" onClick={() => setPlanning({ version: null })}>{t("factory.plan")}</button></div>
        </section>
      )}
      {state.lines.length > 0 && <Size desk={desk} factory={factory} />}
      </div>
      {state.lines.length > 0 && (
        <>
          <h2>{t("factory.built")}</h2>
          <div className="pieces">
            {state.lines.map((line) => <Built key={line.model} desk={desk} line={line} paint={paint} onBetter={state.project ? null : () => setPlanning({ version: line.design })} onFleet={onFleet} />)}
          </div>
        </>
      )}
    </>
  );
}

/** An aircraft the factory builds: what others pay for it, and where the airline should fly it itself. */
function Built({ desk, line, paint, onBetter, onFleet }: { desk: Desk; line: Line; paint: Airline["paint"]; onBetter: (() => void) | null; onFleet: () => void }) {
  const { home, state, act } = desk;
  const { sold, wanted, income } = lineNow(state, line, home.country);
  const asked = askedFor(line).price;
  const more = line.asks ? 0 : Math.round((lineStudy(line, home.country, yearNow(state))?.more ?? 0) * 100);
  const model = modelOf(line.model);
  // All its aircraft share the factory, so a price changes what the others bring too.
  const all = (given: State): number => { const now = nothingTaken(given); return now.lines.reduce((total, each) => total + lineNow(now, each, home.country).income, 0); };
  const today = all(state);
  const free = mayTake(state, line.model);
  return (
    <section className="card piece built">
      <h3>{model.name}</h3>
      <SideView model={model} paint={paint} />
      <dl className="facts">
        <div><dt>{t("makers.sold")}</dt><dd>{whole(Math.floor(line.sold))}</dd></div>
        <div><dt>{t("factory.wanted")}</dt><dd>{whole(Math.round(wanted))}</dd></div>
        <div><dt>{t("makers.thisMonth")}</dt><dd>{whole(Math.round(sold))}</dd></div>
        <div><dt>{t("makers.earns", { percent: fixed(getsOf(line.part), line.part % 2) })}</dt><dd>{sum(income)}</dd></div>
      </dl>
      {getsOf(line.part) > line.part && <p className="hint">{t("makers.lead", { part: line.part, percent: fixed(getsOf(line.part), line.part % 2) })}</p>}
      <h4>{t("factory.price.ask")}</h4>
      <div className="sources across" role="group" aria-label={t("factory.price.ask")}>
        {ASKING.map((asks) => {
          const now = (line.asks ?? "usual") === asks;
          const then = now ? null : askFor(state, line.model, asks);
          return <button key={asks} type="button" aria-pressed={now} disabled={state.closed} onClick={() => { if (!now) act({ do: "ask", model: line.model, asks }); }}><b>{t(`factory.price.${asks}`)}</b><small>{sum(model.price * ASKED[asks].price)}</small><small className="terms">{then ? t("factory.price.change", { sum: gain(all(then) - today) }) : t("factory.price.now")}</small></button>;
        })}
      </div>
      <p className="hint">{t("factory.price.hint")}</p>
      <p className="hint">{t("makers.youPay", { sum: sum(line.unit), price: sum(model.price * asked) })} {more > 0 && t("factory.more", { percent: more })}</p>
      <OnRoutes desk={desk} line={line} />
      {free > 0 ? <p className="hint up">{t("factory.yours", { count: free })}</p> : <p className="hint">{t("factory.noneLeft")}</p>}
      <div className="go">{onBetter && <button type="button" className="plain bordered" onClick={onBetter}>{t("factory.better")}</button>}<button type="button" className="plain bordered" onClick={onFleet}>{t("makers.rentBuy")}</button></div>
    </section>
  );
}

const BEST_SHOWN = 5;
/** The routes on which the airline's own aircraft would earn more than what flies there now. */
function OnRoutes({ desk: { home, state, act }, line }: { desk: Desk; line: Line }) {
  const { fits, best } = useMemo(() => fitsOf(home, state, line.model), [home, state, line.model]);
  return (
    <>
      <h4>{t("factory.fits.title")}</h4>
      {!fits.length ? <p className="hint">{t("factory.fits.none")}</p> : (
        <>
          <p>{t("factory.fits.better", { count: fits.length })}</p>
          <dl className="figures">
            {fits.slice(0, BEST_SHOWN).map(({ to, from, gain: brings }) => <div key={`${from ?? ""}-${to}`}><dt>{cityName(from ?? home.id)} – {cityName(to)}</dt><dd className="up">{gain(brings)}</dd></div>)}
          </dl>
          {best ? (
            <>
              <div className="go"><button type="button" className="save" disabled={state.closed} onClick={() => act({ do: "flyOwn", model: line.model })}><RouteIcon aria-hidden />{t("factory.fits.fly", { count: best.routes })}</button></div>
              <p className="hint">{t("factory.fits.brings", { sum: gain(best.gain), rented: best.rented, returned: best.returned })} {best.lost > 0.05 && t("factory.fits.lost", { sum: sum(best.lost) })} {best.routes < fits.length && t("factory.fits.rest")}</p>
            </>
          ) : mayTake(state, line.model) > 0 && <p className="hint">{t("factory.fits.later")}</p>}
        </>
      )}
    </>
  );
}

/** How many the factory builds a month, for whom, and what it takes to build more. */
/** Months after which a bigger factory is of no use to say a date for. */
const LONG = 120;
function Size({ desk: { home, state, act }, factory }: { desk: Desk; factory: Factory }) {
  const builds = buildsNow(state);
  const grows = growth(state, home.country);
  const pays = useMemo(() => growthPays(state, home.country), [state, home.country]);
  const mine = Math.min(builds, factory.queue);
  const wants = state.lines.map((line) => ({ wanted: lineNow(state, line, home.country).wanted, places: placesOf(line.model) }));
  const wanted = Math.round(wants.reduce((all, each) => all + each.wanted, 0));
  // A large aircraft takes the place of several, so a few can fill the factory.
  const places = Math.round(wants.reduce((all, each) => all + each.wanted * each.places, 0));
  const free = Math.round(builds - mine);
  const full = places > free;
  const worth = !!pays && pays.months <= PAYS_WELL;
  return (
    <section className="card deal next-one">
      <h2><Works aria-hidden />{t("factory.builds", { count: builds })}</h2>
      <p>{t("factory.first")} {state.lines.some(({ model }) => placesOf(model) > 1) && t("factory.large", { count: LARGE_PLACES })}</p>
      <dl className="figures">
        <div><dt>{t("factory.forYou")}</dt><dd>{whole(Math.round(mine))}</dd></div>
        <div><dt>{t("factory.forOthers")}</dt><dd>{whole(free)}</dd></div>
        <div><dt>{t("factory.wanted")}</dt><dd>{whole(wanted)}</dd></div>
        {places > wanted && <div><dt>{t("factory.places")}</dt><dd>{whole(places)}</dd></div>}
      </dl>
      {factory.bigger ? <p className="hint up">{t("factory.growing", { date: dateOf(factory.bigger), number: BUILDS[factory.size] })}</p> : grows === null ? <p className="hint">{t("factory.largest")}</p> : (
        <>
          <p className="hint">{t(full ? "factory.wait" : "factory.enough")}</p>
          <div className="go"><button type="button" className={worth ? "save" : "plain bordered"} disabled={state.cash < grows.cost || state.closed} onClick={() => act({ do: "grow" })}><Hammer aria-hidden />{t("factory.grow", { number: BUILDS[factory.size], sum: sum(grows.cost) })}</button></div>
          {pays && (pays.months <= LONG
            ? <p className={worth ? "hint up" : "hint"}>{t("factory.pays", { sum: gain(pays.more) })} {pays.months < 24 ? t("factory.backMonths", { count: Math.max(1, Math.round(pays.months)) }) : t("factory.backYears", { count: Math.round(pays.months / 12) })}</p>
            : <p className="hint">{t("factory.paysNot")} {state.lines.some(({ asks }) => asks !== "low") && t("factory.askLess")}</p>)}
          {grows.part < 100 && <p className="hint">{t("factory.partners", { all: sum(grows.all), percent: grows.part })}</p>}
          <p className="hint">{state.cash < grows.cost ? t("why.noMoney") : t("factory.takes", { count: GROWING })}</p>
        </>
      )}
    </section>
  );
}

/** The aircraft in the hall, part by part. */
function Building({ desk: { state, act }, project, name, paint }: { desk: Desk; project: Project; name: string; paint: Airline["paint"] }) {
  const [stopping, setStopping] = useState(false);
  const [seen, setSeen] = useState<Focus | null>(null);
  const { parts, together, flights } = stagesOf(state, project);
  const needs = project.monthly * GOES_ON;
  const model = modelOf(project.model);
  const done = builtOf(state, project);
  const says = (part: number, working: string): string => (part >= 1 ? t("factory.stage.done") : part > 0 ? working : t("factory.stage.later"));
  return (
    <div className="split even">
      <div className="hall">
        <div className="look-view"><PaintedAircraft name={name} paint={paint} design={project.design} focus={seen} /></div>
        <p className="hint">{t("factory.tapPart")}</p>
      </div>
      <div>
        <section className="card piece">
          <h2><PlaneTakeoff aria-hidden />{model.name}</h2>
          <div className="use"><i style={{ width: `${done * 100}%` }} /></div>
          {project.paused ? <p className="check warning">{t("makers.resting", { sum: sum(needs) })}</p> : <p>{t(project.tested ? "makers.ready" : "makers.readyIf", { date: dateOf(project.until) })}</p>}
          <ol className="stages">
            {parts.map(({ piece, from, done: part }) => {
              const Icon = PIECE_ICONS[piece];
              return (
                <li key={piece} className={part >= 1 ? "is-met" : undefined}>
                  <button type="button" aria-pressed={seen === piece} onClick={() => setSeen(seen === piece ? null : piece)}>
                    <Icon aria-hidden /><span><b>{t(`factory.piece.${piece}`)}</b><small>{t(`factory.short.${from}`)}, {says(part, t(from === "own" ? "factory.stage.making" : "factory.stage.coming"))}</small></span>
                    {part >= 1 ? <Check aria-hidden /> : <em>{Math.round(part * 100)}%</em>}
                  </button>
                </li>
              );
            })}
            {([["together", together], ["flights", flights]] as const).map(([id, part]) => {
              const Icon = id === "together" ? Hammer : PlaneTakeoff;
              return <li key={id} className={part >= 1 ? "is-met" : undefined}><div><Icon aria-hidden /><span><b>{t(`factory.stage.${id}`)}</b><small>{says(part, t("factory.stage.now"))}</small></span>{part >= 1 ? <Check aria-hidden /> : <em>{Math.round(part * 100)}%</em>}</div></li>;
            })}
          </ol>
          <p className="hint">{t("makers.paid", { paid: sum(spentOn(state, project)), left: sum(project.monthly * (project.until - state.month)), monthly: sum(project.monthly) })}</p>
          <Stop state={state} project={project} needs={needs} stopping={stopping} onAsk={setStopping} onStop={() => act({ do: "giveUp" })} onRest={(on) => act({ do: "pause", on })} />
        </section>
      </div>
    </div>
  );
}

function Stop({ state, project, needs, stopping, onAsk, onStop, onRest }: { state: State; project: Project; needs: number; stopping: boolean; onAsk: (on: boolean) => void; onStop: () => void; onRest: (on: boolean) => void }) {
  if (stopping) return <div className="go"><span>{t("makers.stopAsk")}</span><button type="button" className="plain" onClick={() => onAsk(false)}>{t("keepIt")}</button><button type="button" className="danger" onClick={onStop}>{t("makers.stop")}</button></div>;
  return (
    <div className="go">
      <button type="button" className="plain bordered" onClick={() => onAsk(true)}>{t("makers.stopIt")}</button>
      {project.paused ? <button type="button" className="save" disabled={state.cash < needs} onClick={() => onRest(false)}>{t("makers.goOn")}</button> : <button type="button" className="plain bordered" onClick={() => onRest(true)}>{t("makers.rest")}</button>}
    </div>
  );
}
