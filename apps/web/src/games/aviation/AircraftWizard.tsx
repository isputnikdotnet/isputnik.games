import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Lock, Pencil, Rocket } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { VERSION, extraCost, freeName, isVersion, levelOf, newWork, pieceCost, powerCost, type Factory } from "@isputnik/games-engine/aviation/airline/factory";
import { workOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { BUILDS, PARTS, START, besideOwn, buildsNow, getsOf, isKnown, marginOf, study, type Study } from "@isputnik/games-engine/aviation/airline/makers";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { PLANS, SIZES, drawPlane, isBold, reachable, type Plane } from "@isputnik/games-engine/aviation/airline/planner";
import { buildLock, has } from "@isputnik/games-engine/aviation/airline/progress";
import { PLACES, distance as apart, mayFly, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { OWN, engineOf } from "@isputnik/games-engine/aviation/design/catalog";
import { BRIEFS } from "@isputnik/games-engine/aviation/design/briefs";
import { AIM, AIMS, EXTRA, FAN, FANS, IDEAS, PIECE, PIECES, POWER, POWER_KINDS, SOURCES, USUAL_POWER, WINDOWS, equipped, type Effect, type Extra, type Extras, type Idea, type Piece, type Power, type Source } from "@isputnik/games-engine/aviation/design/pieces";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { aviationHref, follow } from "../../router";
import { dateOf, sum } from "./airline-money";
import { airlineOf } from "./Briefs";
import { IDEA_ICONS, PIECE_ICONS, POWER_ICONS } from "./factory-words";
import { PaintedAircraft } from "./Hangar";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { leaveFrom } from "./return-to";
import { t } from "./text";
import { cityName, engineName, tens, unit, upTo, whole } from "./words";

const STEPS = ["size", "shape", "parts", "cabin", "build"] as const;
type Step = (typeof STEPS)[number];
const ROOMS = ["dense", "standard", "roomy"] as const;

/** Of the engines that the company has developed, the one that burns least. */
const thriftiest = ({ engines }: Factory): Power["kind"] => engines.reduce<Power["kind"]>((best, kind) => (POWER[kind].fuel < POWER[best].fuel ? kind : best), "fan");

/** Asks for a new aircraft one question at a time: how big, what shape, who makes each part, what the cabin has. */
export function AircraftWizard({ desk, factory, airline, paint, version, onLeave, onStarted }: {
  desk: Desk; factory: Factory; airline: string; paint: Airline["paint"]; /** An aircraft it builds, for a better one of the same shape. */ version: Design | null; onLeave: (() => void) | null; onStarted: () => void;
}) {
  const { home, state, designs, act } = desk;
  const year = yearNow(state);
  const [plane, setPlane] = useState<Plane>({ size: "small", seats: 100, distance: 2500, shape: "classic", comfort: "standard" });
  const [own, setOwn] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(version ? "parts" : "size");
  const [piece, setPiece] = useState<Piece>("body");
  const [parts, setParts] = useState<Partial<Record<Piece, Source>>>(version ? version.parts ?? {} : Object.fromEntries(factory.own.map((each) => [each, "own"])));
  const [extras, setExtras] = useState<Extras>(version?.extras ?? {});
  const [power, setPower] = useState<Power>(version?.power ?? { ...USUAL_POWER, kind: thriftiest(factory) });
  const [title, setTitle] = useState<string | null>(null);
  const [part, setPart] = useState<number | null>(null);

  // A drawing from the designer, with parts that exist by now.
  const saved = has(state, "future") ? designs.filter(({ design }) => isKnown(design, year)) : [];
  const drawing = saved.find(({ id }) => id === own)?.design ?? null;
  const real = useMemo(() => reachable(plane, year), [plane, year]);
  const base = useMemo(() => version ?? drawing ?? (real && drawPlane(real, year)), [version, drawing, real, year]);
  const steps = STEPS.filter((each) => !(version && each === "size") && !((version || drawing) && each === "shape"));
  const seats = base && !version && !drawing ? plane.seats : 0;
  const plain = version ? version.name : drawing ? drawing.name : `${factory.name || airline} ${seats}`;
  const name = title ?? freeName(state, plain);
  const shown = useMemo(() => base && equipped(base, parts.engines === "own" ? { engines: "own" } : {}, extras, power), [base, parts.engines, extras, power]);
  const design = base && equipped({ ...base, name: name.trim() || plain }, parts, extras, power);
  const made = design && study(design, home.country, year);
  const at = steps.indexOf(step);
  const go = (to: Step): void => { setStep(to); if (to === "parts") setPiece(PIECES[0]); };
  const next = (): void => { const index = PIECES.indexOf(piece); if (step === "parts" && index < PIECES.length - 1) setPiece(PIECES[index + 1]!); else go(steps[at + 1]!); };
  const back = (): void => {
    const index = PIECES.indexOf(piece);
    if (step === "parts" && index > 0) return setPiece(PIECES[index - 1]!);
    const to = steps[at - 1];
    if (!to) return onLeave?.();
    setStep(to);
    if (to === "parts") setPiece(PIECES.at(-1)!);
  };
  const same = version !== null && JSON.stringify([version.parts ?? {}, version.extras ?? {}, version.power ?? null]) === JSON.stringify([design?.parts ?? {}, design?.extras ?? {}, design?.power ?? null]);

  return (
    <div className="split even aircraft-wizard">
      <div className="hall">
        {shown && <div className="look-view"><PaintedAircraft name={airline} paint={paint} design={shown} focus={step === "parts" ? piece : step === "cabin" ? "cabin" : null} /></div>}
        {made && typeof made !== "string" && <Facts state={state} country={home.country} design={design} made={made} />}
      </div>
      <div>
        <ol className="steps" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
          {steps.map((each, index) => <li key={each} aria-current={each === step ? "step" : undefined}><button type="button" disabled={index > at} onClick={() => go(each)}>{index < at && <Check aria-hidden />}{t(`newAircraft.step.${each}`)}</button></li>)}
        </ol>
        <section className="card piece ask">
          {step === "size" && <SizeStep desk={desk} plane={plane} real={real} onPlane={(to) => { setPlane(to); setOwn(null); }} saved={saved} own={own} onOwn={setOwn} />}
          {step === "shape" && <ShapeStep desk={desk} plane={plane} possible={real !== null} onPlane={setPlane} />}
          {step === "parts" && <PartStep state={state} factory={factory} engine={base && soldEngine(base)} piece={piece} parts={parts} onPiece={setPiece} onParts={setParts} year={base?.year ?? year} power={power} onPower={setPower} />}
          {step === "cabin" && <CabinStep state={state} factory={factory} extras={extras} onExtras={setExtras} comfort={version || drawing ? null : plane.comfort} onComfort={(comfort) => setPlane({ ...plane, comfort })} />}
          {step === "build" && design && made && typeof made !== "string" && (
            <BuildStep desk={desk} design={design} made={made} title={name} onTitle={setTitle} part={part} onPart={setPart} same={same} onStart={(share) => { if (act({ do: "develop", design, part: share })) onStarted(); }} />
          )}
          {!base ? <p className="check warning">{t("newAircraft.nobody")}</p> : typeof made === "string" && <p className="check warning">{t(`unfit.${made}`)}</p>}
          <div className="go">
            {(at > 0 || step === "parts" && piece !== "body" || onLeave) && <button type="button" className="plain bordered" onClick={back}><ArrowLeft aria-hidden />{t("back")}</button>}
            {step !== "build" && <button type="button" className="save" disabled={!made || typeof made === "string"} onClick={next}>{t("newAircraft.next")}<ArrowRight aria-hidden /></button>}
          </div>
        </section>
      </div>
    </div>
  );
}

/** The engine on sale that it is drawn with, and who makes it; null for one of its own. */
function soldEngine(design: Design): string | null {
  if (design.engine === OWN) return null;
  const engine = engineOf(design);
  return `${engine.maker} ${engineName(engine)}`;
}

/** The aircraft in figures, and what it costs so far. */
function Facts({ state, country, design, made }: { state: State; country: string; design: Design; made: Study }) {
  const { model, unit: each, better, more } = made;
  const engine = design.parts?.engines === "own" ? null : soldEngine(design);
  const { months, extra } = workOf(state, design, made);
  const seat = Math.round((1 - 1 / better) * 100);
  return (
    <dl className="facts card">
      <div><dt>{t("seats")}</dt><dd>{model.seats}</dd></div>
      <div><dt>{t("fact.flies")}</dt><dd>{unit("km", tens(model.range))}</dd></div>
      <div><dt>{t("fact.runway")}</dt><dd>{unit("m", tens(model.runway))}</dd></div>
      <div><dt>{t("newAircraft.seat")}</dt><dd className={seat > 0 ? "up" : seat < 0 ? "down" : undefined}>{seat === 0 ? t("newAircraft.equal") : t(seat > 0 ? "newAircraft.cheaper" : "newAircraft.dearer", { percent: Math.abs(seat) })}</dd></div>
      <div><dt>{t("newAircraft.sells")}</dt><dd>{t("plan.about", { sum: whole(Math.round(made.rate * besideOwn(state, made, country).keeps)) })}</dd></div>
      <div><dt>{t("newAircraft.one")}</dt><dd>{sum(each)}</dd></div>
      <div><dt>{t("newAircraft.price")}</dt><dd>{sum(model.price)}{more >= 0.005 && <small className="up"> +{Math.round(more * 100)}%</small>}</dd></div>
      <div><dt>{t("newAircraft.time")}</dt><dd>{t("newAircraft.months", { count: months })}</dd></div>
      {engine && <div><dt>{t("factory.piece.engines")}</dt><dd>{engine}</dd></div>}
      <div><dt>{t("newAircraft.newWork")}</dt><dd>{extra ? sum(extra) : t("newAircraft.none")}</dd></div>
    </dl>
  );
}

function Pick({ chosen, locked, title, text, more, icon, onPick }: { chosen: boolean; /** Why it can't be chosen yet. */ locked?: string | null; title: string; text: string; more?: string; icon?: ReactNode; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={chosen} disabled={!!locked} onClick={onPick}>
      <b>{locked ? <Lock aria-hidden /> : icon}{title}</b><small>{text}</small>{(locked || more) && <small className="terms">{locked ?? more}</small>}
    </button>
  );
}

/** Whether everything can be built by now: after the first aircraft of its own. */
const early = (state: State): string | null => (has(state, "future") ? null : t("newAircraft.afterFirst"));

/** The best known cities it could fly to without a stop, the farthest first. */
function reachedFrom(home: Place, far: number): { names: string; more: number } {
  const all = PLACES.filter((to) => to.id !== home.id && mayFly(home.country, to.country) && apart(home, to) <= far);
  const best = [...all].sort((one, two) => two.travellers - one.travellers || apart(home, two) - apart(home, one)).slice(0, 12).sort((one, two) => apart(home, two) - apart(home, one)).slice(0, 3);
  return { names: best.map(({ id }) => cityName(id)).join(", "), more: all.length - best.length };
}

function SizeStep({ desk, plane, real, onPlane, saved, own, onOwn }: { desk: Desk; plane: Plane; real: Plane | null; onPlane: (plane: Plane) => void; saved: Desk["designs"]; own: string | null; onOwn: (id: string | null) => void }) {
  const { state } = desk;
  const { seats, distances } = PLANS[plane.size];
  const goes = reachedFrom(desk.home, plane.distance);
  return (
    <>
      <h2>{t("newAircraft.size.ask")}</h2>
      {!state.lines.length && <p>{t("newAircraft.size.first")}</p>}
      <div className="sources" role="group" aria-label={t("newAircraft.size.ask")}>
        {SIZES.map((size) => {
          const { seats: people, distances: far } = PLANS[size];
          return <Pick key={size} chosen={!own && plane.size === size} locked={size === "small" ? null : early(state)} more={t(`newAircraft.size.help.${size}`)} title={t(`newAircraft.size.${size}`)} text={t("newAircraft.size.about", { from: people[0]!, to: people.at(-1)!, far: unit("km", whole(far.at(-1)!)) })}
            onPick={() => onPlane({ ...plane, size, seats: people.at(-1)!, distance: far[1]!, shape: PLANS[size].shapes.includes(plane.shape) ? plane.shape : "classic" })} />;
        })}
      </div>
      {!own && (
        <>
          <h3>{t("newAircraft.size.people")}</h3>
          <div className="kinds" role="group" aria-label={t("newAircraft.size.people")}>{seats.map((each) => <button key={each} type="button" aria-pressed={plane.seats === each} onClick={() => onPlane({ ...plane, seats: each })}>{each}</button>)}</div>
          <p className="hint">{t("newAircraft.size.seatsHelp")}</p>
          <h3>{t("newAircraft.size.far")}</h3>
          <div className="kinds" role="group" aria-label={t("newAircraft.size.far")}>{distances.map((each) => <button key={each} type="button" aria-pressed={plane.distance === each} onClick={() => onPlane({ ...plane, distance: each })}>{unit("km", whole(each))}</button>)}</div>
          <p className="hint">{goes.names && t("newAircraft.size.reaches", { from: cityName(desk.home.id), names: goes.names, number: whole(goes.more) })} {t("newAircraft.size.farHelp")}</p>
          {real && real.distance !== plane.distance && <p className="hint">{t("newAircraft.size.nearer", { far: unit("km", whole(real.distance)) })}</p>}
        </>
      )}
      {saved.length > 0 && (
        <label className="field"><span>{t("newAircraft.size.own")}</span>
          <select value={own ?? ""} onChange={(event) => onOwn(event.target.value || null)}>
            <option value="">{t("newAircraft.size.noOwn")}</option>
            {saved.map((item) => <option key={item.id} value={item.id}>{item.design.name}</option>)}
          </select>
        </label>
      )}
      {early(state) ? <p className="locked"><Lock aria-hidden /><span>{t("newAircraft.size.drawLater")}</span></p> : <p className="hint">{t("newAircraft.size.draw")} <a className="link" href={aviationHref(true)} onClick={(event) => { leaveFrom("factory"); follow(event, aviationHref(true)); }}><Pencil aria-hidden />{t("aircraftDesigner")}</a></p>}
    </>
  );
}

function ShapeStep({ desk, plane, possible, onPlane }: { desk: Desk; plane: Plane; possible: boolean; onPlane: (plane: Plane) => void }) {
  const { state } = desk;
  return (
    <>
      <h2>{t("newAircraft.shape.ask")}</h2>
      <div className="sources" role="group" aria-label={t("newAircraft.shape.ask")}>
        {PLANS[plane.size].shapes.map((shape) => <Pick key={shape} chosen={plane.shape === shape} locked={isBold(shape) ? early(state) : null} title={t(`newAircraft.shape.${shape}.title`)} text={t(`newAircraft.shape.${shape}.text`)} onPick={() => onPlane({ ...plane, shape })} />)}
      </div>
      {!possible && isBold(plane.shape) && <p className="hint">{t("newAircraft.shape.early")}</p>}
    </>
  );
}

/** What a part changes, against the usual one. */
function changes({ fuel, unit: cost, runway }: Effect): string {
  const less = (value: number): string => upTo(Math.abs(1 - value) * 100, 1);
  return [
    fuel < 1 && t("factory.effect.fuel", { percent: less(fuel) }), runway < 1 && t("factory.effect.runway", { percent: less(runway) }),
    cost !== 1 && t(cost < 1 ? "factory.effect.cheaper" : "factory.effect.dearer", { percent: less(cost) })
  ].filter(Boolean).join(" ");
}
const workWords = (cost: number, months: number): string => t("factory.once", { sum: sum(cost), count: months });

function PartStep({ state, factory, engine, piece, parts, onPiece, onParts, year, power, onPower }: { state: State; factory: Factory; /** The engine that can be bought for it. */ engine: string | null; piece: Piece; parts: Partial<Record<Piece, Source>>; onPiece: (piece: Piece) => void; onParts: (parts: Partial<Record<Piece, Source>>) => void; year: number; power: Power; onPower: (power: Power) => void }) {
  const { best, own, months } = PIECE[piece];
  const mine = factory.own.includes(piece);
  const from = parts[piece] ?? "usual";
  const says: Record<Source, [string, string]> = {
    usual: [piece === "engines" && engine ? `${engine}. ${t("factory.usualHint")}` : t("factory.usualHint"), t("factory.noWait")],
    best: [piece === "engines" && engine ? `${t("factory.newest", { engine })} ${changes(best)}` : changes(best), t("factory.noWait")], own: [changes(own), mine ? t("factory.have") : workWords(pieceCost(state, piece), months)]
  };
  return (
    <>
      <div className="part-row" role="group" aria-label={t("newAircraft.step.parts")}>
        {PIECES.map((each) => { const Icon = PIECE_ICONS[each]; return <button key={each} type="button" aria-pressed={each === piece} onClick={() => onPiece(each)}><Icon aria-hidden /><b>{t(`factory.piece.${each}`)}</b><small>{t(`factory.short.${parts[each] ?? "usual"}`)}</small></button>; })}
      </div>
      <h2>{t(`factory.ask.${piece}`)}</h2>
      <p>{t(`factory.about.${piece}`)}</p>
      <div className="sources" role="group" aria-label={t(`factory.ask.${piece}`)}>
        {SOURCES.map((source) => <Pick key={source} chosen={from === source} title={t(source === "own" && mine ? "factory.from.mine" : `factory.from.${source}`)} text={says[source][0]} more={says[source][1]} onPick={() => onParts({ ...parts, [piece]: source })} />)}
      </div>
      {piece === "engines" && (from === "own" ? <EngineDesign state={state} factory={factory} year={year} power={power} onPower={onPower} /> : <p className="hint">{t("engineKind.hint")}</p>)}
    </>
  );
}

/** The engine that the company develops itself: its kind, its fan and what it is best at. */
function EngineDesign({ state, factory, year, power, onPower }: { state: State; factory: Factory; year: number; power: Power; onPower: (power: Power) => void }) {
  const level = levelOf(state);
  const says = (does: Effect & { appeal: number }): string => [changes(does), does.fuel > 1 && t("engineKind.moreFuel", { percent: Math.round((does.fuel - 1) * 100) }), does.runway > 1 && t("engineKind.longer", { percent: Math.round((does.runway - 1) * 100) }), does.appeal > 0 && t("newAircraft.likes", { percent: Math.round(does.appeal * 100) }), does.appeal < 0 && t("engineKind.loud")].filter(Boolean).join(" ") || t("engineKind.plain");
  const kinds = (later: boolean): ReactNode => POWER_KINDS.filter((kind) => POWER[kind].from > 0 === later).map((kind) => {
    const { cost, months, since, from } = POWER[kind];
    const Icon = POWER_ICONS[kind];
    const locked = since > year ? t("engineKind.since", { year: since }) : from > level ? t("newAircraft.afterFirst") : null;
    return <Pick key={kind} chosen={power.kind === kind} locked={locked} icon={<Icon aria-hidden />} title={t(`engineKind.${kind}.title`)} text={`${t(`engineKind.${kind}.text`)} ${kind === "fan" ? "" : says(POWER[kind])}`} more={factory.engines.includes(kind) ? t("factory.have") : cost ? t("engineKind.extra", { sum: sum(powerCost(state, kind)), count: months }) : undefined} onPick={() => onPower({ ...power, kind })} />;
  });
  return (
    <div className="engine-design">
      <h2>{t("engineKind.ask")}</h2>
      <h3>{t("engineKind.modern")}</h3>
      <div className="sources two" role="group" aria-label={t("engineKind.modern")}>{kinds(false)}</div>
      <h3>{t("engineKind.future")}</h3>
      <div className="sources two" role="group" aria-label={t("engineKind.future")}>{kinds(true)}</div>
      <h3>{t("engineKind.fanAsk")}</h3>
      <div className="kinds" role="group" aria-label={t("engineKind.fanAsk")}>{FANS.map((fan) => <button key={fan} type="button" aria-pressed={power.fan === fan} onClick={() => onPower({ ...power, fan })}>{t(`engineKind.fanSize.${fan}`)}</button>)}</div>
      <p className="hint">{says(FAN[power.fan])}</p>
      <h3>{t("engineKind.aimAsk")}</h3>
      <div className="kinds" role="group" aria-label={t("engineKind.aimAsk")}>{AIMS.map((aim) => <button key={aim} type="button" aria-pressed={power.aim === aim} onClick={() => onPower({ ...power, aim })}>{t(`engineKind.aim.${aim}`)}</button>)}</div>
      <p className="hint">{says(AIM[power.aim])}</p>
    </div>
  );
}

function CabinStep({ state, factory, extras, onExtras, comfort, onComfort }: { state: State; factory: Factory; extras: Extras; onExtras: (extras: Extras) => void; comfort: Plane["comfort"] | null; onComfort: (comfort: Plane["comfort"]) => void }) {
  const level = levelOf(state);
  const { windows, ideas = [] } = extras;
  const waits = (id: Extra): string | null => (EXTRA[id].from <= level ? null : t(EXTRA[id].from === 1 ? "newAircraft.whenReady" : "newAircraft.afterFirst"));
  const costs = (id: Extra): string => (factory.known.includes(id) ? t("factory.have") : workWords(extraCost(state, id), EXTRA[id].months));
  const flip = (idea: Idea): void => { const now = ideas.includes(idea) ? ideas.filter((each) => each !== idea) : [...ideas, idea]; onExtras({ ...(windows ? { windows } : {}), ...(now.length ? { ideas: now } : {}) }); };
  const glass = (next: Extras["windows"]): void => onExtras({ ...(next ? { windows: next } : {}), ...(ideas.length ? { ideas } : {}) });
  return (
    <>
      <h2>{t("newAircraft.windows.ask")}</h2>
      <div className="sources across" role="group" aria-label={t("newAircraft.windows.ask")}>
        <Pick chosen={!windows} title={t("newAircraft.windows.usual")} text={t("newAircraft.windows.usualText")} icon={<i className="pane" />} onPick={() => glass(undefined)} />
        {WINDOWS.map((id) => <Pick key={id} chosen={windows === id} locked={waits(id)} title={t(`newAircraft.windows.${id}`)} text={t("newAircraft.likes", { percent: Math.round(EXTRA[id].appeal * 100) })} more={costs(id)} icon={<i className={`pane is-${id}`} />} onPick={() => glass(id)} />)}
      </div>
      {comfort && (
        <>
          <h2>{t("newAircraft.room.ask")}</h2>
          <div className="sources across" role="group" aria-label={t("newAircraft.room.ask")}>{ROOMS.map((id) => <Pick key={id} chosen={comfort === id} title={t(`newAircraft.room.${id}.title`)} text={t(`newAircraft.room.${id}.text`)} onPick={() => onComfort(id)} />)}</div>
        </>
      )}
      <h2>{t("newAircraft.ideas.ask")}</h2>
      <p className="hint">{t("newAircraft.ideas.hint")}</p>
      <div className="sources two" role="group" aria-label={t("newAircraft.ideas.ask")}>
        {IDEAS.map((id) => { const Icon = IDEA_ICONS[id]; return <Pick key={id} chosen={ideas.includes(id)} locked={waits(id)} icon={ideas.includes(id) ? <Check aria-hidden /> : <Icon aria-hidden />} title={t(`newAircraft.ideas.${id}.title`)} text={`${t(`newAircraft.ideas.${id}.text`)} ${t("newAircraft.likes", { percent: Math.round(EXTRA[id].appeal * 100) })}`} more={costs(id)} onPick={() => flip(id)} />; })}
      </div>
    </>
  );
}

function BuildStep({ desk, design, made, title, onTitle, part, onPart, same, onStart }: { desk: Desk; design: Design; made: Study; title: string; onTitle: (title: string) => void; part: number | null; onPart: (part: number) => void; /** Nothing differs from the aircraft it should better. */ same: boolean; onStart: (part: number) => void }) {
  const { state } = desk;
  const { model, briefs, risky } = made;
  // It shares its buyers with the aircraft that the company builds already.
  const beside = besideOwn(state, made, desk.home.country);
  const wants = made.rate * beside.keeps;
  // The factory builds only so many of them.
  const rate = beside.builds;
  const waits = rate < wants * 0.95;
  const loses = beside.takes.map((each) => ({ name: modelOf(each.model).name, percent: Math.round(each.part * 100) })).filter(({ percent }) => percent > 0);
  const { cost, extra, months } = workOf(state, design, made);
  const last = state.history.slice(-12);
  const earns = last.length ? last.reduce((total, { profit }) => total + profit, 0) / last.length : 0;
  const of = (share: number): { first: number; monthly: number; short: boolean } => {
    const all = (cost * share) / 100 + extra;
    const monthly = (all * (1 - START)) / months;
    return { first: all * START, monthly, short: state.cash - all * START + (earns - monthly) * months < 0 };
  };
  // The largest part that the airline can surely pay for.
  const safe = [...PARTS].reverse().find((each) => !of(each).short) ?? PARTS[0];
  const share = part ?? safe;
  const { first, monthly, short } = of(share);
  const each = marginOf(made) * getsOf(share) / 100;
  const back = Math.round(Math.max(0, (cost * share) / 100 + extra - (waits ? 0 : (made.state + made.first) * beside.keeps * each)) / (rate * each) / 12 + 0.5);
  const lock = buildLock(state, made);
  const already = state.lines.some((line) => line.model === model.id || line.design.name === design.name);
  const { extras } = newWork(state, design);
  return (
    <>
      <h2>{t("newAircraft.build.ask")}</h2>
      <label className="field"><span>{t("newAircraft.build.name")}</span><input type="text" value={title} maxLength={28} onChange={(event) => onTitle(event.target.value)} /></label>
      <ul className="chosen-parts">
        {PIECES.map((piece) => { const Icon = PIECE_ICONS[piece]; return <li key={piece}><Icon aria-hidden /><span>{t(`factory.piece.${piece}`)}</span><b>{t(`factory.short.${design.parts?.[piece] ?? "usual"}`)}{piece === "engines" && design.power && `, ${t(`engineKind.${design.power.kind}.title`)}`}</b></li>; })}
      </ul>
      {isVersion(state, design) && <p className="hint up">{t("factory.again", { percent: Math.round((1 - VERSION.cost) * 100) })}</p>}
      {made.helped > 0 && <p className="hint up">{t(made.state ? "plan.state" : "plan.helped", { percent: Math.round(made.helped * 100), number: made.state })}</p>}
      {briefs.length > 0 && <p className="hint up">{t("plan.briefs", { names: BRIEFS.filter((brief) => briefs.includes(brief.id)).map(airlineOf).join(", "), number: made.first })}</p>}
      {loses.length > 0 && <p className="hint">{t("newAircraft.build.beside", { list: loses.map((each) => t("newAircraft.build.loses", each)).join(", ") })}</p>}
      {waits && <p className="hint">{t(state.factory && state.factory.size >= BUILDS.length ? "newAircraft.build.waitsLargest" : "newAircraft.build.waits", { wants: whole(Math.round(wants)), count: buildsNow(state) })}</p>}
      <h3>{t("plan.part")}</h3>
      <p className="hint">{t("newAircraft.build.share")}</p>
      <div className="kinds parts-of" role="group" aria-label={t("plan.part")}>{PARTS.map((one) => <button key={one} type="button" aria-pressed={share === one} onClick={() => onPart(one)}>{one}%</button>)}</div>
      <dl className="figures">
        <div><dt>{t("plan.now")}</dt><dd>{sum(first)}</dd></div>
        <div><dt>{t("plan.monthly", { count: months })}</dt><dd>{sum(monthly)}</dd></div>
        <div><dt>{t("newAircraft.build.ready")}</dt><dd>{dateOf(state.month + months)}</dd></div>
        <div className="sum"><dt>{t("plan.later")}</dt><dd className="up">{t("plan.about", { sum: sum(rate * each) })}</dd></div>
      </dl>
      <p className={back > 7 ? "hint down" : "hint"}>{back > 15 ? t("plan.never") : t("plan.back", { count: back })} {t(risky ? "plan.risky" : "plan.mayTake")}</p>
      {short && <p className="check warning"><AlertTriangle aria-hidden /> {t(extras.length || extra ? "newAircraft.build.short" : "plan.short")}</p>}
      {lock && <Locked desk={desk} step={lock} />}
      {same ? <p className="hint">{t("newAircraft.build.same")}</p> : already && <p className="hint">{t("newAircraft.build.taken")}</p>}
      <div className="go"><button type="button" className="save wide" disabled={lock !== null || state.cash < first || already || same || !title.trim()} onClick={() => onStart(share)}><Rocket aria-hidden />{t("plan.build", { sum: sum(first) })}</button></div>
    </>
  );
}
