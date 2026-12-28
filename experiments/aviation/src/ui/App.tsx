import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Armchair, CheckCircle2, CircleAlert, ClipboardList, Fan, FolderOpen, Fuel, Layers, Maximize2, MapPin, Paintbrush, Pencil, Plane, Plus, Redo2,
  Rocket, Route, Ruler, Save, Trash2, TriangleAlert, Undo2, WandSparkles, Weight, Wind, X, ZoomIn, ZoomOut, type LucideIcon
} from "lucide-react";
import { BRIEFS, forBrief, mark, type Brief } from "../engine/briefs.ts";
import { ENGINES, LIMITS, MAKERS, OWN, TEMPLATES, engineOf } from "../engine/catalog.ts";
import { costOf } from "../engine/cost.ts";
import { fuelled } from "../engine/fuel.ts";
import { futureOf, settle } from "../engine/future.ts";
import { evaluate, type Performance } from "../engine/performance.ts";
import { tipOf, type Design, type Livery, type Look, type Material, type Nose, type Tech, type TipShape } from "../engine/types.ts";
import { Viewer, type FlatView, type View } from "../scene/viewer.ts";
import { loadBriefs, loadDraft, loadSaved, newId, saveDraft, storeBriefs, storeSaved, type Saved } from "../storage.ts";
import { BriefList, BriefPanel, HandedIn, airlineOf, markOf } from "./Briefs.tsx";
import { CabinPlan } from "./CabinPlan.tsx";
import { Wizard } from "./Wizard.tsx";
import { FUTURE, TECH, money, tens, whole, wordsOf } from "./words.ts";

type Part = "airframe" | "wings" | "propulsion" | "cabin" | "livery";
type Screen = View | "cabin";

const PARTS: { id: Part; name: string; icon: LucideIcon }[] = [
  { id: "airframe", name: "Airframe", icon: Plane },
  { id: "wings", name: "Wings", icon: Wind },
  { id: "propulsion", name: "Propulsion", icon: Fan },
  { id: "cabin", name: "Cabin", icon: Armchair },
  { id: "livery", name: "Livery", icon: Paintbrush }
];
const SCREENS: { id: Screen; name: string }[] = [
  { id: "perspective", name: "Perspective" }, { id: "top", name: "Top" }, { id: "side", name: "Side" }, { id: "front", name: "Front" }, { id: "cabin", name: "Cabin" }
];
const MATERIALS: Record<Material, string> = { aluminium: "Aluminium", lithium: "Aluminium-lithium", composite: "Composite" };
const tonnes = (kg: number): string => (kg / 1000).toLocaleString("en-GB", { maximumFractionDigits: kg < 1e5 ? 1 : 0 });

