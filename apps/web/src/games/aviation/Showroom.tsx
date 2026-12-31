import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Armchair, Banknote, BedDouble, Briefcase, CalendarDays, CalendarClock, Coins, Cookie, Crown, Factory, Fuel, Gauge, KeyRound, LayoutGrid, Minus, Moon, Palmtree, Pencil, Plane, PlaneTakeoff, Plus, Recycle, Route as RouteIcon, Save, Sparkles, SlidersHorizontal, Projector, Smartphone, Sofa, Star, Trash2, Tv, UtensilsCrossed, Users, Wifi, WifiOff, X, type LucideIcon } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { ageOf, usedFor } from "@isputnik/games-engine/aviation/airline/game";
import { usedUntil, wearAt, type Used } from "@isputnik/games-engine/aviation/airline/ageing";
import { FIRST_SEATS, LEGROOM, MOST_SAVED, PRESETS, presetsIn, SHARES, cabinIn, bareOf, cabinOf, codeOf, comfortOf, refitCost, withCabin, type Cabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { MOST_AT_ONCE } from "@isputnik/games-engine/aviation/airline/decisions";
import { baseCost, BASE_ROUTES, barred, buy, countOf, hints, lasts, marketNow, order as orderNow, rent, routeTo, startOf, tryOut } from "@isputnik/games-engine/aviation/airline/game";
import { DEPOSIT, modelOf, saleOf, soldNow, type Model } from "@isputnik/games-engine/aviation/airline/market";
import { FIRST, MOST_ORDERED, buildsNow, mayTake, cheaper, isOwn, leaseOf, orderPrice, priceOf, WAITS } from "@isputnik/games-engine/aviation/airline/makers";
import { PLACES, mayFly, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { mayBase } from "@isputnik/games-engine/aviation/airline/world";
import { gain, sum, tone } from "./airline-money";
import { PHONES, isThere, screensIn } from "@isputnik/games-engine/aviation/airline/times";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { cabinName, cabinNameOf } from "./cabin-words";
import { PaintedAircraft } from "./Hangar";
import type { Desk } from "./Headquarters";
import { has } from "@isputnik/games-engine/aviation/airline/progress";
import { Locked } from "./Progress";
import { SeatMap } from "./SeatMap";
import { SideView } from "./SideView";
import { t } from "./text";
import { cityName, fixed, money, tens, unit } from "./words";

const KINDS = ["all", "small", "one", "two", "own"] as const;
type Kind = (typeof KINDS)[number];
/** What the menu opens on: the whole catalogue, one aircraft, or a new cabin for some you have. */
export interface Visit { model?: string; refit?: boolean; reach?: Place; kind?: Kind; used?: boolean }
/** The bigger the aircraft, the bigger its picture. */
const KIND_ICONS: Record<Kind, { icon: LucideIcon; size: number }> = { all: { icon: LayoutGrid, size: 18 }, small: { icon: Plane, size: 13 }, one: { icon: Plane, size: 18 }, two: { icon: Plane, size: 24 }, own: { icon: Pencil, size: 17 } };
/** Up to 110 seats an aircraft is small. */
const kindOf = ({ id, seats, aisles }: Model): Kind => (isOwn(id) ? "own" : aisles > 1 ? "two" : seats <= 110 ? "small" : "one");
const SORTS = {
  seats: (one: Model, two: Model) => one.seats - two.seats,
  price: (one: Model, two: Model) => one.price - two.price,
  range: (one: Model, two: Model) => two.range - one.range,
  fuel: (one: Model, two: Model) => one.fuel - two.fuel
};
type Sort = keyof typeof SORTS;
const SORT_ICONS: Record<Sort, LucideIcon> = { seats: Users, price: Coins, range: RouteIcon, fuel: Fuel };
const PRESET_ICONS: Record<(typeof PRESETS)[number]["id"], LucideIcon> = { holiday: Palmtree, business: Briefcase, comfort: Sofa, longHaul: Moon };
const SHORT = 2;
const LONG = 8;

/** One thing to choose, every answer one click away. */
function Pick<Item extends string | number>({ name, says, value, items, onPick }: { name: string; says?: string; value: Item; items: { id: Item; label: string; icon?: LucideIcon; size?: number }[]; onPick: (id: Item) => void }) {
  return (
    <div className="part"><span className="part-name"><span id={`fit-${name}`}>{name}</span>{says && <b>{says}</b>}</span>
      <div className={items.some(({ icon }) => icon) ? "kinds with-icons" : "kinds"} role="group" aria-labelledby={`fit-${name}`}>{items.map(({ id, label, icon: Icon, size }) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{Icon && <i><Icon aria-hidden style={{ width: size ?? 18, height: size ?? 18 }} /></i>}{label}</button>)}</div>
    </div>
  );
}

export function Stars({ value, label }: { value: number; label: string }) {
  const on = Math.round(value);
  return <span className="stars" role="img" aria-label={t("fit.stars", { label, value: on })}>{[1, 2, 3, 4, 5].map((each) => <Star key={each} className={each <= on ? "on" : undefined} aria-hidden />)}</span>;
}

export function Showroom({ desk, name, paint, first, refused, onDone, onClose }: { desk: Desk; name: string; paint: Airline["paint"]; first: Visit; refused: string | null; onDone: () => void; onClose: () => void }) {
  const [model, setModel] = useState(first.model ?? null);
  const [filter, setFilter] = useState<{ kind: Kind; sort: Sort; to: string }>({ kind: first.kind ?? "all", sort: "seats", to: first.reach?.id ?? "" });
  const [used, setUsed] = useState(first.used === true);
  const [offer, setOffer] = useState<string | null>(null);
  const chosen = offer === null ? undefined : usedFor(desk.home, desk.state).find(({ key }) => key === offer);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.closest(".page")?.scrollTo(0, 0); if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0); }, [model, offer]);
  return (
    <div className="shop" ref={top}>
      <div className="shop-head">
        {first.refit ? <button type="button" className="plain back" onClick={onClose}><ArrowLeft aria-hidden />{t("tab.fleet")}</button>
          : model || chosen ? <button type="button" className="plain back" onClick={() => { setModel(null); setOffer(null); }}><ArrowLeft aria-hidden />{t("shop.all")}</button>
            : <h1>{t("shop.title")}</h1>}
      </div>
      {model
        ? <Fitting key={model} desk={desk} name={name} paint={paint} start={model} refit={first.refit === true} reach={placeOf(filter.to)} refused={refused} onDone={onDone} />
        : chosen ? <UsedDesk key={chosen.key} desk={desk} name={name} paint={paint} offer={chosen} reach={placeOf(filter.to)} refused={refused} onDone={onDone} />
        : <>
          <Pick name={t("used.which")} value={used ? "used" : "new"} items={[{ id: "new", label: t("used.new"), icon: Sparkles }, { id: "used", label: t("used.used"), icon: Recycle }]} onPick={(id) => setUsed(id === "used")} />
          {used ? <UsedList desk={desk} paint={paint} onPick={setOffer} />
        : <Catalogue desk={desk} paint={paint} filter={filter} onFilter={setFilter} onPick={setModel} />}
        </>}
    </div>
  );
}

