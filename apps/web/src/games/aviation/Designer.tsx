import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Armchair, CheckCircle2, CircleAlert, ClipboardList, Fan, FolderOpen, Fuel, Layers, Maximize2, MapPin, Paintbrush, Pencil, Plane, Plus, Redo2,
  Rocket, Route, Ruler, Save, Trash2, TriangleAlert, Trophy, Undo2, WandSparkles, Weight, Wind, X, ZoomIn, ZoomOut, type LucideIcon
} from "lucide-react";
import { BRIEFS, forBrief, mark, type Brief } from "@isputnik/games-engine/aviation/design/briefs";
import { LIMITS, MAKERS, OWN, TEMPLATES, engineOf, enginesIn } from "@isputnik/games-engine/aviation/design/catalog";
import { TODAY } from "@isputnik/games-engine/aviation/airline/years";
import { EARLY_STARTS, futureThere, materialsIn, teethThere, tipThere } from "@isputnik/games-engine/aviation/design/craft";
import { costOf } from "@isputnik/games-engine/aviation/design/cost";
import { fuelled } from "@isputnik/games-engine/aviation/design/fuel";
import { suggest } from "@isputnik/games-engine/aviation/design/suggest";
import { drawnIn, futureOf, mostThrust, settle } from "@isputnik/games-engine/aviation/design/future";
import { evaluate, type Performance } from "@isputnik/games-engine/aviation/design/performance";
import { tipOf, type Design, type Livery, type Look, type Material, type Nose, type Tech, type TipShape } from "@isputnik/games-engine/aviation/design/types";
import { Viewer, type FlatView, type View } from "./scene/viewer";
import { ApiError } from "../../api";
import { aviationHref, follow } from "../../router";
import { deleteDesign, handIn, saveDesign, type Answers, type Saved } from "./server";
import { loadActive, loadDraft, saveDraft, storeActive } from "./storage";
import { BriefList, BriefPanel, HandedIn, airlineOf, markOf } from "./Briefs";
import { CabinPlan } from "./CabinPlan";
import { Wizard } from "./Wizard";
import { t } from "./text";
import { TECHS, cents, engineName, fixed, money, plain, tens, unit, upTo, whole, wordsOf, type Sign } from "./words";

type Part = "airframe" | "wings" | "propulsion" | "cabin" | "livery";
type Screen = View | "cabin";

const PARTS: { id: Part; icon: LucideIcon }[] = [
  { id: "airframe", icon: Plane },
  { id: "wings", icon: Wind },
  { id: "propulsion", icon: Fan },
  { id: "cabin", icon: Armchair },
  { id: "livery", icon: Paintbrush }
];
const SCREENS: Screen[] = ["perspective", "top", "side", "front", "cabin"];
const tonnes = (kg: number): string => upTo(kg / 1000, kg < 1e5 ? 1 : 0);

/** The design with the parts of a year, and fuel for as far as it can fly with them. */
function inYear(design: Design, year: number): Design {
  const next = fuelled(drawnIn(design, year));
  const { range } = next.result;
  return range === null || range >= design.distance * 0.99 ? next.design : fuelled({ ...next.design, distance: Math.max(LIMITS.distance[0], Math.floor(range / 100) * 100) }).design;
}
/** In place of all there was, the year too: today's design has none. */
const afresh = (design: Design): Partial<Design> => ({ year: undefined, look: undefined, ...design });
type Beginning = keyof typeof EARLY_STARTS;
/** A new aircraft of a size. Those of earlier years are worked out from what was needed then. */
function startIn(id: Beginning, year: number): Design {
  if (year >= TODAY) return TEMPLATES[id];
  const { passengers, distance } = EARLY_STARTS[id];
  const { design } = suggest({ kind: "any", passengers, distance, airport: id === "regional" ? "most" : "large", comfort: "standard", year }, "thrifty");
  return { ...design, livery: TEMPLATES[id].livery };
}

