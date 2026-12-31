import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Cog, Cpu, Fan, FlaskConical, Lock, Pencil, Plane, PlaneTakeoff, Rocket, Wind, type LucideIcon } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { INVESTORS, PIECE, PIECES, SOURCES, VERSION, isVersion, nextVersion, pieceCost, withParts, type Factory, type Piece } from "@isputnik/games-engine/aviation/airline/factory";
import { GOES_ON, workOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { COMPANY, PARTS, READY, START, builtOf, getsOf, isKnown, lineNow, marginOf, readyDesign, spentOn, study, type Project, type Ready, type Study } from "@isputnik/games-engine/aviation/airline/makers";
import { buildLock, type StepId } from "@isputnik/games-engine/aviation/airline/progress";
import { TODAY, yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { BRIEFS } from "@isputnik/games-engine/aviation/design/briefs";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { aviationHref, follow } from "../../router";
import { dateOf, sum } from "./airline-money";
import { airlineOf } from "./Briefs";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { leaveFrom } from "./return-to";
import { SideView } from "./SideView";
import { t } from "./text";
import { fixed, tens, unit, whole } from "./words";

const ICONS: Record<Piece, LucideIcon> = { engines: Fan, wings: Wind, body: Plane, systems: Cpu };
const ROOMS = { aircraft: PlaneTakeoff, engines: Fan, parts: Cog } as const;
type Room = keyof typeof ROOMS;

/** The airline's own factory: what it builds, and where the parts come from. */
export function FactoryPage({ desk, factory, paint, onFleet }: { desk: Desk; factory: Factory; paint: Airline["paint"]; onFleet: () => void }) {
  const { state } = desk;
  const [room, setRoom] = useState<Room>("aircraft");
  return (
    <>
      <div className="kinds with-icons rooms" role="group" aria-label={t("tab.factory")}>
        {(Object.keys(ROOMS) as Room[]).map((each) => { const Icon = ROOMS[each]; return <button key={each} type="button" aria-pressed={each === room} onClick={() => setRoom(each)}><i><Icon aria-hidden /></i>{t(`factory.room.${each}`)}</button>; })}
      </div>
      {factory.owed > 0 && <p className="hint">{t("factory.owed", { percent: Math.round(INVESTORS * 100), sum: sum(factory.owed) })}</p>}
      {room === "aircraft" ? <Aircraft desk={desk} paint={paint} onFleet={onFleet} onParts={() => setRoom("parts")} /> : (
        <>
          <p className="hint">{t("factory.partsHint")}</p>
          <div className="pieces">{PIECES.filter((piece) => (piece === "engines") === (room === "engines")).map((piece) => <PieceCard key={piece} desk={desk} state={state} factory={factory} piece={piece} />)}</div>
        </>
      )}
    </>
  );
}

function PieceCard({ desk: { act }, state, factory, piece }: { desk: Desk; state: State; factory: Factory; piece: Piece }) {
  const Icon = ICONS[piece];
  const { best, own, months } = PIECE[piece];
  const cost = pieceCost(state, piece);
  const working = factory.working.find((each) => each.piece === piece);
  const mine = factory.own.includes(piece);
  const less = (part: number): number => Math.round((1 - part) * 1000) / 10;
  const says = { usual: t("factory.usualHint"), best: t("factory.bestHint", { fuel: less(best.fuel), cost: -less(best.unit) }), own: t("factory.ownHint", { fuel: less(own.fuel), cost: less(own.unit) }) };
  return (
    <section className="card piece">
      <h2><Icon aria-hidden />{t(`factory.piece.${piece}`)}</h2>
      <div className="sources" role="group" aria-label={t(`factory.piece.${piece}`)}>
        {SOURCES.map((from) => (
          <button key={from} type="button" aria-pressed={factory.use[piece] === from} disabled={from === "own" && !mine} onClick={() => { if (factory.use[piece] !== from) act({ do: "supply", piece, from }); }}>
            <b>{from === "own" && !mine && <Lock aria-hidden />}{t(`factory.from.${from}`)}</b><small>{says[from]}</small>
          </button>
        ))}
      </div>
      {working ? (
        <><div className="use"><i style={{ width: `${Math.min(1, 1 - (working.until - state.month) / months) * 100}%` }} /></div><p className="hint"><FlaskConical aria-hidden /> {t("factory.working", { date: dateOf(working.until) })}</p></>
      ) : !mine && <div className="go"><button type="button" className="save" disabled={state.cash < cost} onClick={() => act({ do: "developPart", piece })}><FlaskConical aria-hidden />{t("factory.develop", { sum: sum(cost), count: months })}</button></div>}
    </section>
  );
}

/** Where the parts of this aircraft come from, in one line. */
function PartsLine({ design, onParts }: { design: Design; onParts: () => void }) {
  return (
    <p className="parts-line">
      {PIECES.map((piece) => { const Icon = ICONS[piece]; return <span key={piece}><Icon aria-hidden />{t(`factory.piece.${piece}`)}: <b>{t(`factory.short.${design.parts?.[piece] ?? "usual"}`)}</b></span>; })}
      <button type="button" className="link" onClick={onParts}>{t("factory.change")}</button>
    </p>
  );
}

function Aircraft({ desk, paint, onFleet, onParts }: { desk: Desk; paint: Airline["paint"]; onFleet: () => void; onParts: () => void }) {
  const { home, state, act } = desk;
  const [version, setVersion] = useState<Design | null>(null);
  const own = state.lines.length > 0 && (
    <>
      <h2>{t("makers.own")}</h2>
        {state.lines.map((line) => {
          const { sold, income } = lineNow(state, line, home.country);
          const next = state.project ? null : nextVersion(state, line.design);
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
              <div className="go">{next && <button type="button" className="plain bordered" onClick={() => setVersion(next)}>{t("factory.better")}</button>}<button type="button" className="plain bordered" onClick={onFleet}>{t("makers.rentBuy")}</button></div>
            </section>
          );
        })}
    </>
  );
  return (
    <div className="split even">
      {state.project
        ? <><div><Building state={state} project={state.project} paint={paint} onStop={() => act({ do: "giveUp" })} onRest={(on) => act({ do: "pause", on })} /></div><div>{own}</div></>
        : <Choose desk={desk} paint={paint} version={version} onVersion={setVersion} onParts={onParts} own={own} />}
    </div>
  );
}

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

/** The aircraft the company has drawn itself; a second one of a name gets a number. */
function readyNow(state: State): { kind: Ready; design: Design }[] {
  const year = yearNow(state);
  return READY.flatMap((kind) => {
    const design = readyDesign(kind, year);
    if (!design) return [];
    const made = study(design, "", year);
    const other = state.lines.some((line) => line.design.name === design.name && typeof made !== "string" && line.model !== made.model.id);
    return [{ kind, design: other ? { ...design, name: `${design.name} ${year}` } : design }];
  });
}

function Choose({ desk: { home, state, designs: all, act, onStep }, paint, version, onVersion, onParts, own }: { desk: Desk; paint: Airline["paint"]; /** A better version of an aircraft it builds. */ version: Design | null; onVersion: (design: Design | null) => void; onParts: () => void; /** Aircraft it builds already. */ own: ReactNode }) {
  const year = yearNow(state);
  const shown = useRef<HTMLDivElement>(null);
  // One with the parts of a later year has to wait.
  const saved = all.filter(({ design }) => isKnown(design, year));
  const ready = useMemo(() => readyNow(state), [state]);
  const [id, setId] = useState<string | null>(null);
  const [part, setPart] = useState<number>(PARTS[0]);
  const pick = (next: string | null): void => { setId(next); onVersion(null); };
  // On a phone the plan is below the whole list.
  const picked = version?.name ?? id;
  useEffect(() => { if (picked && window.matchMedia("(max-width: 900px)").matches) shown.current?.scrollIntoView({ behavior: "smooth" }); }, [picked]);
  const drawing = version ?? ready.find(({ kind }) => kind === id)?.design ?? saved.find((item) => item.id === id)?.design ?? null;
  const design = drawing && withParts(state, drawing);
  const made = design ? study(design, home.country, year) : null;
  return (
    <>
      <div>
      <h2>{t("makers.new")}</h2>
      <p className="hint">{t("makers.newHint", { company: COMPANY })}</p>
      <div className="drawn" role="group" aria-label={t("makers.new")}>
        {ready.map((each) => <ReadyTile key={each.kind} state={state} design={each.design} country={home.country} paint={paint} chosen={each.kind === id && !version} onPick={() => pick(each.kind === id && !version ? null : each.kind)} />)}
      </div>
      {typeof made === "string" && <p className="check warning">{t(`unfit.${made}`)}</p>}
      <h2>{t("makers.yourDrawing")}</h2>
      <p className="hint">{t("makers.drawHint", { company: COMPANY })}{year < TODAY && ` ${t("makers.ofYear", { year })}`}</p>
      {saved.length < all.length && <p className="hint">{t("makers.tooNew", { count: all.length - saved.length })}</p>}
      {saved.length > 0 && (
        <label className="field"><span>{t("makers.saved")}</span>
          <select value={!version && saved.some((item) => item.id === id) ? id! : ""} onChange={(event) => pick(event.target.value || null)}>
            <option value="">{t("makers.choose")}</option>
            {saved.map((item) => <option key={item.id} value={item.id}>{item.design.name}{item.design.year ? ` (${item.design.year})` : ""}</option>)}
          </select>
        </label>
      )}
      <div className="go"><a className="plain bordered" href={aviationHref(true)} onClick={(event) => { leaveFrom("factory"); follow(event, aviationHref(true)); }}><Pencil aria-hidden />{saved.length ? t("makers.drawAnother") : t("makers.draw")}</a></div>
      </div>
      <div ref={shown} className="factory-plan">
        {design && made && typeof made !== "string" && <Plan design={design} onParts={onParts} lock={buildLock(state, made)} onStep={onStep} state={state} made={made} part={part} paint={paint} onPart={setPart} onStart={() => act({ do: "develop", design, part })} />}
        {own}
      </div>
    </>
  );
}

function ReadyTile({ state, design, country, paint, chosen, onPick }: { state: State; design: Design; country: string; paint: Airline["paint"]; chosen: boolean; onPick: () => void }) {
  const made = study(withParts(state, design), country, yearNow(state));
  if (typeof made === "string") return null;
  const { model, better } = made;
  return (
    <button type="button" aria-pressed={chosen} onClick={onPick}>
      <SideView model={model} paint={paint} />
      <b>{buildLock(state, made) && <Lock aria-label={t("progress.state.waits")} />}{model.name}</b>
      <small>{t("makers.size", { seats: model.seats, range: unit("km", tens(model.range)) })}</small>
      {better > 1 && <small className="up">{t("makers.seatLess", { percent: Math.round((1 - 1 / better) * 100) })}</small>}
    </button>
  );
}

function Plan({ design, onParts, lock, onStep, state, made, part, paint, onPart, onStart }: { design: Design; onParts: () => void; /** The step it still waits for. */ lock: StepId | null; onStep: (step: StepId) => void; state: State; made: Study; part: number; paint: Airline["paint"]; onPart: (part: number) => void; onStart: () => void }) {
  const { model, better, rate, briefs, risky, unit: own } = made;
  const { cost, months } = workOf(state, design, made);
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
      <PartsLine design={design} onParts={onParts} />
      {isVersion(state, design) && <p className="hint up">{t("factory.again", { percent: Math.round((1 - VERSION.cost) * 100) })}</p>}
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
      {lock && !already && <Locked step={lock} onSee={onStep} />}
      <div className="go"><button type="button" className="save" disabled={lock !== null || state.cash < first || already} onClick={onStart}><Rocket aria-hidden />{already ? t("plan.already") : t("plan.build", { sum: sum(first) })}</button></div>
    </section>
  );
}