/** Millions a month: when the best new aircraft earns less, a second base is worth a word. */
const LITTLE = 0.3;
function Catalogue({ desk: { home, state }, paint, filter, onFilter, onPick }: { desk: Desk; paint: Airline["paint"]; filter: { kind: Kind; sort: Sort; to: string }; onFilter: (filter: { kind: Kind; sort: Sort; to: string }) => void; onPick: (id: string) => void }) {
  const { kind, sort, to } = filter;
  const cities = useMemo(() => PLACES.filter((each) => each.id !== home.id && mayFly(home.country, each.country)).sort((one, two) => cityName(one.id).localeCompare(cityName(two.id))), [home]);
  const place = placeOf(to);
  const all = [...soldNow(state), ...state.lines.map((line) => modelOf(line.model))];
  const shown = all.filter((model) => (kind === "all" || kindOf(model) === kind) && (!place || !barred(home, place, model.id))).sort(SORTS[sort]);
  const good = useMemo(() => hints(home, state), [home, state]);
  // Home gives little more: a second city would.
  const roomElsewhere = !state.base && state.routes.length >= BASE_ROUTES && state.cash > baseCost(state) * 2 && (good[0]?.profit ?? 0) < LITTLE && PLACES.some(({ id, country }) => id !== home.id && mayBase(home.country, country, yearNow(state)));
  const have = (id: string): number => state.fleet.filter((each) => bareOf(each.model) === id).reduce((count, { model }) => count + countOf(state, model), 0);
  return (
    <>
      {good.length === 0 && state.fleet.length > 0 && !place && kind === "all" && <p className="hint">{t("shop.good.none")}</p>}
      {roomElsewhere && !place && kind === "all" && <p className="hint">{t("shop.good.base")}</p>}
      {good.length > 0 && !place && kind === "all" && (
        <section className="good" aria-labelledby="good-now">
          <h2 id="good-now">{t(state.fleet.length ? "shop.good.next" : "shop.good.first")}</h2>
          <div className="catalogue">
            {good.map((hint) => (
              <button key={`${hint.from} ${hint.model}`} type="button" className="card plane" onClick={() => onPick(hint.model)}>
                <span className="plane-name"><b>{modelOf(hint.model).name}</b><em>{gain(hint.profit)} {t("routes.aMonth")}</em></span>
                <SideView model={modelOf(hint.model)} paint={paint} />
                {state.base && <span className="hint">{t("base.fromCity", { city: cityName(hint.from) })}</span>}
                <span className="hint">{t("shop.good.flying", { cities: hint.to.slice(0, 3).map((city, at) => t(hint.now[at] ? "shop.good.more" : "shop.good.city", { city: cityName(city), flights: hint.flights[at] })).join(", ") })}</span>
                {hint.risky && <span className="hint down">{t("shop.good.risky", { needs: money(hint.needs) })}</span>}
              </button>
            ))}
          </div>
          <p className="hint">{t("shop.good.about")}</p>
          <h2>{t("shop.all")}</h2>
        </section>
      )}
      <div className="filters">
        <Pick name={t("fleet.kind")} value={kind} items={KINDS.filter((id) => id !== "own" || state.lines.length > 0).map((id) => ({ id, label: t(`kind.${id}`), ...KIND_ICONS[id] }))} onPick={(id) => onFilter({ ...filter, kind: id })} />
        <Pick name={t("shop.sort")} value={sort} items={(Object.keys(SORTS) as Sort[]).map((id) => ({ id, label: t(`shop.by.${id}`), icon: SORT_ICONS[id] }))} onPick={(id) => onFilter({ ...filter, sort: id })} />
        <label className="field"><span>{t("shop.reach")}</span>
          <select value={to} onChange={(event) => onFilter({ ...filter, to: event.target.value })}>
            <option value="">{t("shop.anywhere")}</option>
            {cities.map(({ id }) => <option key={id} value={id}>{cityName(id)}</option>)}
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
                <span><Users aria-hidden /><span>{model.seats}<small>{t("seats")}</small></span></span>
                <span><RouteIcon aria-hidden /><span>{unit("km", tens(model.range))}<small>{t("fact.flies")}</small></span></span>
                <span><Fuel aria-hidden /><span>{unit("L", fixed(model.fuel, 1))}<small>{t("fact.fuel")}</small></span></span>
              </span>
              {saleWords(state, model)}
              {short ? <span className="down">{t("fleet.short", { city: cityName(home.id) })}</span>
                : <span className="prices"><span><KeyRound aria-hidden />{t("fleet.rent", { sum: sum(leaseOf(state, model.id)) })}</span><span><Banknote aria-hidden />{t("fleet.buy", { sum: money(priceOf(state, model.id)) })}</span></span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Used aircraft of other airlines: a few, and others every three months. */
function UsedList({ desk: { home, state }, paint, onPick }: { desk: Desk; paint: Airline["paint"]; onPick: (key: string) => void }) {
  const offers = usedFor(home, state);
  return (
    <>
      <p className="hint">{t("used.about")} {t("used.next", { count: usedUntil(state) })}</p>
      {offers.length === 0 && <p className="hint">{t("used.none")}</p>}
      <div className="catalogue">
        {offers.map(({ key, model: id, age, price, count }) => {
          const model = modelOf(id);
          return (
            <button key={key} type="button" className="card plane" onClick={() => onPick(key)}>
              <span className="plane-name"><b>{model.name}</b><em>{t("used.left", { count })}</em></span>
              <SideView model={model} paint={paint} />
              <span className="figures-row">
                <span><Users aria-hidden /><span>{model.seats}<small>{t("seats")}</small></span></span>
                <span><RouteIcon aria-hidden /><span>{unit("km", tens(model.range))}<small>{t("fact.flies")}</small></span></span>
                <span><CalendarDays aria-hidden /><span>{t("used.years", { count: age })}<small>{t("used.age")}</small></span></span>
              </span>
              <span className="prices"><span><Banknote aria-hidden />{t("fleet.buy", { sum: sum(price) })}</span><span className="hint">{t("used.wasNew", { sum: money(model.price) })}</span></span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** One used aircraft: what it could earn, and buying it. */
function UsedDesk({ desk, name, paint, offer: { key, model: id, age, price, count }, reach, refused, onDone }: { desk: Desk; name: string; paint: Airline["paint"]; offer: Used; reach?: Place; refused: string | null; onDone: () => void }) {
  const { state, act } = desk;
  const model = modelOf(id);
  const trying = useRoads(desk, id, reach);
  const more = Math.round((wearAt(age) - 1) * 100);
  const sold = soldNow(state).some((each) => each.id === id);
  // Aircraft of one model share their age, so those it has seem older with this one.
  const had = state.fleet.find((each) => each.model === id)?.owned;
  return (
    <div className="fitting">
      <section className="look">
        <h1>{model.name}</h1>
        <div className="look-view"><PaintedAircraft name={name} paint={paint} design={model.design} /></div>
        <dl className="facts">
          <div><dt><CalendarDays aria-hidden />{t("used.age")}</dt><dd>{t("used.years", { count: age })}</dd></div>
          <div><dt><Users aria-hidden />{t("seats")}</dt><dd>{model.seats}</dd></div>
          <div><dt><RouteIcon aria-hidden />{t("fact.flies")}</dt><dd>{unit("km", tens(model.range))}</dd></div>
          <div><dt><PlaneTakeoff aria-hidden />{t("fact.runway")}</dt><dd>{unit("m", tens(model.runway))}</dd></div>
          <div><dt><Fuel aria-hidden />{t("fact.fuel")}</dt><dd>{unit("L", fixed(model.fuel, 2))}</dd></div>
          <div><dt><Gauge aria-hidden />{t("fact.speed")}</dt><dd>{unit("kmh", tens(model.speed))}</dd></div>
        </dl>
        <Try desk={desk} id={id} from={id} fromLabel="" trying={trying} age={age} />
      </section>
      <section className="fit">
        <h2>{t("used.title")}</h2>
        <dl className="figures">
          <div className="sum"><dt>{t("used.price")}</dt><dd>{sum(price)}</dd></div>
          {sold && <div><dt>{t("used.newPrice")}</dt><dd>{sum(priceOf(state, id))}</dd></div>}
          {sold && <div><dt>{t("used.newRent")}</dt><dd>{sum(leaseOf(state, id))}</dd></div>}
        </dl>
        <p className="hint">{t(more > 0 ? "used.repairs" : "used.likeNew", { percent: more })} {t("used.later")}</p>
        {!sold && <p className="hint">{t("used.gone")}</p>}
        {!!had && <p className="hint">{t("used.mixed", { count: Math.round((ageOf(state, id) * had + age) / (had + 1)) })}</p>}
        {state.cash < price && <p className="hint down">{t("why.noMoney")}</p>}
        {refused && <p className="check warning" role="alert">{refused}</p>}
        <button type="button" className="save wide" disabled={state.cash < price} onClick={() => { if (act({ do: "used", key })) onDone(); }}>{t("used.buy", { sum: sum(price) })}</button>
        <p className="hint">{t("used.left", { count })}</p>
      </section>
    </div>
  );
}

/** That it is new, or leaves the shop when the year is over. */
function saleWords(state: Desk["state"], model: Model): ReactNode {
  const { from, until } = saleOf(model);
  const year = yearNow(state);
  if (until === year) return <span className="hint down">{t("shop.lastYear")}</span>;
  return from === year && from > state.began ? <span className="hint up">{t("shop.newYear")}</span> : null;
}

type Pay = "rent" | "buy" | "order";

function Fitting({ desk, name, paint, start, refit, reach, refused, onDone }: { refused: string | null; desk: Desk; name: string; paint: Airline["paint"]; start: string; refit: boolean; reach?: Place; onDone: () => void }) {
  const { state, act } = desk;
  const [code, setCode] = useState(cabinIn(start));
  const [view, setView] = useState<"inside" | "outside">("inside");
  // A new cabin for all of them: some alone may be needed for the present flights.
  const [count, setCount] = useState(refit ? countOf(state, start) : 1);
  const [pay, setPay] = useState<Pay>("rent");
  const [title, setTitle] = useState("");
  const bare = bareOf(start);
  const id = withCabin(start, code);
  const model = modelOf(id);
  const cabin = cabinOf(model);
  const { cabins } = state;
  const year = yearNow(state);
  const presets = useMemo(() => presetsIn(year), [year]);
  // The maker's own cabin may give business a part that is not on the scale.
  const share = SHARES.reduce<number>((best, each) => (Math.abs(each - cabin.share) < Math.abs(best - cabin.share) ? each : best), 0);
  const change = (patch: Partial<Cabin>): void => setCode(codeOf({ ...cabin, share, ...patch }));
  const saved = cabins.find((each) => each.code === code);
  const known = code === null || presets.some((each) => each.code === code) || saved !== undefined;
  const [mixing, setMixing] = useState(!known);
  const trying = useRoads(desk, bare, reach);
  const { road } = trying;
  const ready: { code: string | null; label: string; icon: LucideIcon }[] = [
    { code: null, label: t("fit.makers"), icon: Factory },
    ...presets.map((each) => ({ code: each.code, label: t(`fit.preset.${each.id}`), icon: PRESET_ICONS[each.id] })),
    ...cabins.map((each) => ({ code: each.code, label: each.name, icon: Save }))
  ];
  // What every ready cabin would earn on the chosen route, so that one look is enough.
  const earns = useMemo(() => new Map([null, ...presets.map((each) => each.code), ...cabins.map((each) => each.code)].map((each) => [each, road ? tryOut(desk.home, state, road.to, withCabin(bare, each), road.start)?.profit ?? null : null])), [desk.home, state, cabins, presets, bare, road]);
  const top = Math.max(...[...earns.values()].map((each) => each ?? -Infinity));
  const tile = (each: string | null, label: string, Icon: LucideIcon): ReactNode => {
    const profit = earns.get(each) ?? null;
    return (
      <button key={label} type="button" aria-pressed={each === code && !mixing} onClick={() => { setCode(each); setMixing(false); }}>
        <Icon aria-hidden /><b>{label}</b><small>{t("fit.seats", { count: modelOf(withCabin(bare, each)).seats })}</small>
        {profit !== null && <em className={tone(profit)}>{gain(profit)}</em>}
        {profit !== null && profit === top && <strong>{t("fit.best")}</strong>}
      </button>
    );
  };
  return (
    <div className="fitting">
      <section className="look">
        <h1>{model.name}</h1>
        {saleWords(state, modelOf(bare))}
        <div className="look-view">
          {view === "inside" ? <SeatMap model={model} /> : <PaintedAircraft name={name} paint={paint} design={model.design} />}
          <div className="views">
            {(["inside", "outside"] as const).map((each) => <button key={each} type="button" aria-pressed={view === each} onClick={() => setView(each)}>{t(`fit.${each}`)}</button>)}
          </div>
        </div>
        <dl className="facts">
          {!!model.first && <div><dt><i className="dot first" />{t("fit.first")}</dt><dd>{model.first}</dd></div>}
          <div><dt><i className="dot business" />{t("fit.business")}</dt><dd>{model.business}</dd></div>
          <div><dt><i className="dot economy" />{t("fit.economy")}</dt><dd>{model.economy}</dd></div>
          <div><dt><RouteIcon aria-hidden />{t("fact.flies")}</dt><dd>{unit("km", tens(model.range))}</dd></div>
          <div><dt><PlaneTakeoff aria-hidden />{t("fact.runway")}</dt><dd>{unit("m", tens(model.runway))}</dd></div>
          <div><dt><Fuel aria-hidden />{t("fact.fuel")}</dt><dd>{unit("L", fixed(model.fuel, 2))}</dd></div>
          <div><dt><Gauge aria-hidden />{t("fact.speed")}</dt><dd>{unit("kmh", tens(model.speed))}</dd></div>
        </dl>
        <Try desk={desk} id={id} from={refit ? start : bare} fromLabel={refit ? t("try.now") : t("try.makers")} trying={trying} />
      </section>

      <section className="fit">
        <h2><Armchair aria-hidden />{t("fit.title")}</h2>
        {road && <p className="hint">{t("fit.earns", { from: cityName(road.start.id), to: cityName(road.to.id) })}</p>}
        <div className="ready" role="group" aria-label={t("fit.ready")}>
          {ready.map((each) => tile(each.code, each.label, each.icon))}
          <button type="button" aria-pressed={mixing} onClick={() => setMixing(true)}><SlidersHorizontal aria-hidden /><b>{t("fit.mix")}</b><small>{t("fit.mixHint")}</small></button>
        </div>
        {mixing && (
          <div className="mix">
            <Pick name={t("fit.legroom")} says={`${t(`fit.room.${cabin.legroom as 28}`)}, ${unit("in", cabin.legroom)}`} value={cabin.legroom} items={LEGROOM.map((each) => ({ id: each as number, label: String(each) }))} onPick={(legroom) => change({ legroom })} />
            <Pick name={t("fit.share")} says={share || model.business ? t("fit.shareOf", { percent: cabin.share, seats: model.business }) : t("fit.none")} value={share} items={SHARES.map((each) => ({ id: each as number, label: String(each) }))} onPick={(next) => change({ share: next })} />
            {cabin.share > 0 && isThere("beds", year) && <Pick name={t("fit.seat")} value={cabin.beds ? 1 : 0} items={[{ id: 0, label: t("fit.recliner"), icon: Armchair }, { id: 1, label: t("fit.bed"), icon: BedDouble }]} onPick={(beds) => change({ beds: beds === 1 })} />}
            <Pick name={t("fit.first")} says={model.first ? t("fit.firstOf", { seats: model.first }) : t("fit.none")} value={cabin.first ?? 0} items={FIRST_SEATS.map((each) => ({ id: each as number, label: each ? String(each) : t("fit.none"), icon: each ? Crown : X }))} onPick={(seats) => change({ first: seats })} />
            {!!cabin.first && <p className="hint">{t(cabin.first > (model.first ?? 0) ? "fit.firstLess" : "fit.firstHint")}</p>}
            {screensIn(year) > 0 && <Pick name={t("fit.screens")} value={cabin.screens} items={([0, 1, 2] as const).filter((each) => each <= screensIn(year)).map((each) => ({ id: each, label: t(each === 1 && year < PHONES ? "fit.screen.shared" : `fit.screen.${each}`), icon: [X, year < PHONES ? Projector : Smartphone, Tv][each] }))} onPick={(screens) => change({ screens })} />}
            <Pick name={t("fit.food")} value={cabin.food} items={([0, 1, 2] as const).map((each) => ({ id: each, label: t(`fit.meal.${each}`), icon: [X, Cookie, UtensilsCrossed][each] }))} onPick={(food) => change({ food })} />
            {isThere("wifi", year) && <Pick name={t("fit.wifi")} value={cabin.wifi ? 1 : 0} items={[{ id: 0, label: t("fit.no"), icon: WifiOff }, { id: 1, label: t("fit.yes"), icon: Wifi }]} onPick={(wifi) => change({ wifi: wifi === 1 })} />}
          </div>
        )}
        <dl className="comfort">
          <div><dt>{t("fit.shortFlights")}</dt><dd><Stars value={comfortOf(model, SHORT, year)} label={t("fit.shortFlights")} /></dd></div>
          <div><dt>{t("fit.longFlights")}</dt><dd><Stars value={comfortOf(model, LONG, year)} label={t("fit.longFlights")} /></dd></div>
        </dl>
        {saved ? <button type="button" className="link" onClick={() => act({ do: "dropCabin", name: saved.name })}><Trash2 aria-hidden />{t("fit.forget", { name: saved.name })}</button>
          : mixing && code !== null && !presets.some((each) => each.code === code) && (
            <form className="keep" onSubmit={(event) => { event.preventDefault(); if (act({ do: "saveCabin", name: title.trim(), code })) setTitle(""); }}>
              <input value={title} maxLength={24} aria-label={t("fit.nameIt")} placeholder={t("fit.nameIt")} onChange={(event) => setTitle(event.target.value)} />
              <button type="submit" className="plain bordered" disabled={!title.trim() || (cabins.length >= MOST_SAVED && !cabins.some((each) => each.name === title.trim()))}><Save aria-hidden />{t("fit.keep")}</button>
              <p className="hint">{cabins.some((each) => each.name === title.trim()) ? t("fit.replaces", { name: title.trim() }) : t("fit.keepHint")}</p>
            </form>
          )}
      </section>

      {refit ? <Refit desk={desk} from={start} to={id} code={code} count={count} onCount={setCount} refused={refused} onDone={onDone} />
        : <Checkout desk={desk} id={id} count={count} onCount={setCount} pay={pay} onPay={setPay} refused={refused} onDone={onDone} />}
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

function Checkout({ desk, id, count, onCount, pay, onPay, refused, onDone }: { refused: string | null; desk: Desk; id: string; count: number; onCount: (count: number) => void; pay: Pay; onPay: (pay: Pay) => void; onDone: () => void }) {
  const { founding, state, home, act } = desk;
  const short = modelOf(id).runway > home.runway;
  const coming = state.orders.reduce((all, each) => all + each.count, 0);
  const order = orderPrice(state, id, count) * count;
  const ways: { id: Pay; now: number; icon: LucideIcon; title: string; text: string }[] = [
    { id: "rent", now: leaseOf(state, id) * DEPOSIT * count, icon: KeyRound, title: t("pay.rent"), text: t("pay.rentText", { sum: sum(leaseOf(state, id) * count), count: DEPOSIT }) },
    { id: "buy", now: priceOf(state, id) * count, icon: Banknote, title: t("pay.buy"), text: t("pay.buyText") },
    ...(isOwn(id) ? [] : [{ id: "order" as const, now: order * FIRST, icon: CalendarClock, title: t("pay.order", { percent: Math.round(cheaper(count) * 100) }), text: t("pay.orderText", { rest: sum(order * (1 - FIRST)), months: WAITS }) }])
  ];
  const way = ways.find((each) => each.id === pay)!;
  // How long the money lasts with them, if that is shorter than without.
  const ends = useMemo(() => {
    const bought = (pay === "rent" ? rent : pay === "buy" ? buy : orderNow)(state, id, count).state;
    const then = bought ? lasts(founding, home, bought) : null;
    const now = then === null ? null : lasts(founding, home, state);
    return then !== null && (now === null || then < now) ? then : null;
  }, [founding, home, state, id, count, pay]);
  const locked = pay === "order" && !has(state, "order");
  const tooMany = pay === "order" && coming + count > MOST_ORDERED;
  // Its own factory builds only so many: the airline gets the first of them.
  const free = isOwn(id) ? mayTake(state, id) : MOST_AT_ONCE;
  return (
    <section className="checkout">
      <h2>{t("pay.title")}</h2>
      <Count value={count} most={Math.min(MOST_AT_ONCE, free)} onChange={onCount} />
      {isOwn(id) && Number.isFinite(free) && <p className={count > free ? "hint down" : "hint"}>{free ? t("factory.yours", { count: free }) : t("factory.noneLeft")} {t("factory.builds", { count: buildsNow(state) })}</p>}
      <div className="ways" role="group" aria-label={t("pay.title")}>
        {ways.map((each) => (
          <button key={each.id} type="button" aria-pressed={each.id === pay} onClick={() => onPay(each.id)}>
            <each.icon aria-hidden /><b>{each.title}</b><strong>{sum(each.now)}</strong><small>{each.text}</small>
          </button>
        ))}
      </div>
      {locked && <Locked desk={desk} step="order" />}
      {tooMany && <p className="hint down">{t("why.enough")}</p>}
      {short && <p className="hint down">{t("fleet.short", { city: cityName(home.id) })}</p>}
      {state.cash < way.now && <p className="hint down">{t("why.noMoney")}</p>}
      {ends !== null && !short && !tooMany && <p className="check warning" role="status">{t("pay.tooFast", { count: ends })}</p>}
      {refused && <p className="check warning" role="alert">{refused}</p>}
      <button type="button" className="save wide" disabled={short || locked || tooMany || count > free || state.cash < way.now}
        onClick={() => { if (act(pay === "order" ? { do: "order", model: id, count } : { do: pay, model: id, count })) onDone(); }}>{t(`pay.do.${pay}`, { count, sum: sum(way.now) })}</button>
    </section>
  );
}

function Refit({ desk: { state, act }, from, to, code, count, onCount, refused, onDone }: { refused: string | null; desk: Desk; from: string; to: string; code: string | null; count: number; onCount: (count: number) => void; onDone: () => void }) {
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
      {refused && <p className="check warning" role="alert">{refused}</p>}
      <button type="button" className="save wide" disabled={same || state.cash < cost} onClick={() => { if (act({ do: "refit", model: from, cabin: code, count })) onDone(); }}>{same ? t("refit.same") : t("refit.do", { sum: sum(cost) })}</button>
    </section>
  );
}

interface Road { start: Place; to: Place }
interface Trying { roads: Road[]; road: Road | undefined; onRoad: (at: number) => void }
/** The routes an aircraft can be tried on, and the one chosen. */
function useRoads({ home, state }: Desk, bare: string, reach?: Place): Trying {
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
  return { roads, road: roads[at] ?? roads[0], onRoad: setAt };
}

/** What one of them could earn on a route, beside the cabin it had before. */
function Try({ desk: { home, state }, id, from, fromLabel, trying: { roads, road, onRoad }, age }: { desk: Desk; id: string; from: string; fromLabel: string; trying: Trying; age?: number }) {
  const now = road && tryOut(home, state, road.to, id, road.start, age);
  const before = road && id !== from ? tryOut(home, state, road.to, from, road.start) : null;
  if (!road || !now) return null;
  return (
    <div className="try">
      <label className="field"><span>{t("try.title")}</span>
        <select value={roads.indexOf(road)} onChange={(event) => onRoad(Number(event.target.value))}>
          {roads.map(({ start, to }, index) => <option key={index} value={index}>{cityName(start.id)} – {cityName(to.id)}</option>)}
        </select>
      </label>
      <dl className="figures">
        <div className="sum"><dt>{t("try.this")}</dt><dd className={tone(now.profit)}>{gain(now.profit)}</dd></div>
        {before && <div><dt>{fromLabel}</dt><dd className={tone(before.profit)}>{gain(before.profit)}</dd></div>}
        <div><dt>{t("route.filled")}</dt><dd>{Math.round(now.load * 100)}%</dd></div>
      </dl>
      <p className="hint">{t(age === undefined ? "try.hint" : "used.tryHint")}</p>
    </div>
  );
}
