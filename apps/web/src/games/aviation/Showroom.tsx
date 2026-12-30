import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Armchair, Minus, Plus, Save, Star, Trash2 } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { LEGROOM, MOST_SAVED, PRESETS, SHARES, cabinIn, bareOf, cabinOf, codeOf, comfortOf, mostSeats, refitCost, withCabin, type Cabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { MOST_AT_ONCE } from "@isputnik/games-engine/aviation/airline/decisions";
import { BASE_COST, BASE_ROUTES, barred, buy, countOf, hints, lasts, marketNow, order as orderNow, rent, routeTo, startOf, tryOut } from "@isputnik/games-engine/aviation/airline/game";
import { DEPOSIT, MODELS, modelOf, type Model } from "@isputnik/games-engine/aviation/airline/market";
import { FIRST, MOST_ORDERED, cheaper, isOwn, leaseOf, orderPrice, priceOf, waits } from "@isputnik/games-engine/aviation/airline/makers";
import { PLACES, mayFly, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { mayBase } from "@isputnik/games-engine/aviation/airline/world";
import { gain, sum, tone } from "./airline-money";
import { cabinName, cabinNameOf } from "./cabin-words";
import { PaintedAircraft } from "./Hangar";
import type { Desk } from "./Headquarters";
import { SeatMap } from "./SeatMap";
import { SideView } from "./SideView";
import { t } from "./text";
import { cityName, fixed, money, tens, unit } from "./words";

/** What the showroom opens on: the whole catalogue, one aircraft, or a new cabin for some you have. */
export interface Visit { model?: string; refit?: boolean; reach?: Place }

const KINDS = ["all", "small", "one", "two", "own"] as const;
type Kind = (typeof KINDS)[number];
/** Up to 110 seats an aircraft is small. */
const kindOf = ({ id, seats, aisles }: Model): Kind => (isOwn(id) ? "own" : aisles > 1 ? "two" : seats <= 110 ? "small" : "one");
const SORTS = {
  seats: (one: Model, two: Model) => one.seats - two.seats,
  price: (one: Model, two: Model) => one.price - two.price,
  range: (one: Model, two: Model) => two.range - one.range,
  fuel: (one: Model, two: Model) => one.fuel - two.fuel
};
type Sort = keyof typeof SORTS;
const SHORT = 2;
const LONG = 8;

function Pick<Item extends string | number>({ name, value, items, onPick }: { name: string; value: Item; items: { id: Item; label: string }[]; onPick: (id: Item) => void }) {
  return (
    <div className="part"><span id={`fit-${name}`}>{name}</span>
      <div className="kinds" role="group" aria-labelledby={`fit-${name}`}>{items.map(({ id, label }) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{label}</button>)}</div>
    </div>
  );
}

export function Stars({ value, label }: { value: number; label: string }) {
  const on = Math.round(value);
  return <span className="stars" role="img" aria-label={t("fit.stars", { label, value: on })}>{[1, 2, 3, 4, 5].map((each) => <Star key={each} className={each <= on ? "on" : undefined} aria-hidden />)}</span>;
}

export function Showroom({ desk, name, paint, first, refused, onDone, onClose }: { desk: Desk; name: string; paint: Airline["paint"]; first: Visit; refused: string | null; onDone: () => void; onClose: () => void }) {
  const [model, setModel] = useState(first.model ?? null);
  const [filter, setFilter] = useState<{ kind: Kind; sort: Sort; to: string }>({ kind: "all", sort: "seats", to: first.reach?.id ?? "" });
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.scrollTo(0, 0); if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0); }, [model]);
  const back = (): void => { if (first.model || !model) onClose(); else setModel(null); };
  return (
    <main className="showroom" ref={top}>
      <div className="showroom-head">
        <button type="button" className="plain back" onClick={back}><ArrowLeft aria-hidden />{first.model || !model ? t("shop.back") : t("shop.all")}</button>
        <p>{t("hq.inBank")} <b className={desk.state.cash < 0 ? "down" : undefined}>{sum(desk.state.cash)}</b></p>
      </div>
      {refused && <p className="check warning" role="alert">{refused}</p>}
      {model
        ? <Fitting key={model} desk={desk} name={name} paint={paint} start={model} refit={first.refit === true} reach={placeOf(filter.to)} onDone={onDone} />
        : <Catalogue desk={desk} paint={paint} filter={filter} onFilter={setFilter} onPick={setModel} />}
    </main>
  );
}