/** The design with its undo history. Moves of one slider count as one step. */
function useDesign(): { design: Design; change: (patch: Partial<Design>, step: string) => void; undo: (() => void) | null; redo: (() => void) | null } {
  const [history, setHistory] = useState(() => ({ list: [loadDraft() ?? TEMPLATES.narrow], at: 0, step: "", when: 0 }));
  const design = history.list[history.at]!;
  const change = useCallback((patch: Partial<Design>, step: string) => {
    const when = Date.now();
    setHistory((now) => {
      const settled = settle(now.list[now.at]!, patch);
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

export function App() {
  const { design: drawn, change, undo, redo } = useDesign();
  const [briefs, setBriefs] = useState(loadBriefs);
  const brief = BRIEFS.find(({ id }) => id === briefs.active) ?? null;
  // While a brief is open the airline sets the distance and the order.
  const design = useMemo(() => (brief ? forBrief(brief, drawn) : drawn), [brief, drawn]);
  const result = useMemo(() => evaluate(design), [design]);
  const marked = useMemo(() => (brief ? mark(brief, design, result) : null), [brief, design, result]);
  const [listing, setListing] = useState(false);
  const [handed, setHanded] = useState<{ score: number; before: number | null } | null>(null);
  const [part, setPart] = useState<Part>("airframe");
  const [screen, setScreen] = useState<Screen>("perspective");
  const [measuring, setMeasuring] = useState(true);
  const [library, setLibrary] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [saved, setSaved] = useState<Saved[]>(loadSaved);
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
    // For measuring from the console: viewer.benchmark().
    (window as unknown as { viewer?: Viewer }).viewer = made;
    return () => {
      viewer.current = null;
      made.dispose();
    };
  }, []);

  // A slider can move several times between two pictures: draw the last only.
  useEffect(() => {
    latest.current = { design, result };
    const frame = requestAnimationFrame(() => viewer.current?.update(design, result));
    const timer = setTimeout(() => { if (!saveDraft(design)) setNotice({ text: "This browser would not keep your changes.", bad: true }); }, 400);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [design, result]);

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
    change(next, "");
    setLibrary(false);
    setWizard(false);
    if (screen === "cabin") setScreen("perspective");
    requestAnimationFrame(() => requestAnimationFrame(() => viewer.current?.reset()));
  };
  const save = (): void => {
    const same = saved.find((item) => item.design.name === design.name);
    const entry: Saved = { id: same?.id ?? newId(), savedAt: new Date().toISOString(), design };
    const list = [entry, ...saved.filter((item) => item !== same)];
    if (!storeSaved(list)) return setNotice({ text: "Unable to save: this browser's storage is full or switched off.", bad: true });
    setSaved(list);
    setNotice({ text: same ? `${design.name} saved again.` : `${design.name} saved. Your airline can build it, under Makers.` });
  };
  const keep = (active: string | null, answers = briefs.answers): void => {
    setBriefs({ active, answers });
    if (!storeBriefs(active, answers)) setNotice({ text: "This browser would not keep your answer.", bad: true });
  };
  const best = brief && briefs.answers[brief.id] ? markOf(brief, briefs.answers[brief.id]!).score : null;
  const handIn = (): void => {
    if (!brief || !marked || marked.score === null) return;
    setHanded({ score: marked.score, before: best });
    if (best === null || marked.score > best) keep(brief.id, { ...briefs.answers, [brief.id]: design });
  };
  const remove = (id: string): void => {
    const list = saved.filter((item) => item.id !== id);
    if (storeSaved(list)) setSaved(list);
  };

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="#airline" title="To the airline" aria-label="Aviation Dynasty, to the airline"><Plane aria-hidden />Aviation Dynasty</a>
        <button type="button" className="plain" onClick={() => setLibrary(true)}><FolderOpen aria-hidden />Designs</button>
        <button type="button" className="plain helper" onClick={() => setListing(true)} aria-label="Airline briefs" title="Airline briefs"><ClipboardList aria-hidden /><span>Briefs</span></button>
        {!brief && <button type="button" className="plain helper" onClick={() => setWizard(true)} aria-label="Help me design" title="Help me design"><WandSparkles aria-hidden /><span>Help me design</span></button>}
        <span className="gap" />
        <button type="button" className="plain square" onClick={undo ?? undefined} disabled={!undo} aria-label="Undo" title="Undo"><Undo2 aria-hidden /></button>
        <button type="button" className="plain square" onClick={redo ?? undefined} disabled={!redo} aria-label="Redo" title="Redo"><Redo2 aria-hidden /></button>
        <span className="mode">{brief ? <><ClipboardList aria-hidden />{airlineOf(brief)}</> : <><Pencil aria-hidden />Creative Mode</>}</span>
        <button type="button" className="save" onClick={save}><Save aria-hidden /><span>Save<span className="long"> design</span></span></button>
      </header>

      <aside className="left">
        <input className="name" type="text" value={design.name} maxLength={40} aria-label="Aircraft name" onChange={(event) => change({ name: event.target.value }, "name")} />
        <nav className="parts" aria-label="Parts of the aircraft">
          {PARTS.map(({ id, name, icon: Icon }) => (
            <button key={id} type="button" aria-current={part === id} onClick={() => setPart(id)}><Icon aria-hidden />{name}</button>
          ))}
        </nav>
        <section className="controls" aria-label={PARTS.find((item) => item.id === part)!.name}>
          <Controls brief={brief} part={part} design={design} result={result} change={change} />
        </section>
      </aside>

      <main className="centre">
        <div className="stage">
          <div className="canvas" ref={host} hidden={broken} />
          {broken && <p className="broken">This browser could not start 3D graphics. The figures and the cabin plan still work.</p>}
          {screen === "cabin" && <CabinPlan design={design} result={result} />}
          <div className="views" role="group" aria-label="View">
            {SCREENS.map(({ id, name }) => <button key={id} type="button" aria-pressed={screen === id} onClick={() => setScreen(id)}>{name}</button>)}
          </div>
          {screen !== "cabin" && !broken && (
            <div className="tools" role="group" aria-label="Picture">
              <button type="button" aria-pressed={measuring} aria-label="Measurements" title="Measurements" onClick={() => setMeasuring(!measuring)}><Ruler aria-hidden /></button>
              <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => viewer.current?.zoom(1.25)}><ZoomIn aria-hidden /></button>
              <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => viewer.current?.zoom(0.8)}><ZoomOut aria-hidden /></button>
              <button type="button" aria-label="Show the whole aircraft" title="Show the whole aircraft" onClick={() => viewer.current?.reset()}><Maximize2 aria-hidden /></button>
            </div>
          )}
          {marked && <button type="button" className="brief-chip" onClick={() => document.getElementById("brief")?.scrollIntoView()}>{marked.score === null ? `${marked.limits.filter(({ met }) => !met).length + (marked.flies ? 0 : 1) + (marked.sound ? 0 : 1)} left to meet` : `${marked.score} points`}</button>}
          {notice && <p className={notice.bad ? "notice bad" : "notice"} role="status">{notice.text}</p>}
        </div>
        <div className="strip">
          {(["side", "top", "front"] as const).map((view) => (
            <button key={view} type="button" onClick={() => setScreen(view)} aria-label={`Open the ${view} view`}>
              <canvas ref={(canvas) => { if (canvas) strip.current[view] = canvas; else delete strip.current[view]; }} />
              <span>{view[0]!.toUpperCase() + view.slice(1)}</span>
            </button>
          ))}
        </div>
      </main>

      <Figures result={result} design={design} change={change} order={brief?.fleet ?? null}>
        {brief && marked && <BriefPanel brief={brief} marked={marked} range={result.range} best={best} onHandIn={handIn} onLeave={() => keep(null)} />}
      </Figures>

      {listing && <BriefList answers={briefs.answers} active={briefs.active} onClose={() => setListing(false)} onTake={(next, from) => { keep(next.id); setListing(false); setPart("airframe"); open(from); }} />}
      {handed && brief && <HandedIn brief={brief} {...handed} onStay={() => setHanded(null)} onList={() => { setHanded(null); setListing(true); }} />}
      {wizard && <Wizard onClose={() => setWizard(false)} onPick={(next) => { setPart("airframe"); open(next); }} />}
      {library && (
        <div className="veil" onClick={(event) => { if (event.target === event.currentTarget) setLibrary(false); }}>
          <div className="library" role="dialog" aria-modal="true" aria-labelledby="library-title">
            <header><h2 id="library-title">Designs</h2><button type="button" className="plain square" autoFocus aria-label="Close" onClick={() => setLibrary(false)}><X aria-hidden /></button></header>
            <h3>Start a new aircraft</h3>
            <div className="starts">
              {(Object.entries({ regional: "Regional jet", narrow: "Narrow-body", wide: "Wide-body", jumbo: "Four-engine giant" }) as [keyof typeof TEMPLATES, string][]).map(([id, name]) => (
                <button key={id} type="button" onClick={() => open(TEMPLATES[id])}><Plus aria-hidden /><b>{name}</b><small>{evaluate(TEMPLATES[id]).cabin.seats} seats</small></button>
              ))}
            </div>
            <h3>Start with future technology</h3>
            <div className="starts">
              {(Object.entries({ strut: "Strut-braced wing", blended: "Blended wing body", tail: "Engines in the tail" }) as [keyof typeof TEMPLATES, string][]).map(([id, name]) => (
                <button key={id} type="button" onClick={() => open(TEMPLATES[id])}><Rocket aria-hidden /><b>{name}</b><small>{evaluate(TEMPLATES[id]).cabin.seats} seats</small></button>
              ))}
            </div>
            <h3>Saved in this browser</h3>
            {saved.length === 0 ? <p className="empty">Nothing yet. Save design keeps a copy here under the aircraft's name.</p> : (
              <ul>{saved.map((item) => <SavedRow key={item.id} item={item} onOpen={() => open(item.design)} onDelete={() => remove(item.id)} />)}</ul>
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
        <small>{cabin.seats} seats{range === null ? "" : `, ${tens(range)} km`}</small>
      </button>
      {asking ? (
        <><button type="button" className="danger" onClick={onDelete}>Delete design</button><button type="button" className="plain" onClick={() => setAsking(false)}>Keep</button></>
      ) : <button type="button" className="plain square" aria-label={`Delete ${item.design.name}`} onClick={() => setAsking(true)}><Trash2 aria-hidden /></button>}
    </li>
  );
}

/** Marks a part nobody has flown yet. */
function Tomorrow({ children }: { children: ReactNode }) {
  return <p className="tomorrow"><Rocket aria-hidden /><span><b>Future technology.</b> {children}</span></p>;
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
const TIPS: Record<TipShape, { name: string; counts: Design["tip"]; drawn?: TipShape }> = {
  plain: { name: "Plain", counts: "none" },
  fin: { name: "Winglets", counts: "winglet" },
  split: { name: "Split", counts: "winglet", drawn: "split" },
  curl: { name: "Curved up", counts: "winglet", drawn: "curl" },
  fence: { name: "Fences", counts: "winglet", drawn: "fence" },
  raked: { name: "Raked", counts: "raked" }
};
const NOSES: [string, string][] = [["", "Classic"], ["round", "Round"], ["smooth", "Smooth"], ["wedge", "Pointed"], ["long", "Long"], ["tall", "Low windows"]];

/** The look with a part changed; none at all when nothing is left of it. */
function lookWith({ look }: Design, patch: Look): Look | undefined {
  const next = Object.fromEntries(Object.entries({ ...look, ...patch }).filter(([, value]) => value !== undefined)) as Look;
  return Object.keys(next).length ? next : undefined;
}

type Change = (patch: Partial<Design>, step: string) => void;

function Controls({ brief, part, design, result, change }: { brief: Brief | null; part: Part; design: Design; result: Performance; change: Change }) {
  const slider = (key: keyof typeof LIMITS, name: string, unit: string, step: number, show: { factor?: number; digits?: number } = {}): ReactNode => (
    <Slider key={key} name={name} unit={unit} step={step} limits={LIMITS[key]} value={design[key]} factor={show.factor} digits={show.digits} onChange={(value) => change({ [key]: value }, key)} />
  );
  const engine = engineOf(design);
  if (part === "airframe") return (
    <>
      <Pick name="Shape" value={design.body} options={[["tube", "Tube"], ["blended", "Blended wing"]]} onChange={(value) => change(reshaped(design, value as Design["body"]), "")} />
      {design.body === "blended" && <Tomorrow>{FUTURE.blended.about}</Tomorrow>}
      {brief ? <p className="hint">{airlineOf(brief)} flies {whole(brief.distance)} km with it.</p> : slider("distance", "Distance to fly", "km", 100)}
      {slider("length", "Length", "m", 0.5, { digits: 1 })}
      {design.body === "blended" ? slider("diameter", "Body width", "m", 0.05, { factor: 3, digits: 1 }) : slider("diameter", "Diameter", "m", 0.05, { digits: 2 })}
      {design.body === "tube" && <Choice name="Nose" value={design.look?.nose ?? ""} options={NOSES} onChange={(value) => change({ look: lookWith(design, { nose: (value || undefined) as Nose | undefined }) }, "")} />}
      <Choice name="Material" value={design.material} options={Object.entries(MATERIALS)} onChange={(value) => change({ material: value as Material }, "")} />
    </>
  );
  if (part === "wings") return (
    <>
      {slider("span", "Wingspan", "m", 0.5, { digits: 1 })}
      {slider("area", "Area", "m²", 1)}
      {slider("sweep", "Sweep", "°", 1)}
      <Choice name="Wing tips" value={tipOf(design)} options={Object.entries(TIPS).map(([id, { name }]) => [id, name])} onChange={(value) => change({ tip: TIPS[value as TipShape].counts, look: lookWith(design, { tip: TIPS[value as TipShape].drawn }) }, "")} />
      <p className="hint">Split, curved and fence tips save as much fuel as winglets.</p>
      {design.body === "tube" && <Pick name="Held up by" value={design.strut ? "strut" : "itself"} options={[["itself", "Itself"], ["strut", "A strut"]]} onChange={(value) => change({ strut: value === "strut" }, "")} />}
      {design.strut && <Tomorrow>{FUTURE.strut.about}</Tomorrow>}
      <p className="hint">Aspect ratio {result.layout.aspect.toFixed(1)}. Long thin wings save fuel but weigh more.</p>
    </>
  );
  if (part === "propulsion") return (
    <>
      <label className="field"><span>Engine</span>
        <select value={design.engine} onChange={(event) => change({ engine: event.target.value, ...(event.target.value === OWN && design.engine !== OWN ? { ownThrust: Math.min(LIMITS.ownThrust[1], Math.max(LIMITS.ownThrust[0], engine.thrust)) } : {}) }, "")}>
          <option value={OWN}>Develop your own</option>
          {MAKERS.map((maker) => (
            <optgroup key={maker} label={maker}>{ENGINES.filter((item) => item.maker === maker).map((item) => <option key={item.id} value={item.id}>{item.name}, {item.thrust} kN</option>)}</optgroup>
          ))}
        </select>
      </label>
      {design.engine === OWN && (
        <>
          <Pick name="How far it reaches" value={design.ownTech} options={Object.entries(TECH).map(([id, { name }]) => [id, name])} onChange={(value) => change({ ownTech: value as Tech }, "")} />
          <p className="hint">{TECH[design.ownTech].about}</p>
          {slider("ownThrust", "Thrust", "kN", 5)}
        </>
      )}
      {engine.open ? <Tomorrow>{FUTURE.open.about}</Tomorrow>
        : <Pick name="Engine cover edge" value={design.look?.chevrons ? "teeth" : "smooth"} options={[["smooth", "Smooth"], ["teeth", "Toothed"]]} onChange={(value) => change({ look: lookWith(design, { chevrons: value === "teeth" || undefined }) }, "")} />}
      <p className="hint">Fan {engine.fan.toFixed(2)} m, {tonnes(engine.weight)} t and {money(engine.price)} each.</p>
      <Pick name="How many" value={String(design.engines)} options={[["2", "Two"], ["4", "Four"]]} onChange={(value) => change({ engines: value === "4" ? 4 : 2 }, "")} />
      {design.body === "blended"
        ? <p className="hint">On a blended wing the engines sit on its back, where the body hides their noise from the ground.</p>
        : <Choice name="Where" value={design.place} options={[["wing", "Under the wing"], ["tail", "On the tail"], ["buried", "Set into the tail"]]} onChange={(value) => change({ place: value as Design["place"] }, "")} />}
      {design.place === "buried" && <Tomorrow>{FUTURE.buried.about}</Tomorrow>}
      {slider("cruiseMach", "Cruise speed", "Mach", 0.01, { digits: 2 })}
      <p className="hint">Tanked {tonnes(result.fuel)} t of {tonnes(result.tank)} t, for {tens(design.distance)} km. A bigger wing holds more.</p>
    </>
  );
  if (part === "cabin") return (
    <>
      {slider("businessRows", "Business rows", "", 1)}
      {slider("pitch", "Economy row spacing", "in", 1)}
      {slider("seatWidth", "Economy seat width", "in", 0.5, { digits: 1 })}
      <p className="hint">{result.cabin.business} business and {result.cabin.economy} economy seats. How many fit across depends on {design.body === "blended" ? "the body's width" : "the fuselage's diameter"}.</p>
    </>
  );
  const paint = (patch: Partial<Livery>, step: string): void => change({ livery: { ...design.livery, ...patch } }, step);
  return (
    <>
      <label className="field"><span>Name on the side</span><input type="text" value={design.livery.title} maxLength={24} onChange={(event) => paint({ title: event.target.value }, "title")} /></label>
      {([["base", "Fuselage"], ["tail", "Tail"], ["accent", "Accent"], ["belly", "Belly"]] as const).map(([key, name]) => (
        <label key={key} className="field colour"><span>{name}</span><input type="color" value={design.livery[key]} onChange={(event) => paint({ [key]: event.target.value }, key)} /></label>
      ))}
    </>
  );
}

function Slider({ name, unit, step, limits, value, factor = 1, digits = 0, onChange }: {
  name: string; unit: string; step: number; limits: readonly [number, number]; value: number; factor?: number; digits?: number; onChange: (value: number) => void;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  const [low, high] = limits;
  const commit = (): void => {
    const number = Number(typing) / factor;
    if (typing !== null && typing.trim() !== "" && Number.isFinite(number)) onChange(Math.min(high, Math.max(low, number)));
    setTyping(null);
  };
  return (
    <div className="slider">
      <span>{name}</span>
      <label className="number">
        <input type="text" inputMode="decimal" aria-label={`${name}, typed`} value={typing ?? (value * factor).toFixed(digits)} onChange={(event) => setTyping(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") commit(); }} />
        {unit && <i>{unit}</i>}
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

const WEIGHTS: Record<keyof NonNullable<Performance["weights"]>, string> = {
  fuselage: "Fuselage", wing: "Wing", tail: "Tail", gear: "Landing gear", engines: "Engines", systems: "Systems", cabin: "Cabin"
};

function Figures({ result, design, change, order, children }: { result: Performance; design: Design; change: Change; order: number | null; children?: ReactNode }) {
  const none = "—";
  const rows: [LucideIcon, string, string][] = [
    [Armchair, "Seats", whole(result.cabin.seats)],
    [MapPin, "Range, full cabin", result.range === null ? none : `${tens(result.range)} km`],
    [Weight, "Empty weight", result.emptyWeight === null ? none : `${tonnes(result.emptyWeight)} t`],
    [Weight, "Take-off weight", result.takeoffWeight === null ? none : `${tonnes(result.takeoffWeight)} t`],
    [Fan, "Total thrust", `${whole(result.thrust)} kN`],
    [Route, "Runway", result.runway === null ? none : `${tens(result.runway)} m`],
    [Fuel, "Fuel per seat", result.fuelPerSeat === null ? none : `${result.fuelPerSeat.toFixed(2)} L/100 km`],
    [Wind, "Cruise", `${whole(result.cruiseSpeed)} km/h`]
  ];
  const future = futureOf(design);
  const cost = costOf(design, result);
  const worst = result.findings[0]?.severity;
  const title = worst === "error" ? "This won't fly" : worst === "warning" ? "Flies, with problems" : "Concept ready";
  const Mark = worst === "error" ? CircleAlert : worst === "warning" ? TriangleAlert : CheckCircle2;
  return (
    <aside className="right">
      {children}
      <h2>Flight performance</h2>
      <dl className="figures">{rows.map(([Icon, name, value]) => <div key={name}><Icon aria-hidden /><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <p className="hint">Game estimates. Airport gate {result.gate}, cruising {result.cruiseAltitude === null ? "nowhere" : `at ${(result.cruiseAltitude / 1000).toFixed(1)} km`}.</p>
      {future.length > 0 && <Tomorrow>{future.map((what) => FUTURE[what].name).join(", ")}. No real airliner to check these figures against.</Tomorrow>}
      <h2>Design check</h2>
      <div className={`check ${worst ?? "good"}`} role="status">
        <p><Mark aria-hidden /><b>{title}</b></p>
        {result.findings.length > 0 && <ul>{result.findings.map((finding) => <li key={finding.code}>{wordsOf(finding)}</li>)}</ul>}
      </div>
      <h2>Cost</h2>
      {order !== null ? <p className="hint">For the {whole(order)} aircraft they order.</p> : <Slider name="How many you will build" unit="" step={50} limits={LIMITS.fleet} value={design.fleet} onChange={(fleet) => change({ fleet }, "fleet")} />}
      {cost && (
        <>
          <dl className="figures plain-figures">
            <div><dt>Developing the aircraft</dt><dd>{money(cost.airframe)}</dd></div>
            {cost.engine > 0 && <div><dt>Developing the engine</dt><dd>{money(cost.engine)}</dd></div>}
            <div><dt>Building each</dt><dd>{money(cost.body)}</dd></div>
            <div><dt>Its engines</dt><dd>{money(cost.power)}</dd></div>
            <div><dt>Price to break even</dt><dd>{money(cost.price)}</dd></div>
            <div><dt>Flying a seat 100 km</dt><dd>${cost.perSeat.toFixed(2)}</dd></div>
          </dl>
          <p className="hint">That is ${cost.fuelPerSeat.toFixed(2)} of fuel and ${cost.ownPerSeat.toFixed(2)} for the aircraft and its upkeep. Crew and airport fees come on top.</p>
        </>
      )}
      {result.weights && result.emptyWeight && (
        <>
          <h2><Layers aria-hidden />Where the weight goes</h2>
          <ul className="weights">
            {(Object.entries(result.weights) as [keyof typeof WEIGHTS, number][]).sort((a, b) => b[1] - a[1]).map(([key, kg]) => (
              <li key={key}><span>{WEIGHTS[key]}</span><i style={{ width: `${(kg / result.emptyWeight!) * 180}%` }} /><b>{tonnes(kg)} t</b></li>
            ))}
          </ul>
          <p className="hint">{MATERIALS[design.material]} structure.</p>
        </>
      )}
    </aside>
  );
}