/** The design with its undo history. Moves of one slider count as one step. */
function useDesign(member: string, year: number): { design: Design; change: (patch: Partial<Design>, step: string) => void; undo: (() => void) | null; redo: (() => void) | null } {
  const [history, setHistory] = useState(() => {
    const draft = loadDraft(member) ?? startIn("narrow", year);
    // For an airline of an earlier year the drawing starts with what it can build. Undo brings back the old one.
    const list = year < TODAY && draft.year !== year && !loadActive(member) ? [draft, inYear(draft, year)] : [draft];
    return { list, at: list.length - 1, step: "", when: 0 };
  });
  const design = history.list[history.at]!;
  const change = useCallback((patch: Partial<Design>, step: string) => {
    const when = Date.now();
    setHistory((now) => {
      const settled = settle(now.list[now.at]!, patch);
      if (settled.year === undefined) delete settled.year;
      // Paint and names change no figure; anything else may change the fuel.
      const next = "name" in patch && !("distance" in patch) || ("livery" in patch && !("distance" in patch)) ? settled : fuelled(settled).design;
      const same = step !== "" && step === now.step && when - now.when < 900 && now.at > 0;
      const list = [...now.list.slice(0, same ? now.at : now.at + 1), next].slice(-100);
      return { list, at: list.length - 1, step, when };
    });
  }, []);
  const move = (by: number) => () => setHistory((now) => ({ ...now, at: Math.min(now.list.length - 1, Math.max(0, now.at + by)), step: "" }));
  return { design, change, undo: history.at > 0 ? move(-1) : null, redo: history.at < history.list.length - 1 ? move(1) : null };
}

