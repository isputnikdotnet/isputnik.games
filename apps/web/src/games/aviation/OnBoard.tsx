import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Save, Trash2, Utensils } from "lucide-react";
import { cabinOf } from "@isputnik/games-engine/aviation/airline/cabins";
import { onceKnown } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { rivalsNow } from "@isputnik/games-engine/aviation/airline/rivals";
import { CLASSES, FLIGHTS, MOST_PLANS, READY_PLANS, askedFor, costOf, itemsIn, possible, readyMenus, rivalMenus, takers, type Class, type Flight, type Item, type Menus, type Service } from "@isputnik/games-engine/aviation/airline/service";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import type { Desk } from "./Headquarters";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cents, dollars } from "./words";

/** Hours in the air of a usual flight of each sort, for the figures beside a price. */
const USUAL: Record<Flight, number> = { home: 1.2, short: 2.5, long: 8 };
const NEW = "new";

/** Plans for food, drinks, films and wifi: what is free, what costs money, for whom and on which flights. */
export function OnBoard({ desk, refused, onClose }: { desk: Desk; refused: string | null; onClose: () => void }) {
  const { founding, home, state, act } = desk;
  const { plans, use } = state.service;
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.scrollTo(0, 0); if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0); }, []);
  const [open, setOpen] = useState<string>(plans[0]?.name ?? NEW);
  const [title, setTitle] = useState(plans[0]?.name ?? "");
  const [menus, setMenus] = useState<Menus>(() => plans[0]?.menus ?? readyMenus("usual"));
  const [kind, setKind] = useState<Class>("economy");
  const [flight, setFlight] = useState<Flight>("short");
  const kept = plans.find(({ name }) => name === open);
  const changed = !kept || JSON.stringify(kept.menus) !== JSON.stringify(menus) || kept.name !== title.trim();
  const name = title.trim();

  const at = useMemo(() => {
    const plain = onceKnown(founding, home, { ...state, service: { plans: [], use: { home: null, short: null, long: null } }, routes: state.routes.map(({ service: _, ...route }) => route) });
    // Each sort of flight for itself, against everything in the cabin being free.
    return (plan: Menus, which: Flight): number => {
      const service: Service = { plans: [{ name: NEW, menus: plan }], use: { home: null, short: null, long: null, [which]: NEW } };
      return onceKnown(founding, home, { ...state, service, routes: state.routes.map(({ service: _, ...route }) => route) }) - plain;
    };
  }, [founding, home, state]);
  const brings = useMemo(() => FLIGHTS.map((which) => at(menus, which)), [at, menus]);
  const inUse = useMemo(() => FLIGHTS.map((which) => { const plan = state.service.plans.find((each) => each.name === state.service.use[which]); return plan ? at(plan.menus, which) : 0; }), [at, state.service]);

  const pick = (id: string, next: Menus, called: string): void => { setOpen(id); setMenus(next); setTitle(called); };
  const set = (item: Item, price: number | null): void => setMenus({ ...menus, [kind]: { ...menus[kind], [item]: price } });
  const cabins = state.fleet.map(({ model }) => cabinOf(modelOf(model)));
  const seats = state.fleet.reduce((count, { model, owned, rented }) => { const { business, first = 0 } = modelOf(model); return count + (kind === "first" ? first : kind === "business" ? business : 1) * (owned + rented); }, 0);
  const year = yearNow(state);
  const rivals = rivalsNow(home.country, state.gone, state.month, state.began).map((rival) => ({ name: rival.name, menu: rivalMenus(rival, flight, year)[kind] }));
  const others = rivals.filter(({ menu }) => menu);
  const priceWords = (price: number | null): string => (price === null ? t("board.not") : price === 0 ? t("board.free") : dollars(price));
  const full = plans.length >= MOST_PLANS && !plans.some((each) => each.name === name);

  return (
    <main className="showroom board" ref={top}>
      <div className="showroom-head">
        <button type="button" className="plain back" onClick={onClose}><ArrowLeft aria-hidden />{t("board.back")}</button>
        <p>{t("hq.inBank")} <b className={state.cash < 0 ? "down" : undefined}>{sum(state.cash)}</b></p>
      </div>
      {refused && <p className="check warning" role="alert">{refused}</p>}
      <h1>{t("board.title")}</h1>
      <div className="board-grid">
        <section className="board-side">
          <h2>{t("board.where")}</h2>
          <p className="hint">{t("board.whereAbout")}</p>
          {FLIGHTS.map((which, row) => (
            <div key={which} className="board-use">
              <label className="field"><span>{t(`board.flight.${which}`)}</span>
                <select value={use[which] ?? ""} onChange={(event) => act({ do: "usePlan", flight: which, name: event.target.value || null })}>
                  <option value="">{t("board.none")}</option>
                  {plans.map((each) => <option key={each.name} value={each.name}>{each.name}</option>)}
                </select>
              </label>
              {use[which] && <p className="hint"><b className={tone(inUse[row]!)}>{gain(inUse[row]!)}</b> {t("routes.aMonth")}</p>}
            </div>
          ))}
          <h2>{t("board.bring")}</h2>
          <dl className="figures" aria-live="polite">
            {FLIGHTS.map((which, row) => <div key={which}><dt>{t(`board.flight.${which}`)}</dt><dd className={tone(brings[row]!)}>{gain(brings[row]!)}</dd></div>)}
          </dl>
          <p className="hint">{t("board.bringAbout")}</p>
          <form className="keep" onSubmit={(event) => { event.preventDefault(); if (act({ do: "savePlan", name, menus })) { setOpen(name); setTitle(name); } }}>
            <input value={title} maxLength={24} aria-label={t("board.nameIt")} placeholder={t("board.nameIt")} onChange={(event) => setTitle(event.target.value)} />
            <button type="submit" className="save" disabled={!name || !changed || full}><Save aria-hidden />{t("fit.keep")}</button>
            <p className="hint">{full ? t("board.full", { count: MOST_PLANS }) : !changed ? t("board.saved") : plans.some((each) => each.name === name) ? t("board.replaces", { name }) : t("board.keepHint")}</p>
          </form>
          {kept && <button type="button" className="link" onClick={() => { if (act({ do: "dropPlan", name: kept.name })) pick(NEW, menus, ""); }}><Trash2 aria-hidden />{t("board.forget", { name: kept.name })}</button>}
        </section>

        <section className="board-plan">
          <h2><Utensils aria-hidden />{t("board.plan")}</h2>
          {plans.length > 0 && <div className="chips" role="group" aria-label={t("board.yours")}>{plans.map((each) => <button key={each.name} type="button" aria-pressed={open === each.name} onClick={() => pick(each.name, each.menus, each.name)}>{each.name}</button>)}</div>}
          <p className="hint">{t("board.start")}</p>
          <div className="chips" role="group" aria-label={t("board.start")}>{READY_PLANS.map((id) => <button key={id} type="button" onClick={() => pick(NEW, readyMenus(id), "")}>{t(`board.ready.${id}`)}</button>)}</div>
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
                <h3 id={`board-${item}`}>{t(`board.item.${item}`)}</h3>
                <div className="kinds">
                  <button type="button" aria-pressed={price === null} onClick={() => set(item, null)}>{t("board.not")}</button>
                  <button type="button" aria-pressed={price === 0} onClick={() => set(item, 0)}>{t("board.free")}</button>
                  <button type="button" aria-pressed={(price ?? 0) > 0} onClick={() => { if (!price) set(item, usual); }}>{t("board.paid")}</button>
                </div>
                {(price ?? 0) > 0 && <label className="slide"><span>{t("board.price")}<b>{dollars(price!)}</b></span><input className="range" type="range" min={1} max={Math.max(most, price!)} step={1} value={price!} aria-valuetext={dollars(price!)} style={{ "--at": `${((price! - 1) / (Math.max(most, price!) - 1)) * 100}%` } as React.CSSProperties} onChange={(event) => set(item, Number(event.target.value))} /></label>}
                {price !== null && <p className="hint">{t(price ? "board.buy" : "board.take", { part: Math.round(part * 100) })} {t(price && price > costOf(item, kind) ? "board.leaves" : "board.costs", { sum: cents(Math.abs(part * (price - costOf(item, kind)))) })}</p>}
                {able < cabins.length && price !== null && (item === "meal" || item === "films" || item === "wifi") && <p className="hint down">{t(able ? `board.some.${item}` : `board.lacks.${item}`)}</p>}
                {others.length > 0 && <p className="others"><span>{t("board.others")}</span>{others.map((each) => <span key={each.name}>{each.name} <b>{priceWords(each.menu![item])}</b></span>)}</p>}
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
}
