import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Globe, House, Plane, Plus, Save, Trash2, Utensils, type LucideIcon } from "lucide-react";
import { cabinOf, type Cabin, type CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import { groupOf, onceKnown, sortOfRoute } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { rivalsNow } from "@isputnik/games-engine/aviation/airline/rivals";
import { CLASSES, FLIGHTS, MOST_PLANS, READY_PLANS, askedFor, costOf, itemsIn, planName, possible, readyMenus, rivalMenus, takers, type Class, type Flight, type Item, type Menus, type ServicePlan } from "@isputnik/games-engine/aviation/airline/service";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { canFit, isThere } from "@isputnik/games-engine/aviation/airline/times";
import { RowPicture, ServedPicture } from "./CabinPicture";
import { trimOf } from "./scene/trim";
import type { Desk } from "./Headquarters";
import { LeaveAsk } from "./LeaveAsk";
import { gain, tone } from "./airline-money";
import { t } from "./text";
import { cents, cityName, dollars } from "./words";

/** Hours in the air of a usual flight of each sort, for the figures beside a price. */
const USUAL: Record<Flight, number> = { home: 1.2, short: 2.5, long: 8 };

const FLIGHT_ICONS: Record<Flight, LucideIcon> = { home: House, short: Plane, long: Globe };
/** A cabin for the picture of each sort of flight. */
const flightCabin = (flight: Flight, year: number): { cabin: Cabin; kind: CabinClass } => {
  const light = canFit("light", year) ? ({ home: undefined, short: 1, long: 2 } as const)[flight] : undefined;
  const plain = { legroom: 31, share: 0, beds: false, screens: 0, wifi: false, food: 1, ...(light ? { light } : {}) } as Cabin;
  return flight === "home" ? { cabin: plain, kind: "economy" } : flight === "short" ? { cabin: plain, kind: "business" } : isThere("beds", year) ? { cabin: { ...plain, beds: true }, kind: "business" } : { cabin: { ...plain, legroom: 34 }, kind: "economy" };
};
/** A route that has what all flights of its kind have. No group can have this name. */
const AS_KIND = " =";

/** What an aircraft must have to offer it. */
const needs = (item: Exclude<Item, "gifts">): "meal" | "films" | "wifi" | "kitchen" => (item === "snack" || item === "drinks" || item === "alcohol" ? "kitchen" : item);

/** Groups of routes. What passengers get aboard, and what they pay for, is set for each group. */
export function OnBoard({ desk, onClose }: { desk: Desk; onClose: (() => void) | null }) {
  const { home, state, act } = desk;
  const { plans } = state.service;
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [section, setSection] = useState<"plans" | "routes">("plans");
  const [dirty, setDirty] = useState(false);
  /** What was clicked while changes weren't saved. It waits for an answer. */
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const leavePlan = (next: () => void): void => { if (dirty) setLeaving(() => next); else next(); };
  const routes = useMemo(() => state.routes.map((route) => ({ route, sort: sortOfRoute(home, route), group: groupOf(home, state, route) })), [home, state]);
  const used = (name: string): number => routes.filter(({ group }) => group === name).length;
  // The group that most routes have is shown first.
  const open = plans.find(({ name }) => name === picked) ?? [...plans].sort((one, two) => used(two.name) - used(one.name))[0];
  const start = (): void => { act({ do: "startGroups", names: [t("board.local"), t("board.abroad")] }); };

  return (
    <div className="board">
      {leaving && <LeaveAsk onStay={() => setLeaving(null)} onLeave={() => { setLeaving(null); setDirty(false); leaving(); }} />}
      {onClose && <button type="button" className="plain back" onClick={onClose}><ArrowLeft aria-hidden />{t("back")}</button>}
      <h1>{t("board.title")}</h1>
      <p className="hint">{t("board.about")}</p>
      {plans.length === 0 ? (
        <section className="card deal board-start">
          <h2><Utensils aria-hidden />{t("board.first")}</h2>
          <p>{t("board.firstAbout")}</p>
          <div className="board-two" aria-hidden><ServedPicture item="snack" to="economy" colour={trimOf(state.seats, "economy", desk.paint)} year={yearNow(state)} /><ServedPicture item="meal" to="economy" colour={trimOf(state.seats, "economy", desk.paint)} year={yearNow(state)} /></div>
          <div className="go"><button type="button" className="save" onClick={start}>{t("board.makeTwo", { local: t("board.local"), abroad: t("board.abroad") })}</button></div>
          <h3>{t("board.orOwn")}</h3>
          <NewGroup desk={desk} onDone={setPicked} />
        </section>
      ) : (
        <>
        <div className="kinds board-sections" role="group" aria-label={t("board.title")}>
          <button type="button" aria-pressed={section === "plans"} onClick={() => setSection("plans")}>{t("board.offerStep")}</button>
          <button type="button" aria-pressed={section === "routes"} onClick={() => { if (open) setPicked(open.name); setSection("routes"); }}>{t("board.applyStep")}</button>
        </div>
        {section === "routes" && <Apply desk={desk} routes={routes} />}
        <div className="board-grid" hidden={section !== "plans"}>
          <section className="board-side">
            <div className="groups" role="group" aria-label={t("board.offerStep")}>
              {plans.map(({ name }) => (
                <button key={name} type="button" aria-pressed={!adding && open?.name === name} onClick={() => { if (adding || open?.name !== name) leavePlan(() => { setPicked(name); setAdding(false); }); }}>
                  <b>{name}</b><small>{t("board.routes", { count: used(name) })}</small>
                </button>
              ))}
              {plans.length < MOST_PLANS && <button type="button" className="add" aria-pressed={adding} onClick={() => leavePlan(() => setAdding(true))}><b><Plus aria-hidden />{t("board.add")}</b></button>}
            </div>
          </section>
          {adding ? <section className="card deal"><h2>{t("board.add")}</h2><NewGroup desk={desk} onDone={(name) => { setPicked(name); setAdding(false); }} /></section>
            : open && <Group key={open.name} desk={desk} plan={open} routes={routes} onRenamed={setPicked} onDirty={setDirty} />}
        </div>
        </>
      )}
    </div>
  );
}

function NewGroup({ desk: { state, act }, onDone }: { desk: Desk; onDone: (name: string) => void }) {
  const [title, setTitle] = useState(() => { for (let number = 1; ; number += 1) { const next = t("board.numbered", { number }); if (!state.service.plans.some((each) => each.name === next)) return next; } });
  const [ready, setReady] = useState<(typeof READY_PLANS)[number]>("usual");
  const [use, setUse] = useState<Flight[]>([]);
  const name = planName(title);
  const taken = state.service.plans.some((each) => each.name === name);
  return (
    <form className="new-group" onSubmit={(event) => { event.preventDefault(); if (act({ do: "savePlan", name, menus: readyMenus(ready), ...(use.length ? { use } : {}) })) onDone(name); }}>
      <label className="field"><span>{t("board.nameIt")}</span><input type="text" value={title} maxLength={24} placeholder={t("board.example")} onChange={(event) => setTitle(event.target.value)} /></label>
      <p className="hint">{t("board.start")}</p>
      <div className="chips" role="group" aria-label={t("board.start")}>{READY_PLANS.map((id) => <button key={id} type="button" aria-pressed={ready === id} onClick={() => setReady(id)}>{t(`board.ready.${id}`)}</button>)}</div>
      <p className="hint">{t("board.useOn")}</p>
      <div className="chips" role="group" aria-label={t("board.useOn")}>{FLIGHTS.map((id) => { const on = use.includes(id); return <button key={id} type="button" aria-pressed={on} onClick={() => setUse(on ? use.filter((each) => each !== id) : [...use, id])}>{on && <Check aria-hidden />}{t(`board.flight.${id}`)}</button>; })}</div>
      {taken && <p className="hint down">{t("board.taken")}</p>}
      <div className="go"><button type="submit" className="save" disabled={!name || taken}><Plus aria-hidden />{t("board.create")}</button></div>
    </form>
  );
}

/** Which group flies where: a choice for each kind of flights, and for single routes. */
function Apply({ desk: { state, act, paint }, routes }: { desk: Desk; routes: readonly Row[] }) {
  const { plans, use } = state.service;
  const names = plans.map(({ name }) => <option key={name} value={name}>{name}</option>);
  return (
    <section className="card apply" aria-labelledby="board-apply">
      <h2 id="board-apply">{t("board.applyStep")}</h2>
      <p className="hint">{t("board.applyAbout")}</p>
      <div className="apply-kinds">
        {FLIGHTS.map((flight) => {
          const Icon = FLIGHT_ICONS[flight];
          return (
            <label key={flight} className="field"><RowPicture {...flightCabin(flight, yearNow(state))} colour={trimOf(state.seats, flightCabin(flight, yearNow(state)).kind, paint)} light /><span><Icon aria-hidden />{t(`board.flight.${flight}`)}<small>{t("board.routes", { count: routes.filter(({ sort }) => sort === flight).length })}</small></span>
              <select value={use[flight] ?? ""} onChange={({ target: { value } }) => act({ do: "usePlan", flight, name: value || null })}><option value="">{t("board.none")}</option>{names}</select>
            </label>
          );
        })}
      </div>
      {routes.length > 0 && (
        <details open={routes.length <= 6 || routes.some(({ route }) => route.service !== undefined)}>
          <summary>{t("board.single")}</summary>
          <div className="apply-routes">
            {routes.map(({ route: { to, from, service }, sort }) => (
              <label key={`${from ?? ""} ${to}`} className="field"><span>{from ? t("board.pair", { from: cityName(from), to: cityName(to) }) : cityName(to)}</span>
                <select value={service === undefined ? AS_KIND : service ?? ""} onChange={({ target: { value } }) => act({ do: "routePlan", to, ...(from ? { from } : {}), ...(value === AS_KIND ? {} : { name: value || null }) })}>
                  <option value={AS_KIND}>{t("board.asKind", { name: use[sort] ?? t("board.none") })}</option><option value="">{t("board.none")}</option>{names}
                </select>
              </label>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

/** A price to type. The box may be empty or too high while typing; on leaving it, it is a price again. */
function PriceBox({ price, most, onPrice }: { price: number; most: number; onPrice: (price: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input type="number" inputMode="numeric" min={1} max={most} step={1} value={typed ?? price}
    onChange={({ target }) => { setTyped(target.value); const value = target.valueAsNumber; if (Number.isInteger(value) && value >= 1 && value <= most) onPrice(value); }}
    onBlur={({ target }) => { const value = Math.round(target.valueAsNumber); if (Number.isFinite(value)) onPrice(Math.min(most, Math.max(1, value))); setTyped(null); }} />;
}

type Row = { route: Desk["state"]["routes"][number]; sort: Flight; group: string | null };
function Group({ desk, plan, routes, onRenamed, onDirty }: { desk: Desk; plan: ServicePlan; routes: readonly Row[]; onRenamed: (name: string) => void; onDirty: (dirty: boolean) => void }) {
  const { founding, home, state, act, paint } = desk;
  const [title, setTitle] = useState(plan.name);
  const [menus, setMenus] = useState<Menus>(plan.menus);
  const [kind, setKind] = useState<Class>("economy");
  const [asking, setAsking] = useState(false);
  const mine = routes.filter(({ group }) => group === plan.name);
  // Figures are for the sort of flights that most of its routes are.
  const [flight, setFlight] = useState<Flight>(() => [...FLIGHTS].sort((one, two) => mine.filter(({ sort }) => sort === two).length - mine.filter(({ sort }) => sort === one).length)[0]!);
  const name = planName(title);
  const taken = name !== plan.name && state.service.plans.some((each) => each.name === name);
  const changed = name !== plan.name || JSON.stringify(plan.menus) !== JSON.stringify(menus);
  const reportDirty = desk.onServiceDirty;
  useEffect(() => {
    onDirty(changed);
    reportDirty?.(changed);
    const warn = (event: BeforeUnloadEvent): void => { event.preventDefault(); event.returnValue = ""; };
    if (changed) window.addEventListener("beforeunload", warn);
    return () => { reportDirty?.(false); window.removeEventListener("beforeunload", warn); };
  }, [changed, onDirty, reportDirty]);

  const brings = useMemo(() => {
    const plansWith = state.service.plans.map((each) => (each.name === plan.name ? { ...each, menus } : each));
    const as = (service: string | null): typeof state.routes => state.routes.map((route) => (groupOf(home, state, route) === plan.name ? { ...route, service } : route));
    return onceKnown(founding, home, { ...state, service: { ...state.service, plans: plansWith }, routes: as(plan.name) }) - onceKnown(founding, home, { ...state, routes: as(null) });
  }, [founding, home, state, plan.name, menus]);

  const set = (item: Item, price: number | null): void => setMenus({ ...menus, [kind]: { ...menus[kind], [item]: price } });
  const cabins = state.fleet.map(({ model }) => cabinOf(modelOf(model)));
  const seats = state.fleet.reduce((count, { model, owned, rented }) => { const { business, first = 0 } = modelOf(model); return count + (kind === "first" ? first : kind === "business" ? business : 1) * (owned + rented); }, 0);
  const year = yearNow(state);
  const others = rivalsNow(home.country, state.gone, state.month, state.began).map((rival) => ({ name: rival.name, menu: rivalMenus(rival, flight, year)[kind] })).filter(({ menu }) => menu);
  const priceWords = (price: number | null): string => (price === null ? t("board.not") : price === 0 ? t("board.free") : dollars(price));

  return (
    <section className="board-plan">
      <form className="board-head" onSubmit={(event) => { event.preventDefault(); if (act({ do: "savePlan", name, menus, was: plan.name })) onRenamed(name); }}>
        <label className="field"><span>{t("board.nameIt")}</span><input type="text" value={title} maxLength={24} onChange={(event) => setTitle(event.target.value)} /></label>
        <button type="submit" className="save" disabled={!name || !changed || taken}><Save aria-hidden />{t(changed ? "board.save" : "board.saved")}</button>
        {changed && <button type="button" className="plain bordered" onClick={() => { setTitle(plan.name); setMenus(plan.menus); }}>{t("board.discard")}</button>}
        {taken && <p className="hint down">{t("board.taken")}</p>}
      </form>

      <p className="hint" aria-live="polite">{mine.length ? <>{t("board.onRoutes", { count: mine.length })} <b className={tone(brings)}>{gain(brings)}</b> {t("board.brings")}</> : t("board.unused")}</p>

      <div className="kinds" role="group" aria-label={t("board.class")}>{CLASSES.map((each) => <button key={each} type="button" aria-pressed={kind === each} onClick={() => setKind(each)}>{t(`board.classes.${each}`)}</button>)}</div>
      <p className="hint">{t(`board.expects.${kind}`)}</p>
      {seats === 0 && state.fleet.length > 0 && <p className="hint">{t(`board.noSeats.${kind === "first" ? "first" : "business"}`)}</p>}
      <label className="field"><span>{t("board.compare")}</span>
        <select value={flight} onChange={(event) => setFlight(event.target.value as Flight)}>{FLIGHTS.map((each) => <option key={each} value={each}>{t(`board.flight.${each}`)}</option>)}</select>
      </label>
      {others.length === 0 && <p className="hint">{t("board.noOthers")}</p>}
      {itemsIn(year).map((item) => {
        const price = menus[kind][item];
        const usual = Math.max(1, Math.round(askedFor(item, kind)));
        const most = Math.ceil(askedFor(item, kind) * 2.2);
        const part = price === null ? 0 : takers(item, kind, price, USUAL[flight]);
        const able = cabins.filter((cabin) => possible(item, cabin)).length;
        return (
          <div key={item} className="card board-item" role="group" aria-labelledby={`board-${item}`}>
            <div className={price === null ? "board-look is-off" : "board-look"}><ServedPicture item={item} to={kind} colour={trimOf(state.seats, kind, paint)} year={year} /></div>
            <div className="board-words">
            <h3 id={`board-${item}`}>{t(`board.item.${item}`)}</h3>
            <div className="kinds">
              <button type="button" aria-pressed={price === null} onClick={() => set(item, null)}>{t("board.not")}</button>
              <button type="button" aria-pressed={price === 0} onClick={() => set(item, 0)}>{t("board.free")}</button>
              <button type="button" aria-pressed={(price ?? 0) > 0} onClick={() => { if (!price) set(item, usual); }}>{t("board.paid")}</button>
            </div>
            {(price ?? 0) > 0 && <div className="board-price"><label className="slide"><span>{t("board.price")}<b>{dollars(price!)}</b></span><input className="range" type="range" min={1} max={Math.max(most, price!)} step={1} value={price!} aria-valuetext={dollars(price!)} style={{ "--at": `${((price! - 1) / Math.max(1, Math.max(most, price!) - 1)) * 100}%` } as React.CSSProperties} onChange={(event) => set(item, Number(event.target.value))} /></label><label className="field"><span>{t("board.exactPrice")}</span><PriceBox price={price!} most={Math.max(most, price!)} onPrice={(value) => set(item, value)} /></label></div>}
            {price !== null && <p className="hint">{t(price ? "board.buy" : "board.take", { part: Math.round(part * 100) })} {t(price && price > costOf(item, kind) ? "board.leaves" : "board.costs", { sum: cents(Math.abs(part * (price - costOf(item, kind)))) })}</p>}
            {able < cabins.length && price !== null && item !== "gifts" && <p className="hint down">{t(able ? `board.some.${needs(item)}` : `board.lacks.${needs(item)}`)}</p>}
            {others.length > 0 && <p className="others"><span>{t("board.others")}</span>{others.map((each) => <span key={each.name}>{each.name} <b>{priceWords(each.menu![item])}</b></span>)}</p>}
            </div>
          </div>
        );
      })}
      {asking ? <div className="go"><span>{t("board.forgetAsk", { name: plan.name })}</span><button type="button" className="plain" onClick={() => setAsking(false)}>{t("keepIt")}</button><button type="button" className="danger" onClick={() => act({ do: "dropPlan", name: plan.name })}>{t("board.forgetIt")}</button></div>
        : <button type="button" className="link" onClick={() => setAsking(true)}><Trash2 aria-hidden />{t("board.forget", { name: plan.name })}</button>}
    </section>
  );
}