/** Millions a month: when the best new aircraft earns less, a second base is worth a word. */
const LITTLE = 0.3;
function Catalogue({ desk: { home, state }, paint, filter, onFilter, onPick }: { desk: Desk; paint: Airline["paint"]; filter: { kind: Kind; sort: Sort; to: string }; onFilter: (filter: { kind: Kind; sort: Sort; to: string }) => void; onPick: (id: string) => void }) {
  const { kind, sort, to } = filter;
  const cities = useMemo(() => PLACES.filter((each) => each.id !== home.id && mayFly(home.country, each.country)).sort((one, two) => cityName(one.id).localeCompare(cityName(two.id))), [home]);
  const place = placeOf(to);
  const all = [...MODELS, ...state.lines.map((line) => modelOf(line.model))];
  const shown = all.filter((model) => (kind === "all" || kindOf(model) === kind) && (!place || !barred(home, place, model.id))).sort(SORTS[sort]);
  const good = useMemo(() => hints(home, state), [home, state]);
  // Home gives little more: a second city would.
  const roomElsewhere = !state.base && state.routes.length >= BASE_ROUTES && state.cash > BASE_COST * 2 && (good[0]?.profit ?? 0) < LITTLE && PLACES.some(({ id, country }) => id !== home.id && mayBase(home.country, country));
  const have = (id: string): number => state.fleet.filter((each) => bareOf(each.model) === id).reduce((count, { model }) => count + countOf(state, model), 0);
  return (
    <>
      <h1>{t("shop.title")}</h1>
      {good.length === 0 && state.fleet.length > 0 && !place && kind === "all" && <p className="hint">{t("shop.good.none")}</p>}
      {roomElsewhere && !place && kind === "all" && <p className="hint">{t("shop.good.base")}</p>}
      {good.length > 0 && !place && kind === "all" && (
        <section className="good" aria-labelledby="good-now">
          <h2 id="good-now">{t(state.fleet.length ? "shop.good.next" : "shop.good.first")}</h2>
          <div className="catalogue">
            {good.map((hint) => (
              <button key={`${hint.from} ${hint.model}`} type="button" className="card plane" onClick={() => onPick(hint.model)}>
                <span className="plane-name"><b>{modelOf(hint.model).name}</b><em>{gain(hint.profit)} {t("routes.aMonth")}</em></span>
                {state.base && <span className="hint">{t("base.fromCity", { city: cityName(hint.from) })}</span>}
                <span className="hint">{t("shop.good.flying", { cities: hint.to.slice(0, 3).map((city, at) => t(hint.now[at] ? "shop.good.more" : "shop.good.city", { city: cityName(city), flights: hint.flights[at] })).join(", ") })}</span>
                <span className="hint">{t("shop.good.pays", { count: hint.pays })}</span>
              </button>
            ))}
          </div>
          <p className="hint">{t("shop.good.about")}</p>
          <h2>{t("shop.all")}</h2>
        </section>
      )}
      <div className="filters">
        <div className="kinds" role="group" aria-label={t("fleet.kind")}>
          {KINDS.filter((id) => id !== "own" || state.lines.length > 0).map((id) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => onFilter({ ...filter, kind: id })}>{t(`kind.${id}`)}</button>)}
        </div>
        <label className="field"><span>{t("shop.reach")}</span>
          <select value={to} onChange={(event) => onFilter({ ...filter, to: event.target.value })}>
            <option value="">{t("shop.anywhere")}</option>
            {cities.map(({ id }) => <option key={id} value={id}>{cityName(id)}</option>)}
          </select>
        </label>
        <label className="field"><span>{t("shop.sort")}</span>
          <select value={sort} onChange={(event) => onFilter({ ...filter, sort: event.target.value as Sort })}>
            {(Object.keys(SORTS) as Sort[]).map((id) => <option key={id} value={id}>{t(`shop.by.${id}`)}</option>)}
          </select>
        </label>
      </div>
      {shown.length === 0 && <p className="hint">{t("fleet.none")}</p>}
      <div className="catalogue">
        {shown.map((model) => {
          const short = model.runway > home.runway;
          const got = have(model.id);
          return (
            <button key={model.id} type="button" className="card plane" disabled={short} onClick={() => onPick(model.id)}>
              <span className="plane-name"><b>{model.name}</b>{got > 0 && <em>{t("shop.have", { count: got })}</em>}</span>
              <SideView model={model} paint={paint} />
              <span className="figures-row">
                <span><small>{t("seats")}</small>{model.seats}</span>
                <span><small>{t("fact.flies")}</small>{unit("km", tens(model.range))}</span>
                <span><small>{t("fact.runway")}</small>{unit("m", tens(model.runway))}</span>
                <span><small>{t("fact.fuel")}</small>{unit("L", fixed(model.fuel, 1))}</span>
              </span>
              {short ? <span className="down">{t("fleet.short", { city: cityName(home.id) })}</span>
                : <span className="prices"><span>{t("fleet.rent", { sum: sum(leaseOf(state, model.id)) })}</span><span>{t("fleet.buy", { sum: money(priceOf(state, model.id)) })}</span></span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

type Pay = "rent" | "buy" | "order";

function Fitting({ desk, name, paint, start, refit, reach, onDone }: { desk: Desk; name: string; paint: Airline["paint"]; start: string; refit: boolean; reach?: Place; onDone: () => void }) {
  const { state, act } = desk;
  const [code, setCode] = useState(cabinIn(start));
  const [view, setView] = useState<"inside" | "outside">("inside");
  const [count, setCount] = useState(1);
  const [pay, setPay] = useState<Pay>("rent");
  const [title, setTitle] = useState("");
  const bare = bareOf(start);
  const id = withCabin(start, code);
  const model = modelOf(id);
  const makers = modelOf(bare);
  const cabin = cabinOf(model);
  const { cabins } = state;
  // The maker's own cabin may give business a part that is not on the scale.
  const share = SHARES.reduce<number>((best, each) => (Math.abs(each - cabin.share) < Math.abs(best - cabin.share) ? each : best), 0);
  const change = (patch: Partial<Cabin>): void => setCode(codeOf({ ...cabin, share, ...patch }));
  const saved = cabins.find((each) => each.code === code);
  const slide = (label: string, says: string, at: number, most: number, set: (at: number) => void): ReactNode => (
    <label className="slide"><span>{label}<b>{says}</b></span><input className="range" type="range" min={0} max={most} step={1} value={at} aria-valuetext={says} style={{ "--at": `${(at / most) * 100}%` } as React.CSSProperties} onChange={(event) => set(Number(event.target.value))} /></label>
  );
  const chip = (each: string | null, label: string): ReactNode => <button key={label} type="button" aria-pressed={each === code} onClick={() => setCode(each)}>{label}</button>;
  return (
    <div className="fitting">
      <section className="look">
        <h1>{model.name}</h1>
        <div className="look-view">
          {view === "inside" ? <SeatMap model={model} /> : <PaintedAircraft name={name} paint={paint} design={model.design} />}
          <div className="views">
            {(["inside", "outside"] as const).map((each) => <button key={each} type="button" aria-pressed={view === each} onClick={() => setView(each)}>{t(`fit.${each}`)}</button>)}
          </div>
        </div>
        <dl className="facts">
          <div><dt>{t("fit.business")}</dt><dd>{model.business}</dd></div>
          <div><dt>{t("fit.economy")}</dt><dd>{model.economy}</dd></div>
          <div><dt>{t("fit.most")}</dt><dd>{mostSeats(makers)}</dd></div>
          <div><dt>{t("fact.flies")}</dt><dd>{unit("km", tens(model.range))}</dd></div>
          <div><dt>{t("fact.runway")}</dt><dd>{unit("m", tens(model.runway))}</dd></div>
          <div><dt>{t("fact.fuel")}</dt><dd>{unit("L", fixed(model.fuel, 2))}</dd></div>
          <div><dt>{t("fact.speed")}</dt><dd>{unit("kmh", tens(model.speed))}</dd></div>
        </dl>
        <Try desk={desk} id={id} from={refit ? start : bare} fromLabel={refit ? t("try.now") : t("try.makers")} reach={reach} />
      </section>

      <section className="fit">
        <h2><Armchair aria-hidden />{t("fit.title")}</h2>
        <div className="chips" role="group" aria-label={t("fit.ready")}>
          {chip(null, t("fit.makers"))}
          {PRESETS.map((each) => chip(each.code, t(`fit.preset.${each.id}`)))}
        </div>
        {cabins.length > 0 && <><p className="hint">{t("fit.yours")}</p><div className="chips" role="group" aria-label={t("fit.yours")}>{cabins.map((each) => chip(each.code, each.name))}</div></>}
        {slide(t("fit.legroom"), `${t(`fit.room.${cabin.legroom as 28}`)}, ${unit("in", cabin.legroom)}`, LEGROOM.indexOf(cabin.legroom as 28), LEGROOM.length - 1, (at) => change({ legroom: LEGROOM[at] }))}
        {slide(t("fit.share"), share || model.business ? t("fit.shareOf", { percent: cabin.share, seats: model.business }) : t("fit.none"), SHARES.indexOf(share as 0), SHARES.length - 1, (at) => change({ share: SHARES[at] }))}
        {cabin.share > 0 && <Pick name={t("fit.seat")} value={cabin.beds ? 1 : 0} items={[{ id: 0, label: t("fit.recliner") }, { id: 1, label: t("fit.bed") }]} onPick={(beds) => change({ beds: beds === 1 })} />}
        <Pick name={t("fit.screens")} value={cabin.screens} items={([0, 1, 2] as const).map((each) => ({ id: each, label: t(`fit.screen.${each}`) }))} onPick={(screens) => change({ screens })} />
        <Pick name={t("fit.food")} value={cabin.food} items={([0, 1, 2] as const).map((each) => ({ id: each, label: t(`fit.meal.${each}`) }))} onPick={(food) => change({ food })} />
        <Pick name={t("fit.wifi")} value={cabin.wifi ? 1 : 0} items={[{ id: 0, label: t("fit.no") }, { id: 1, label: t("fit.yes") }]} onPick={(wifi) => change({ wifi: wifi === 1 })} />
        <dl className="comfort">
          <div><dt>{t("fit.shortFlights")}</dt><dd><Stars value={comfortOf(model, SHORT)} label={t("fit.shortFlights")} /></dd></div>
          <div><dt>{t("fit.longFlights")}</dt><dd><Stars value={comfortOf(model, LONG)} label={t("fit.longFlights")} /></dd></div>
        </dl>
        {saved ? <button type="button" className="link" onClick={() => act({ do: "dropCabin", name: saved.name })}><Trash2 aria-hidden />{t("fit.forget", { name: saved.name })}</button>
          : code !== null && !PRESETS.some((each) => each.code === code) && (
            <form className="keep" onSubmit={(event) => { event.preventDefault(); if (act({ do: "saveCabin", name: title.trim(), code })) setTitle(""); }}>
              <input value={title} maxLength={24} aria-label={t("fit.nameIt")} placeholder={t("fit.nameIt")} onChange={(event) => setTitle(event.target.value)} />
              <button type="submit" className="plain bordered" disabled={!title.trim() || (cabins.length >= MOST_SAVED && !cabins.some((each) => each.name === title.trim()))}><Save aria-hidden />{t("fit.keep")}</button>
              <p className="hint">{cabins.some((each) => each.name === title.trim()) ? t("fit.replaces", { name: title.trim() }) : t("fit.keepHint")}</p>
            </form>
          )}
      </section>

      {refit ? <Refit desk={desk} from={start} to={id} code={code} count={count} onCount={setCount} onDone={onDone} />
        : <Checkout desk={desk} id={id} count={count} onCount={setCount} pay={pay} onPay={setPay} onDone={onDone} />}
    </div>
  );
}

function Count({ value, most, onChange }: { value: number; most: number; onChange: (value: number) => void }) {
  return (
    <div className="count"><span>{t("shop.howMany")}</span>
      <button type="button" className="plain bordered square" aria-label={t("shop.fewer")} disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus aria-hidden /></button>
      <b aria-live="polite">{value}</b>
      <button type="button" className="plain bordered square" aria-label={t("shop.more")} disabled={value >= most} onClick={() => onChange(value + 1)}><Plus aria-hidden /></button>
    </div>
  );
}

function Checkout({ desk: { founding, state, home, act }, id, count, onCount, pay, onPay, onDone }: { desk: Desk; id: string; count: number; onCount: (count: number) => void; pay: Pay; onPay: (pay: Pay) => void; onDone: () => void }) {
  const short = modelOf(id).runway > home.runway;
  const coming = state.orders.reduce((all, each) => all + each.count, 0);
  const order = orderPrice(state, id, count) * count;
  const ways: { id: Pay; now: number; title: string; text: string }[] = [
    { id: "rent", now: leaseOf(state, id) * DEPOSIT * count, title: t("pay.rent"), text: t("pay.rentText", { sum: sum(leaseOf(state, id) * count), count: DEPOSIT }) },
    { id: "buy", now: priceOf(state, id) * count, title: t("pay.buy"), text: t("pay.buyText") },
    ...(isOwn(id) ? [] : [{ id: "order" as const, now: order * FIRST, title: t("pay.order", { percent: Math.round(cheaper(count) * 100) }), text: t("pay.orderText", { rest: sum(order * (1 - FIRST)), months: waits(state, id) }) }])
  ];
  const way = ways.find((each) => each.id === pay)!;
  // How long the money lasts with them, if that is shorter than without.
  const ends = useMemo(() => {
    const bought = (pay === "rent" ? rent : pay === "buy" ? buy : orderNow)(state, id, count).state;
    const then = bought ? lasts(founding, home, bought) : null;
    const now = then === null ? null : lasts(founding, home, state);
    return then !== null && (now === null || then < now) ? then : null;
  }, [founding, home, state, id, count, pay]);
  const tooMany = pay === "order" && coming + count > MOST_ORDERED;
  return (
    <section className="checkout">
      <h2>{t("pay.title")}</h2>
      <Count value={count} most={MOST_AT_ONCE} onChange={onCount} />
      <div className="ways" role="group" aria-label={t("pay.title")}>
        {ways.map((each) => (
          <button key={each.id} type="button" aria-pressed={each.id === pay} onClick={() => onPay(each.id)}>
            <b>{each.title}</b><strong>{sum(each.now)}</strong><small>{each.text}</small>
          </button>
        ))}
      </div>
      {tooMany && <p className="hint down">{t("why.enough")}</p>}
      {short && <p className="hint down">{t("fleet.short", { city: cityName(home.id) })}</p>}
      {state.cash < way.now && <p className="hint down">{t("why.noMoney")}</p>}
      {ends !== null && !short && !tooMany && <p className="check warning" role="status">{t("pay.tooFast", { count: ends })}</p>}
      <button type="button" className="save wide" disabled={short || tooMany || state.cash < way.now}
        onClick={() => { if (act(pay === "order" ? { do: "order", model: id, count } : { do: pay, model: id, count })) onDone(); }}>{t(`pay.do.${pay}`, { count, sum: sum(way.now) })}</button>
    </section>
  );
}

function Refit({ desk: { state, act }, from, to, code, count, onCount, onDone }: { desk: Desk; from: string; to: string; code: string | null; count: number; onCount: (count: number) => void; onDone: () => void }) {
  const all = countOf(state, from);
  const cost = refitCost(modelOf(to)) * count;
  const same = from === to;
  return (
    <section className="checkout">
      <h2>{t("refit.title")}</h2>
      <p className="hint">{t("refit.now", { name: cabinNameOf(state.cabins, from) })} {t("refit.next", { name: cabinName(state.cabins, code) })}</p>
      {all > 1 && <Count value={count} most={all} onChange={onCount} />}
      <p className="hint">{t(count === all ? "refit.all" : "refit.some")}</p>
      {!same && state.cash < cost && <p className="hint down">{t("why.noMoney")}</p>}
      <button type="button" className="save wide" disabled={same || state.cash < cost} onClick={() => { if (act({ do: "refit", model: from, cabin: code, count })) onDone(); }}>{same ? t("refit.same") : t("refit.do", { sum: sum(cost) })}</button>
    </section>
  );
}

/** What one of them could earn on a route, beside the cabin it had before. */
function Try({ desk: { home, state }, id, from, fromLabel, reach }: { desk: Desk; id: string; from: string; fromLabel: string; reach?: Place }) {
  const bare = bareOf(id);
  const roads = useMemo(() => {
    const flown = state.routes.map((route) => ({ start: startOf(home, route), to: placeOf(route.to)! }));
    const others = PLACES.filter((to) => to !== reach && to.id !== home.id && !routeTo(home, state, to)).filter((to) => !barred(home, to, bare))
      .sort((one, two) => marketNow(home, state, two).people - marketNow(home, state, one).people).slice(0, 10).map((to) => ({ start: home, to }));
    return [...(reach && !flown.some(({ to }) => to === reach) ? [{ start: home, to: reach }] : []), ...flown, ...others].filter(({ start, to }) => !barred(home, to, bare, start));
  }, [home, state, bare, reach]);
  // Opens on the city asked for, or else where this aircraft does best.
  const [at, setAt] = useState(() => {
    if (reach) return Math.max(0, roads.findIndex(({ to }) => to === reach));
    const earns = roads.map(({ start, to }) => tryOut(home, state, to, bare, start)?.profit ?? -Infinity);
    return Math.max(0, earns.indexOf(Math.max(...earns)));
  });
  const road = roads[at] ?? roads[0];
  const now = road && tryOut(home, state, road.to, id, road.start);
  const before = road && id !== from ? tryOut(home, state, road.to, from, road.start) : null;
  if (!road || !now) return null;
  return (
    <div className="try">
      <label className="field"><span>{t("try.title")}</span>
        <select value={roads.indexOf(road)} onChange={(event) => setAt(Number(event.target.value))}>
          {roads.map(({ start, to }, index) => <option key={index} value={index}>{cityName(start.id)} – {cityName(to.id)}</option>)}
        </select>
      </label>
      <dl className="figures">
        <div className="sum"><dt>{t("try.this")}</dt><dd className={tone(now.profit)}>{gain(now.profit)}</dd></div>
        {before && <div><dt>{fromLabel}</dt><dd className={tone(before.profit)}>{gain(before.profit)}</dd></div>}
        <div><dt>{t("route.filled")}</dt><dd>{Math.round(now.load * 100)}%</dd></div>
      </dl>
      <p className="hint">{t("try.hint")}</p>
    </div>
  );
}