export function Designer({ year, member, designs: saved, answers, onKept, onFamily }: {
  /** The year it is for the member's airline; today without one. */
  year: number; member: string; designs: Saved[]; answers: Answers; onKept: (patch: { designs?: Saved[]; answers?: Answers }) => void; onFamily: () => void;
}) {
  const { design: drawn, change, undo, redo } = useDesign(member, year);
  const [active, setActive] = useState(() => loadActive(member));
  const brief = BRIEFS.find(({ id }) => id === active) ?? null;
  // While a brief is open the airline sets the distance and the order.
  const design = useMemo(() => (brief ? forBrief(brief, drawn) : drawn), [brief, drawn]);
  const result = useMemo(() => evaluate(design), [design]);
  const marked = useMemo(() => (brief ? mark(brief, design, result) : null), [brief, design, result]);
  const built = design.year ?? TODAY;
  const years = [...new Set([built, year, TODAY])].sort();
  const [listing, setListing] = useState(false);
  const [handed, setHanded] = useState<{ score: number; before: number | null } | null>(null);
  const [part, setPart] = useState<Part>("airframe");
  const [screen, setScreen] = useState<Screen>("perspective");
  const [measuring, setMeasuring] = useState(true);
  const [library, setLibrary] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [broken, setBroken] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const strip = useRef<Partial<Record<FlatView, HTMLCanvasElement>>>({});
  const latest = useRef({ design, result });

  useEffect(() => {
    let made: Viewer;
    try {
      made = new Viewer(host.current!);
    } catch (error) {
      console.error(error);
      setBroken(true);
      return;
    }
    viewer.current = made;
    made.update(latest.current.design, latest.current.result);
    made.setStrip(strip.current);
    return () => {
      viewer.current = null;
      made.dispose();
    };
  }, []);

  // A slider can move several times between two pictures: draw the last only.
  useEffect(() => {
    latest.current = { design, result };
    const frame = requestAnimationFrame(() => viewer.current?.update(design, result));
    const timer = setTimeout(() => { if (!saveDraft(member, design)) setNotice({ text: t("designer.notKept"), bad: true }); }, 400);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [design, result, member]);

  useEffect(() => { if (screen !== "cabin") viewer.current?.setView(screen); }, [screen]);
  useEffect(() => { viewer.current?.setMeasuring(measuring); }, [measuring]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      if (event.key === "Escape") { setLibrary(false); setWizard(false); setListing(false); setHanded(null); }
      if (!(event.ctrlKey || event.metaKey) || (event.target instanceof HTMLInputElement && event.target.type === "text")) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey && undo) { event.preventDefault(); undo(); }
      if ((key === "y" || (key === "z" && event.shiftKey)) && redo) { event.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [undo, redo]);

  const open = (next: Design): void => {
    change(afresh(next), "");
    setLibrary(false);
    setWizard(false);
    if (screen === "cabin") setScreen("perspective");
    requestAnimationFrame(() => requestAnimationFrame(() => viewer.current?.reset()));
  };
  /** One of the member's own: with the parts of the year being drawn in, where that is the airline's. */
  const openOwn = (next: Design): void => {
    const other = built === year && year < TODAY && next.year !== year;
    open(other ? inYear(next, year) : next);
    if (other) setNotice({ text: t("designer.redrawn", { year }) });
  };
  const save = async (): Promise<void> => {
    try {
      const { again, ...entry } = await saveDesign(design);
      onKept({ designs: [entry, ...saved.filter(({ id }) => id !== entry.id)] });
      setNotice({ text: t(again ? "designer.savedAgain" : "designer.savedNow", { name: design.name }) });
    } catch (error) {
      setNotice({ text: t(error instanceof ApiError && error.status === 409 ? "designer.full" : "designer.unable"), bad: true });
    }
  };
  const work = (id: string | null): void => {
    setActive(id);
    storeActive(member, id);
  };
  const best = brief && answers[brief.id] ? markOf(brief, answers[brief.id]!).score : null;
  const hand = async (): Promise<void> => {
    if (!brief || !marked || marked.score === null) return;
    try {
      const { score, before } = await handIn(brief.id, design);
      if (before === null || score > before) onKept({ answers: { ...answers, [brief.id]: design } });
      setHanded({ score, before });
    } catch {
      setNotice({ text: t("designer.unableHandIn"), bad: true });
    }
  };
  const remove = async (id: string): Promise<void> => {
    try {
      await deleteDesign(id);
      onKept({ designs: saved.filter((item) => item.id !== id) });
    } catch {
      setNotice({ text: t("designer.unableDelete"), bad: true });
    }
  };

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href={aviationHref(false)} onClick={(event) => follow(event, aviationHref(false))} title={t("designer.toAirline")} aria-label={t("designer.toAirline")}><Plane aria-hidden />Aviation Dynasty</a>
        <button type="button" className="plain" onClick={() => setLibrary(true)}><FolderOpen aria-hidden />{t("designer.designs")}</button>
        <button type="button" className="plain helper" onClick={() => setListing(true)} aria-label={t("briefs.title")} title={t("briefs.title")}><ClipboardList aria-hidden /><span>{t("designer.briefs")}</span></button>
        {!brief && <button type="button" className="plain helper" onClick={() => setWizard(true)} aria-label={t("designer.help")} title={t("designer.help")}><WandSparkles aria-hidden /><span>{t("designer.help")}</span></button>}
        <button type="button" className="plain helper" onClick={onFamily} aria-label={t("family.title")} title={t("family.title")}><Trophy aria-hidden /><span>{t("family.title")}</span></button>
        <span className="gap" />
        <button type="button" className="plain square" onClick={undo ?? undefined} disabled={!undo} aria-label={t("designer.undo")} title={t("designer.undo")}><Undo2 aria-hidden /></button>
        <button type="button" className="plain square" onClick={redo ?? undefined} disabled={!redo} aria-label={t("designer.redo")} title={t("designer.redo")}><Redo2 aria-hidden /></button>
        <span className="mode">{brief ? <><ClipboardList aria-hidden />{airlineOf(brief)}</> : <><Pencil aria-hidden />{t("designer.creative")}</>}</span>
        <button type="button" className="save" aria-label={t("designer.save")} onClick={() => void save()}><Save aria-hidden /><span>{t("designer.save")}</span></button>
      </header>

      <aside className="left">
        <input className="name" type="text" value={design.name} maxLength={40} aria-label={t("designer.name")} onChange={(event) => change({ name: event.target.value }, "name")} />
        {years.length > 1 && !brief && (
          <div className="when">
            <Pick name={t("designer.builtIn")} value={String(built)} options={years.map((each) => [String(each), each === TODAY ? t("designer.now") : String(each)])} onChange={(value) => change(afresh(inYear(design, Number(value))), "")} />
            <p className="hint">{built > year ? t("designer.tooNew", { year }) : t("designer.ofYear", { year: built })}</p>
          </div>
        )}
        <nav className="parts" aria-label={t("designer.parts")}>
          {PARTS.map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-current={part === id} onClick={() => setPart(id)}><Icon aria-hidden />{t(`part.${id}`)}</button>
          ))}
        </nav>
        <section className="controls" aria-label={t(`part.${part}`)}>
          <Controls brief={brief} part={part} design={design} result={result} change={change} />
        </section>
      </aside>

      <main className="centre">
        <div className="stage">
          <div className="canvas" ref={host} hidden={broken} />
          {broken && <p className="broken">{t("designer.no3d")}</p>}
          {screen === "cabin" && <CabinPlan design={design} result={result} />}
          <div className="views" role="group" aria-label={t("designer.view")}>
            {SCREENS.map((id) => <button key={id} type="button" aria-pressed={screen === id} onClick={() => setScreen(id)}>{t(`screen.${id}`)}</button>)}
          </div>
          {screen !== "cabin" && !broken && (
            <div className="tools" role="group" aria-label={t("designer.picture")}>
              <button type="button" aria-pressed={measuring} aria-label={t("designer.measurements")} title={t("designer.measurements")} onClick={() => setMeasuring(!measuring)}><Ruler aria-hidden /></button>
              <button type="button" aria-label={t("designer.zoomIn")} title={t("designer.zoomIn")} onClick={() => viewer.current?.zoom(1.25)}><ZoomIn aria-hidden /></button>
              <button type="button" aria-label={t("designer.zoomOut")} title={t("designer.zoomOut")} onClick={() => viewer.current?.zoom(0.8)}><ZoomOut aria-hidden /></button>
              <button type="button" aria-label={t("designer.whole")} title={t("designer.whole")} onClick={() => viewer.current?.reset()}><Maximize2 aria-hidden /></button>
            </div>
          )}
          {marked && <button type="button" className="brief-chip" onClick={() => document.getElementById("brief")?.scrollIntoView()}>{marked.score === null ? t("briefs.left", { count: marked.limits.filter(({ met }) => !met).length + (marked.flies ? 0 : 1) + (marked.sound ? 0 : 1) }) : t("points", { count: marked.score })}</button>}
          {notice && <p className={notice.bad ? "notice bad" : "notice"} role="status">{notice.text}</p>}
        </div>
        <div className="strip">
          {(["side", "top", "front"] as const).map((view) => (
            <button key={view} type="button" onClick={() => setScreen(view)} aria-label={t(`screen.${view}`)}>
              <canvas ref={(canvas) => { if (canvas) strip.current[view] = canvas; else delete strip.current[view]; }} />
              <span>{t(`screen.${view}`)}</span>
            </button>
          ))}
        </div>
      </main>

      <Figures result={result} design={design} change={change} order={brief?.fleet ?? null}>
        {brief && marked && <BriefPanel brief={brief} marked={marked} range={result.range} best={best} onHandIn={() => void hand()} onLeave={() => work(null)} />}
      </Figures>

      {listing && <BriefList answers={answers} active={active} onClose={() => setListing(false)} onTake={(next, from) => { work(next.id); setListing(false); setPart("airframe"); open(drawnIn(from, TODAY)); }} />}
      {handed && brief && <HandedIn brief={brief} {...handed} onStay={() => setHanded(null)} onList={() => { setHanded(null); setListing(true); }} />}
      {wizard && <Wizard year={built} onClose={() => setWizard(false)} onPick={(next) => { setPart("airframe"); open(next); }} />}
      {library && (
        <div className="veil" onClick={(event) => { if (event.target === event.currentTarget) setLibrary(false); }}>
          <div className="library" role="dialog" aria-modal="true" aria-labelledby="library-title">
            <header><h2 id="library-title">{t("designer.designs")}</h2><button type="button" className="plain square" autoFocus aria-label={t("close")} onClick={() => setLibrary(false)}><X aria-hidden /></button></header>
            <h3>{t("designer.new")}</h3>
            <div className="starts">
              {(["regional", "narrow", "wide", "jumbo"] as const).filter((id) => EARLY_STARTS[id].from <= built).map((id) => (
                <button key={id} type="button" onClick={() => open(startIn(id, built))}><Plus aria-hidden /><b>{t(`start.${id}`)}</b><small>{t("seatsCount", { count: built < TODAY ? EARLY_STARTS[id].passengers : evaluate(TEMPLATES[id]).cabin.seats })}</small></button>
              ))}
            </div>
            {futureThere(built) && <><h3>{t("designer.newFuture")}</h3>
            <div className="starts">
              {(["strut", "blended", "tail"] as const).map((id) => (
                <button key={id} type="button" onClick={() => open(TEMPLATES[id])}><Rocket aria-hidden /><b>{t(`start.${id}`)}</b><small>{t("seatsCount", { count: evaluate(TEMPLATES[id]).cabin.seats })}</small></button>
              ))}
            </div></>}
            <h3>{t("designer.saved")}</h3>
            {saved.length === 0 ? <p className="empty">{t("designer.nothing")}</p> : (
              <ul>{saved.map((item) => <SavedRow key={item.id} item={item} onOpen={() => openOwn(item.design)} onDelete={() => void remove(item.id)} />)}</ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SavedRow({ item, onOpen, onDelete }: { item: Saved; onOpen: () => void; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  const { cabin, range } = useMemo(() => evaluate(item.design), [item.design]);
  return (
    <li>
      <button type="button" className="open" onClick={onOpen}>
        <b>{item.design.name}</b>
        <small>{item.design.year && `${item.design.year}, `}{t("seatsCount", { count: cabin.seats })}{range === null ? "" : `, ${unit("km", tens(range))}`}</small>
      </button>
      {asking ? (
        <><button type="button" className="danger" onClick={onDelete}>{t("designer.delete")}</button><button type="button" className="plain" onClick={() => setAsking(false)}>{t("keepIt")}</button></>
      ) : <button type="button" className="plain square" aria-label={t("designer.deleteIt", { name: item.design.name })} onClick={() => setAsking(true)}><Trash2 aria-hidden /></button>}
    </li>
  );
}

/** Marks a part nobody has flown yet. */
function Tomorrow({ children }: { children: ReactNode }) {
  return <p className="tomorrow"><Rocket aria-hidden /><span><b>{t("designer.future")}</b> {children}</span></p>;
}

/** A shape's own size comes with it: a tube's length and width would make a
 *  blended wing far too big. */
function reshaped(design: Design, body: Design["body"]): Partial<Design> {
  if (body === design.body) return {};
  const to = body === "blended" ? TEMPLATES.blended : TEMPLATES.wide;
  return { body, length: to.length, diameter: to.diameter, span: to.span, area: to.area, sweep: to.sweep, engine: to.engine, engines: to.engines, place: to.place, distance: design.distance, cruiseMach: to.cruiseMach, businessRows: to.businessRows };
}

/** Wing tips: what each counts as in the figures, and the shape kept beside it
 *  when the figures alone wouldn't tell. */
const TIPS: Record<TipShape, { counts: Design["tip"]; drawn?: TipShape }> = {
  plain: { counts: "none" },
  fin: { counts: "winglet" },
  split: { counts: "winglet", drawn: "split" },
  curl: { counts: "winglet", drawn: "curl" },
  fence: { counts: "winglet", drawn: "fence" },
  raked: { counts: "raked" }
};
const NOSES: Nose[] = ["round", "smooth", "wedge", "long", "tall"];

/** The look with a part changed; none at all when nothing is left of it. */
function lookWith({ look }: Design, patch: Look): Look | undefined {
  const next = Object.fromEntries(Object.entries({ ...look, ...patch }).filter(([, value]) => value !== undefined)) as Look;
  return Object.keys(next).length ? next : undefined;
}

type Change = (patch: Partial<Design>, step: string) => void;

function Controls({ brief, part, design, result, change }: { brief: Brief | null; part: Part; design: Design; result: Performance; change: Change }) {
  const slider = (key: keyof typeof LIMITS, name: string, unit: Sign | "", step: number, show: { factor?: number; digits?: number } = {}): ReactNode => (
    <Slider key={key} name={name} unit={unit} step={step} limits={key === "ownThrust" ? [LIMITS.ownThrust[0], mostThrust(design)] : LIMITS[key]} value={design[key]} factor={show.factor} digits={show.digits} onChange={(value) => change({ [key]: value }, key)} />
  );
  const engine = engineOf(design);
  const { year = TODAY } = design;
  const offered = enginesIn(year);
  if (part === "airframe") return (
    <>
      {futureThere(year) && <Pick name={t("shape.name")} value={design.body} options={[["tube", t("shape.tube")], ["blended", t("shape.blended")]]} onChange={(value) => change(reshaped(design, value as Design["body"]), "")} />}
      {design.body === "blended" && <Tomorrow>{t("future.blended.about")}</Tomorrow>}
      {brief ? <p className="hint">{t("designer.flies", { airline: airlineOf(brief), distance: unit("km", whole(brief.distance)) })}</p> : slider("distance", t("size.distance"), "km", 100)}
      {slider("length", t("size.length"), "m", 0.5, { digits: 1 })}
      {design.body === "blended" ? slider("diameter", t("size.bodyWidth"), "m", 0.05, { factor: 3, digits: 1 }) : slider("diameter", t("size.diameter"), "m", 0.05, { digits: 2 })}
      {design.body === "tube" && <Choice name={t("nose.name")} value={design.look?.nose ?? ""} options={[["", t("nose.classic")], ...NOSES.map((id) => [id, t(`nose.${id}`)])]} onChange={(value) => change({ look: lookWith(design, { nose: (value || undefined) as Nose | undefined }) }, "")} />}
      <Choice name={t("material.name")} value={design.material} options={materialsIn(year).map((id) => [id, t(`material.${id}`)])} onChange={(value) => change({ material: value as Material }, "")} />
    </>
  );
  if (part === "wings") return (
    <>
      {slider("span", t("size.span"), "m", 0.5, { digits: 1 })}
      {slider("area", t("size.area"), "m2", 1)}
      {slider("sweep", t("size.sweep"), "degree", 1)}
      {tipThere("winglet", year) && <Choice name={t("tip.name")} value={tipOf(design)} options={(Object.keys(TIPS) as TipShape[]).filter((id) => tipThere(TIPS[id].counts, year)).map((id) => [id, t(`tip.${id}`)])} onChange={(value) => change({ tip: TIPS[value as TipShape].counts, look: lookWith(design, { tip: TIPS[value as TipShape].drawn }) }, "")} />}
      {tipThere("winglet", year) && <p className="hint">{t("tip.hint")}</p>}
      {design.body === "tube" && futureThere(year) && <Pick name={t("held.name")} value={design.strut ? "strut" : "itself"} options={[["itself", t("held.itself")], ["strut", t("held.strut")]]} onChange={(value) => change({ strut: value === "strut" }, "")} />}
      {design.strut && <Tomorrow>{t("future.strut.about")}</Tomorrow>}
      <p className="hint">{t("designer.aspect", { value: fixed(result.layout.aspect, 1) })}</p>
    </>
  );
  if (part === "propulsion") return (
    <>
      <label className="field"><span>{t("engine.name")}</span>
        <select value={design.engine} onChange={(event) => change({ engine: event.target.value, ...(event.target.value === OWN && design.engine !== OWN ? { ownThrust: Math.min(mostThrust(design), Math.max(LIMITS.ownThrust[0], engine.thrust)) } : {}) }, "")}>
          <option value={OWN}>{t("engine.develop")}</option>
          {MAKERS.filter((maker) => offered.some((item) => item.maker === maker)).map((maker) => (
            <optgroup key={maker} label={maker}>{offered.filter((item) => item.maker === maker).map((item) => <option key={item.id} value={item.id}>{engineName(item)}, {unit("kN", item.thrust)}</option>)}</optgroup>
          ))}
        </select>
      </label>
      {design.engine === OWN && (
        <>
          <Pick name={t("tech.name")} value={design.ownTech} options={TECHS.map((id) => [id, t(`tech.${id}.name`)])} onChange={(value) => change({ ownTech: value as Tech }, "")} />
          <p className="hint">{t(`tech.${design.ownTech}.about`)}</p>
          {slider("ownThrust", t("size.thrust"), "kN", 5)}
        </>
      )}
      {engine.open ? <Tomorrow>{t("future.open.about")}</Tomorrow>
        : teethThere(year) && <Pick name={t("edge.name")} value={design.look?.chevrons ? "teeth" : "smooth"} options={[["smooth", t("edge.smooth")], ["teeth", t("edge.teeth")]]} onChange={(value) => change({ look: lookWith(design, { chevrons: value === "teeth" || undefined }) }, "")} />}
      <p className="hint">{t("engine.about", { fan: fixed(engine.fan, 2), weight: tonnes(engine.weight), price: money(engine.price) })}</p>
      <Pick name={t("engine.many")} value={String(design.engines)} options={[["2", t("engine.two")], ["4", t("engine.four")]]} onChange={(value) => change({ engines: value === "4" ? 4 : 2 }, "")} />
      {design.body === "blended"
        ? <p className="hint">{t("engine.onBack")}</p>
        : <Choice name={t("place.name")} value={design.place} options={[["wing", t("place.wing")], ["tail", t("place.tail")], ...(futureThere(year) ? [["buried", t("place.buried")]] : [])]} onChange={(value) => change({ place: value as Design["place"] }, "")} />}
      {design.place === "buried" && <Tomorrow>{t("future.buried.about")}</Tomorrow>}
      {slider("cruiseMach", t("size.cruise"), "mach", 0.01, { digits: 2 })}
      <p className="hint">{t("designer.tanked", { fuel: tonnes(result.fuel), tank: tonnes(result.tank), distance: tens(design.distance) })}</p>
    </>
  );
  if (part === "cabin") return (
    <>
      {slider("businessRows", t("size.business"), "", 1)}
      {slider("pitch", t("size.pitch"), "in", 1)}
      {slider("seatWidth", t("size.seatWidth"), "in", 0.5, { digits: 1 })}
      <p className="hint">{t(design.body === "blended" ? "designer.seatsWide" : "designer.seatsRound", { business: result.cabin.business, economy: result.cabin.economy })}</p>
    </>
  );
  const paint = (patch: Partial<Livery>, step: string): void => change({ livery: { ...design.livery, ...patch } }, step);
  return (
    <>
      <label className="field"><span>{t("paint.title")}</span><input type="text" value={design.livery.title} maxLength={24} onChange={(event) => paint({ title: event.target.value }, "title")} /></label>
      {(["base", "tail", "accent", "belly"] as const).map((key) => (
        <label key={key} className="field colour"><span>{t(`paint.${key}`)}</span><input type="color" value={design.livery[key]} onChange={(event) => paint({ [key]: event.target.value }, key)} /></label>
      ))}
    </>
  );
}

function Slider({ name, unit, step, limits, value, factor = 1, digits = 0, onChange }: {
  name: string; unit: Sign | ""; step: number; limits: readonly [number, number]; value: number; factor?: number; digits?: number; onChange: (value: number) => void;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  const [low, high] = limits;
  const commit = (): void => {
    const number = Number(typing?.replace(",", ".")) / factor;
    if (typing !== null && typing.trim() !== "" && Number.isFinite(number)) onChange(Math.min(high, Math.max(low, number)));
    setTyping(null);
  };
  return (
    <div className="slider">
      <span>{name}</span>
      <label className="number">
        <input type="text" inputMode="decimal" aria-label={t("typed", { name })} value={typing ?? plain(value * factor, digits)} onChange={(event) => setTyping(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") commit(); }} />
        {unit && <i>{t(`sign.${unit}`)}</i>}
      </label>
      <input type="range" aria-label={name} min={low} max={high} step={step} value={value} style={{ "--at": `${((value - low) / (high - low)) * 100}%` } as React.CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

function Choice({ name, value, options, onChange }: { name: string; value: string; options: string[][]; onChange: (value: string) => void }) {
  return (
    <label className="field"><span>{name}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([id, words]) => <option key={id} value={id}>{words}</option>)}</select>
    </label>
  );
}

function Pick({ name, value, options, onChange }: { name: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <div className="field"><span>{name}</span>
      <div className="pick" role="group" aria-label={name}>{options.map(([id, words]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{words}</button>)}</div>
    </div>
  );
}

type Heavy = keyof NonNullable<Performance["weights"]>;

function Figures({ result, design, change, order, children }: { result: Performance; design: Design; change: Change; order: number | null; children?: ReactNode }) {
  const none = "—";
  const rows: [LucideIcon, string, string][] = [
    [Armchair, t("seats"), whole(result.cabin.seats)],
    [MapPin, t("fact.range"), result.range === null ? none : unit("km", tens(result.range))],
    [Weight, t("fact.empty"), result.emptyWeight === null ? none : unit("t", tonnes(result.emptyWeight))],
    [Weight, t("fact.takeoff"), result.takeoffWeight === null ? none : unit("t", tonnes(result.takeoffWeight))],
    [Fan, t("fact.thrust"), unit("kN", whole(result.thrust))],
    [Route, t("fact.runway"), result.runway === null ? none : unit("m", tens(result.runway))],
    [Fuel, t("fact.perSeat"), result.fuelPerSeat === null ? none : unit("per100", fixed(result.fuelPerSeat, 2))],
    [Wind, t("fact.speed"), unit("kmh", whole(result.cruiseSpeed))]
  ];
  const future = futureOf(design);
  const cost = costOf(design, result);
  const worst = result.findings[0]?.severity;
  const title = worst === "error" ? t("check.no") : worst === "warning" ? t("check.problems") : t("check.ready");
  const Mark = worst === "error" ? CircleAlert : worst === "warning" ? TriangleAlert : CheckCircle2;
  return (
    <aside className="right">
      {children}
      <h2>{t("designer.performance")}</h2>
      <dl className="figures">{rows.map(([Icon, name, value]) => <div key={name}><Icon aria-hidden /><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <p className="hint">{t("designer.estimates", { gate: result.gate })}{result.cruiseAltitude !== null && ` ${t("designer.altitude", { height: fixed(result.cruiseAltitude / 1000, 1) })}`}</p>
      {future.length > 0 && <Tomorrow>{future.map((what) => t(`future.${what}.name`)).join(", ")}. {t("designer.noReal")}</Tomorrow>}
      <h2>{t("designer.check")}</h2>
      <div className={`check ${worst ?? "good"}`} role="status">
        <p><Mark aria-hidden /><b>{title}</b></p>
        {result.findings.length > 0 && <ul>{result.findings.map((finding) => <li key={finding.code}>{wordsOf(finding)}</li>)}</ul>}
      </div>
      <h2>{t("cost.title")}</h2>
      {order !== null ? <p className="hint">{t("cost.order", { number: whole(order) })}</p> : <Slider name={t("cost.many")} unit="" step={50} limits={LIMITS.fleet} value={design.fleet} onChange={(fleet) => change({ fleet }, "fleet")} />}
      {cost && (
        <>
          <dl className="figures plain-figures">
            <div><dt>{t("cost.airframe")}</dt><dd>{money(cost.airframe)}</dd></div>
            {cost.engine > 0 && <div><dt>{t("cost.engine")}</dt><dd>{money(cost.engine)}</dd></div>}
            <div><dt>{t("cost.each")}</dt><dd>{money(cost.body)}</dd></div>
            <div><dt>{t("cost.power")}</dt><dd>{money(cost.power)}</dd></div>
            <div><dt>{t("cost.even")}</dt><dd>{money(cost.price)}</dd></div>
            <div><dt>{t("cost.seat")}</dt><dd>{cents(cost.perSeat)}</dd></div>
          </dl>
          <p className="hint">{t("cost.hint", { fuel: cents(cost.fuelPerSeat), own: cents(cost.ownPerSeat) })}</p>
        </>
      )}
      {result.weights && result.emptyWeight && (
        <>
          <h2><Layers aria-hidden />{t("weight.title")}</h2>
          <ul className="weights">
            {(Object.entries(result.weights) as [Heavy, number][]).sort((a, b) => b[1] - a[1]).map(([key, kg]) => (
              <li key={key}><span>{t(`weight.${key}`)}</span><i style={{ width: `${(kg / result.emptyWeight!) * 180}%` }} /><b>{unit("t", tonnes(kg))}</b></li>
            ))}
          </ul>
          <p className="hint">{t("material.structure", { material: t(`material.${design.material}`) })}</p>
        </>
      )}
    </aside>
  );
}
