import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, CalendarClock, CalendarDays, FastForward, ChevronsRight, Armchair, Banknote, KeyRound, Menu as MenuIcon, Plane, PlaneTakeoff, Plus, RotateCcw, Route as RouteIcon, Search, ShoppingCart, Undo2, UserCog, Users, Swords, Wallet, X, Utensils } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { conditionsOf, flying, worldNow } from "@isputnik/games-engine/aviation/airline/events";
import { CROWDED, LOW, flightsOf, holdsOf, strengthOf, losing, patienceOf, rivalOf } from "@isputnik/games-engine/aviation/airline/rivals";
import { FUEL, DAILY, HOURS, hoursOf, knownAt, marketIn, whoFlies } from "@isputnik/games-engine/aviation/airline/economy";
import { found, type Founding } from "@isputnik/games-engine/aviation/airline/founding";
import { MOST_BASES, basesOf, isBack, groupOf, TAX, taxFree, usesOf, type Use, rateOf, thinOf, ageOf, agedCost, baseCost, baseMonthly, BASE_MONTHLY, BASE_ROUTES, recovers, OPENING, PATIENCE, outlook, unnamed, routeTo, startOf, barred, brokenOf, fightOf, managerCost, sharingOf, NOTHING, earnsOf, faresOf, isStrong, payWays, sourMonths, keyOf, marketNow, penaltyOf, rewardOf, sizeOf, busy, forecast, idleRent, lasts, most, progress, rentOf, resale, resultOf, worth, type Refusal, type State } from "@isputnik/games-engine/aviation/airline/game";
import { YOUNG, rentedAge } from "@isputnik/games-engine/aviation/airline/ageing";
import { modelOf, soldNow } from "@isputnik/games-engine/aviation/airline/market";
import { TODAY, yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { leaseOf } from "@isputnik/games-engine/aviation/airline/makers";
import { PLACES, distance, mayFly, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { PRICES, YEAR, onSale, type Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import { FRIENDS, UNION_FROM, cheapFuel, mayBase } from "@isputnik/games-engine/aviation/airline/world";
import type { Look, Pin, Way } from "./scene/map";
import { dateFirst, dateOf, gain, sum, tone, until, dateGen, yearName } from "./airline-money";
import { FAME, GIVEN, fameOf, keepsOf, nextGoalYear, openGoal } from "@isputnik/games-engine/aviation/airline/goals";
import { KNOWN, RAISES } from "@isputnik/games-engine/aviation/airline/events";
import { amountOf, pledgeWords } from "./airline-words";
import { askWords, endOf, eventWords, newsWords, type Words } from "./news-words";
import { markWords } from "./progress-words";
import { Forecast } from "./Forecast";
import { Schedule } from "./Schedule";
import { PaintedAircraft } from "./Hangar";
import { PARTNERS, partnerTo, type Zone } from "@isputnik/games-engine/aviation/airline/brand";
import { FactoryPage } from "./FactoryPage";
import { cameFrom, leaveFrom } from "./return-to";
import { Idle } from "./Idle";
import { LookPage } from "./Paint";
import { Makers } from "./Makers";
import { Contracts } from "./Contracts";
import { Locked, PLACES_OF, Progress } from "./Progress";
import { Reputation } from "./Reputation";
import { Crews } from "./CrewPage";
import { Shares } from "./SharesPage";
import { Schools } from "./SchoolsPage";
import { Adverts } from "./AdvertsPage";
import { OtherAirlines } from "./AirlinesPage";
import { Partners } from "./PartnersPage";
import { Terminals } from "./TerminalsPage";
import { roomFor, rushAhead, rushed } from "@isputnik/games-engine/aviation/airline/rush";
import { modelCost, modelsIn, varietyCost } from "@isputnik/games-engine/aviation/airline/variety";
import { noStrikes, ownedPart, type SchoolKind } from "@isputnik/games-engine/aviation/airline/staff";
import { contractPay } from "@isputnik/games-engine/aviation/airline/contracts";
import { has, type StepId } from "@isputnik/games-engine/aviation/airline/progress";
import { FirstFlight } from "./FirstFlight";
import { sawFlight, storeFlight } from "./storage";
import { MapTools } from "./MapTools";
import { Menu, type Tab } from "./Menu";
import { Lend, MoneyPage } from "./MoneyPage";
import { Lounges } from "./LoungesPage";
import { loungesOf } from "@isputnik/games-engine/aviation/airline/lounges";
import { OnBoard } from "./OnBoard";
import { SideView } from "./SideView";
import { World } from "./World";
import { FIRST_CHOICE, SHOWN, SORTS, choicesOf, rowsOf, sorted, type Choice, type Row } from "./route-list";
import { seatWords } from "./CabinStudio";
import { Showroom, type Visit } from "./Showroom";
import { cabinIn } from "@isputnik/games-engine/aviation/airline/cabins";
import { cabinName, cabinNameOf } from "./cabin-words";
import { tens, whole, cityName, unit, fixed, countryName, cents, dollars } from "./words";
import { LeaveAsk } from "./LeaveAsk";
import { type Saved } from "./server";
import { t } from "./text";

export interface Desk { name: string; paint: Airline["paint"]; /** Shows the card of a new base, with a city chosen. */ onBase?: (city: string) => void; onBoard?: () => void; onServiceDirty?: (dirty: boolean) => void; /** Shows a step on the Progress page. */ onStep: (step: StepId) => void; founding: Founding; home: Place; state: State; designs: Saved[]; act: (decision: Decision) => boolean }

export function Headquarters({ airline, designs, notice, onAct, onLook, onAirlines, onLists, onFamily, onRestart, onClose }: {
  airline: Airline & { id: string }; designs: Saved[]; notice: string | null; onAct: (decision: Decision) => Refusal | null; /** Whether the new name and colours were kept. */ onLook: (look: Pick<Airline, "name" | "paint">) => Promise<boolean>; onAirlines: () => void; onLists: () => void; onFamily: () => void; onRestart: () => void; onClose: () => void;
}) {
  const { state } = airline;
  const founding = useMemo(() => found(airline.choice)!, [airline.choice]);
  const home = placeOf(founding.city.id)!;
  const [tab, setTab] = useState<Tab>(() => cameFrom() ?? "office");
  const [place, setPlace] = useState<Place | null>(null);
  const bases = useMemo(() => basesOf(state).map((city) => placeOf(city)!), [state]);
  const [wish, setStart] = useState<Place>(home);
  // Where a new route starts; a base that was closed is no start any more.
  const start = bases.includes(wish) ? wish : home;
  /** The city that the card of a new base opens with. */
  const [aim, setAim] = useState<string | null>(null);
  const [visiting, setVisiting] = useState<Visit>({});
  // Each visit opens the buying menu anew.
  const [visits, setVisits] = useState(0);
  // Where "On board" was opened from, to go back there.
  const [back, setBack] = useState<{ tab: Tab; place: Place | null } | null>(null);
  const [menu, setMenu] = useState(false);
  /** The step that Progress opens with. */
  const [step, setStep] = useState<StepId | null>(null);
  /** The month whose news was put away. */
  const [seen, setSeen] = useState({ month: -1, count: 0 });
  /** The month whose news is told in full on every page. */
  const [opened, setOpened] = useState(-1);
  const [chosen, setChosen] = useState<Choice>(FIRST_CHOICE);
  const [shown, setShown] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);

  // An aircraft of its own that was finished just now flies for the first time.
  const newest = state.lines.at(-1);
  const [flew, setFlew] = useState<string | null>(null);
  const maiden = newest && newest.since === state.month && newest.model !== flew && !sawFlight(airline.id, newest.model) ? newest : null;

  const page = useRef<HTMLElement>(null);
  const serviceDirty = useRef(false);
  const onServiceDirty = useCallback((dirty: boolean) => { serviceDirty.current = dirty; }, []);
  /** What was clicked while the service had changes that weren't saved. It waits for an answer. */
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const leave = (next: () => void): void => { if (serviceDirty.current) setLeaving(() => next); else next(); };
  // Another page starts at its top.
  useEffect(() => { page.current?.scrollTo(0, 0); if (window.matchMedia("(max-width: 900px)").matches) window.scrollTo(0, 0); }, [visits, tab, place, shown]);
  const act = (decision: Decision): boolean => {
    const no = onAct(decision);
    setRefused(no && t(`why.${no}`));
    return no === null;
  };
  const go = (next: Tab, then?: () => void): void => {
    if (next === "board" && tab === "board") { setMenu(false); return; }
    leave(() => {
      leaveFrom(null); setVisiting({}); setVisits(visits + 1); setTab(next); setPlace(null); setShown(null); setRefused(null); setBack(null); setMenu(false); setStep(null); setAim(null);
      then?.();
    });
  };
  const visit = (to: Place | null, from?: Place): void => leave(() => {
    if (to) setStart(from ?? startFor(state, home.id, start.id, to.id));
    // The map stays when a city was picked on it.
    if (tab !== "map") setTab("routes");
    setPlace(to); setShown(null); setRefused(null); setAim(null);
  });
  const desk: Desk = { name: airline.name, paint: airline.paint, founding, home, state, designs, act, onServiceDirty, onStep: (next) => go("progress", () => setStep(next)), onBoard: () => go("board", () => setBack({ tab, place })), onBase: (city) => go("routes", () => setAim(city)) };

  // The month a whole year was played from, until the next one is played.
  const [before, setBefore] = useState<number | null>(null);
  // A double click is meant as one.
  const passed = useRef(0);
  const twice = (event: MouseEvent): boolean => {
    const soon = event.detail > 1 && event.timeStamp - passed.current < DOUBLE;
    if (!soon) passed.current = event.timeStamp;
    return soon;
  };
  const passMonths = (months: number): void => { setBefore(null); act({ do: "pass", months }); };
  const passYear = (): void => leave(() => {
    if (act({ do: "pass", months: YEAR, through: true })) go("office", () => setBefore(state.month));
  });
  // What opens by itself is said at once, also in the month in which the airline begins.
  const latest = state.news.filter(({ month, kind }) => month === state.month && (month > 0 || kind === "opened"));
  const fresh = seen.month === state.month ? latest.slice(seen.count) : latest;

  const flown = useMemo(() => state.routes.map(({ to }) => placeOf(to)!), [state.routes]);
  const pins = useMemo<Pin[]>(() => {
    const fought = new Set(state.routes.filter(({ foe }) => foe).map(({ to }) => to));
    const ids = new Set(flown.map(({ id }) => id));
    const others = PLACES.filter((each) => each.id !== home.id && !bases.includes(each) && !ids.has(each.id) && each !== place && mayFly(home.country, each.country)).map((each) => ({ ...pinOf(each.id), tone: "faint" as const }));
    return [{ ...pinOf(home.id), chosen: true }, ...bases.map(({ id }) => ({ ...pinOf(id), chosen: true })), ...flown.filter((each, at) => !bases.includes(each) && flown.indexOf(each) === at).map((each) => ({ ...pinOf(each.id), tone: fought.has(each.id) ? "fought" as const : "flown" as const })), ...others, ...(place && !bases.includes(place) && !ids.has(place.id) ? [{ ...pinOf(place.id), tone: "flown" as const }] : [])];
  }, [flown, state.routes, place, home, bases]);
  const rows = useMemo(() => rowsOf(home, state), [home, state]);
  // A choice that has no routes any more, like "at a loss", is all of them again.
  const choice = choicesOf(rows).some(({ show }) => show === chosen.show) ? chosen : { ...chosen, show: "all" as const };
  const list = useMemo(() => sorted(rows, { sort: choice.sort, show: choice.show }), [rows, choice.sort, choice.show]);
  // While a route is open it stands out; otherwise the chosen sort of routes does.
  const lines = useMemo<Way[]>(() => {
    const own = place && rows.some(({ from, to }) => from === start && to === place);
    const bright = new Set(own ? rows.filter(({ from, to }) => from === start && to === place) : place ? [] : list);
    const all = rows.map((row): Way => [row.from, row.to, !bright.has(row)]);
    return place && !own ? [...all, [start, place]] : all;
  }, [rows, list, place, start]);
  const look = useMemo<Look>(() => {
    if (!place) return { lat: home.lat, lon: home.lon, away: Math.max(1.7, founding.country.look.away, farOf(home.id, state.routes)) };
    const turn = (((place.lon - start.lon) % 360) + 540) % 360 - 180;
    return { lat: (start.lat + place.lat) / 2, lon: start.lon + turn / 2, away: Math.min(3.6, 1.35 + distance(start, place) / 5200) };
  }, [place, home, start, founding, state.routes]);
  const model = shown ? modelOf(shown) : null;
  const left = useMemo(() => (state.closed ? null : lasts(founding, home, state)), [founding, home, state]);
  const buying = !state.closed && (tab === "buy" || visiting.refit === true);
  const mapped = !state.closed && (tab === "map" || (tab === "routes" && place !== null));
  const shop = (visit: Visit): void => go(visit.refit ? "fleet" : "buy", () => setVisiting(visit));

  // On the airline's own page news is told in full. Elsewhere it takes one line until it is asked for.
  const marks = fresh.filter(({ kind }) => kind === "mark");
  const told = marks.length > 1 ? fresh.filter(({ kind }) => kind !== "mark") : fresh;
  const wide = tab === "office" || opened === state.month;
  const words = told.map((each) => newsWords(home.country, each));
  const first = (words.find(({ mood }) => mood === "bad") ?? words[0])?.title ?? t("news.mark.many", { count: marks.length });
  const away = <button type="button" className="plain square" aria-label={t("hq.newsAway")} title={t("hq.newsAway")} onClick={() => setSeen({ month: state.month, count: latest.length })}><X aria-hidden /></button>;
  const notes = (
    <>
      {notice && <p className="check warning" role="status">{notice}</p>}
      {state.ask && <Question desk={desk} ask={state.ask} onAnswer={(yes, pick) => act({ do: "answer", yes, ...(pick === undefined ? {} : { pick }) })} />}
      {before !== null && tab === "office" && <YearGone home={home} state={state} from={before} />}
      {fresh.length > 0 && (
        <section className={wide ? "news fresh" : "news fresh is-line"} aria-label={t("hq.news")} aria-live="polite">
          {wide
            ? <header><h2>{t("hq.news")}</h2>{away}</header>
            : <header><b>{t("hq.news")}</b><span>{first}</span>{told.length > 1 && <small>{t("hq.newsMore", { count: told.length - 1 })}</small>}<button type="button" className="link" onClick={() => setOpened(state.month)}>{t("hq.newsShow")}</button>{away}</header>}
          {wide && <div className="items">{marks.length > 1 && <Item words={{ title: t("news.mark.many", { count: marks.length }), text: `${marks.map(({ mark }) => markWords(mark ?? "")).join(". ")}.`, mood: "good" }} onSee={() => go("progress")} see={t("news.mark.see")} />}
            {told.map((each, at) => <Item key={at} words={newsWords(home.country, each)} onSee={each.kind === "mark" ? () => go("progress") : each.kind === "factoryReady" || each.kind === "factoryBigger" ? () => go("factory") : each.kind === "opened" ? () => { const to = PLACES_OF[each.step!]; if (to) go(to); else desk.onStep(each.step!); } : each.kind === "tender" ? () => go("contracts") : each.place ? () => visit(placeOf(each.place!)!) : each.kind === "partnerReady" ? () => go("partners") : each.kind === "schoolReady" ? () => go("schools") : each.kind === "noStrikes" ? () => go("shares") : each.kind === "nowSold" ? () => shop({ model: each.model }) : each.kind === "aged" ? () => go("fleet") : undefined} see={each.kind === "mark" ? t("news.mark.see") : each.kind === "opened" || each.kind === "schoolReady" || each.kind === "noStrikes" || each.kind === "factoryReady" || each.kind === "factoryBigger" ? t("progress.go") : each.kind === "tender" ? t("news.tender.see") : each.kind === "partnerReady" ? t("name.see") : each.kind === "nowSold" ? t("seeAircraft") : each.kind === "aged" ? t("fleet.see") : undefined} />)}</div>}
        </section>
      )}
      {(left !== null || state.cash < 0) && <Warning desk={desk} left={left} onMakers={tab === "factory" ? undefined : () => go("factory")} />}
      {refused && !buying && <p className="check warning" role="alert">{refused}</p>}
    </>
  );
  const quiet = !notice && !state.ask && fresh.length === 0 && left === null && state.cash >= 0 && !refused;

  return (
    <div className="hq">
      {leaving && <LeaveAsk onStay={() => setLeaving(null)} onLeave={() => { serviceDirty.current = false; setLeaving(null); leaving(); }} />}
      {maiden && <FirstFlight key={maiden.model} airline={airline} state={state} line={maiden} home={home} onClose={() => { storeFlight(airline.id, state.lines.map(({ model: each }) => each)); setFlew(maiden.model); }} />}
      <Menu name={airline.name} city={cityName(home.id)} paint={airline.paint} tab={state.closed ? null : tab} factory={state.factory !== null} counts={{ contracts: state.tenders.length, fleet: state.fleet.reduce((all, { owned, rented }) => all + owned + rented, 0), routes: state.routes.length }} open={menu}
        onTab={go} onClose={() => setMenu(false)} onAirlines={() => leave(() => { setMenu(false); onAirlines(); })} onFamily={() => leave(() => { setMenu(false); onFamily(); })} onLists={() => leave(() => { setMenu(false); onLists(); })} />
      <header className="bar">
        <button type="button" className="plain square menu-open" aria-label={t("menu.open")} aria-expanded={menu} aria-controls="airline-menu" onClick={() => setMenu(true)}><MenuIcon aria-hidden /></button>
        <p><small>{t("hq.inBank")}</small>{state.closed ? <b>{sum(state.cash)}</b> : <button type="button" title={t("wealth.see")} onClick={() => go("money")}><b className={state.cash < 0 ? "down" : undefined}>{sum(state.cash)}</b></button>}</p>
        <p><small>{t("hq.date")}</small><b>{dateFirst(state.month)}</b></p>
        {!state.closed && (
          <div className="passing">
            <button type="button" className="plain bordered" disabled={state.ask !== null} title={t("hq.yearStops")} onClick={(event) => { if (!twice(event)) passYear(); }}><ChevronsRight aria-hidden />{t("hq.year")}</button>
            <button type="button" className="plain bordered" disabled={state.ask !== null} title={t("hq.stops")} onClick={(event) => { if (!twice(event)) passMonths(3); }}><FastForward aria-hidden />{t("hq.months3")}</button>
            <button type="button" className="save" disabled={state.ask !== null} onClick={(event) => { if (!twice(event)) passMonths(1); }}><CalendarDays aria-hidden />{t("hq.nextMonth")}</button>
          </div>
        )}
      </header>
      {mapped ? (
        <main className={place ? "mapped with-route" : "mapped"}>
          <div className="stage">
            <World pins={pins} lines={lines} look={look} onPick={(id) => { if (id !== home.id) visit(placeOf(id)!); }} />
            {!place && <MapTools home={home} rows={rows} choice={choice} onChoose={setChosen} onPick={visit} />}
            {!place && !quiet && <div className="notes">{notes}</div>}
            <ul className="legend" aria-label={t("map.legend")}><li><i className="flown" />{t("map.yours")}</li><li><i className="fought" />{t("map.fought")}</li><li><i className="faint" />{t("map.others")}</li></ul>
          </div>
          {place && <aside ref={page} className="page route-side">{notes}<RouteDesk key={`${start.id} ${place.id}`} desk={desk} from={start} to={place} onBack={() => visit(null)} onFleet={() => shop({ reach: place })} /></aside>}
        </main>
      ) : (
        <main ref={page} className={`page is-${state.closed ? "closed" : tab}`}>
          {state.closed ? <>{notice && <p className="check warning" role="status">{notice}</p>}<Closed state={state} onRestart={onRestart} onClose={onClose} /></> : (
            <>
              {!buying && tab !== "board" && (tab === "crew" ? <h1 className="crew-title"><Users aria-hidden />{t("crew.title")}</h1> : <h1>{t(tab === "lounges" ? "lounge.title" : tab === "terminals" ? "terminal.title" : tab === "partners" ? "partner.title" : tab === "airlines" ? "takeOver.title" : `tab.${tab}`)}</h1>)}
              {!quiet || before !== null ? <div className="page-notes">{notes}</div> : null}
              {tab === "office" && <Office desk={desk} onAirlines={onAirlines} onTab={go} onVisit={visit} />}
              {tab === "money" && <MoneyPage desk={desk} onTab={go} />}
              {buying && <Showroom key={visits} desk={desk} name={airline.name} paint={airline.paint} first={visiting} refused={refused} onDone={() => go("fleet")} onClose={() => go("fleet")} />}
              {tab === "fleet" && !buying && model && <div className="look-view"><PaintedAircraft name={airline.name} paint={airline.paint} design={model.design} /><div className="views"><button type="button" onClick={() => setShown(null)}><X aria-hidden />{t("fleet.hide", { model: model.name })}</button></div></div>}
              {tab === "fleet" && !buying && <Fleet desk={desk} paint={airline.paint} shown={shown} onShow={setShown} onShop={shop} onVisit={visit} />}
              {tab === "board" && <OnBoard desk={desk} onClose={back && (() => go(back.tab, () => setPlace(back.place)))} />}
              {tab === "progress" && <Progress key={visits} desk={desk} first={step} onTab={go} />}
              {tab === "contracts" && <Contracts desk={desk} onVisit={visit} />}
              {tab === "look" && <LookPage name={airline.name} paint={airline.paint} onSave={onLook} onDirty={onServiceDirty} />}
              {tab === "name" && <Reputation desk={desk} onTab={go} />}
              {tab === "crew" && <Crews desk={desk} />}
              {tab === "schools" && <Schools desk={desk} />}
              {tab === "shares" && <Shares desk={desk} />}
              {tab === "adverts" && <Adverts desk={desk} />}
              {tab === "lounges" && <Lounges desk={desk} />}
              {tab === "terminals" && <Terminals desk={desk} />}
              {tab === "partners" && <Partners desk={desk} />}
              {tab === "airlines" && <OtherAirlines desk={desk} />}
              {tab === "makers" && <Makers desk={desk} name={airline.name} paint={airline.paint} onFactory={() => go("factory")} />}
              {tab === "factory" && state.factory && <FactoryPage desk={desk} factory={state.factory} name={airline.name} paint={airline.paint} onFleet={() => shop({ kind: "own" })} />}
              {tab === "routes" && <Idle desk={desk} />}
              {tab === "routes" && <Routes desk={desk} rows={rows} list={list} choice={choice} onChoose={setChosen} start={start} onStart={setStart} onPick={visit} onFleet={() => shop({})} aim={aim} />}
            </>
          )}
        </main>
      )}
    </div>
  );
}

/** An event names only the city: show the route that is flown there. */
function startFor(state: State, homeId: string, startId: string, toId: string): Place {
  const [home, start, to] = [placeOf(homeId)!, placeOf(startId)!, placeOf(toId)!];
  const able = [start, home, ...basesOf(state).map((city) => placeOf(city)!)].filter((from) => !isBack(home, state, from.id, to.id) || (from === home && to !== home));
  return able.find((from) => routeTo(home, state, to, from)) ?? able[0] ?? home;
}
/** From how far all the routes are seen. */
const farOf = (id: string, routes: State["routes"]): number => Math.min(3, 1.35 + Math.max(0, ...routes.map(({ to }) => distance(placeOf(id)!, placeOf(to)!))) / 5200);
const pinOf = (id: string): Pin => { const { lat, lon, airport, travellers } = placeOf(id)!; return { id, name: cityName(id), lat, lon, code: airport, size: travellers }; };

/** The money is gone or will be soon: how the bank sees it, and what helps. */
const rounded = (percent: number): number => Math.round(percent * 10) / 10;

function Warning({ desk, left, onMakers }: { desk: Desk; left: number | null; onMakers?: () => void }) {
  const { founding, home, state } = desk;
  const next = forecast(founding, home, state);
  const building = next.develop > 0 && next.profit > 0;
  const waits = state.cash < 0 && recovers({ profit: next.profit, cash: state.cash });
  const says = state.cash >= 0 ? t("warn.lasts", { count: left ?? 1 }) : waits ? t("warn.waits") : state.red > 0 ? t("warn.debt", { count: PATIENCE, month: state.red }) : t("warn.debtNew", { count: PATIENCE });
  return (
    <div className={state.cash < 0 && !waits ? "check error" : "check warning"} role="status">
      <p>{says} {building ? t("warn.building") : !waits && t("warn.help")}</p>
      {building && onMakers && <button type="button" className="link" onClick={onMakers}>{t("warn.rest")}</button>}
      {!waits && <Lend desk={desk} />}
    </div>
  );
}

function Item({ words: { title, text, mood }, note, onSee, see }: { words: Words; note?: string; onSee?: () => void; see?: string }) {
  return <div className={`item is-${mood}`}><b>{title}</b>{text && <p>{text}</p>}{note && <small>{note}</small>}{onSee && <button type="button" className="link" onClick={onSee}>{see ?? t("hq.seeRoute")}</button>}</div>;
}

/** Clicks closer together than this, in milliseconds, are one double click. */
const DOUBLE = 400;
/** What a whole year brought, or the part of it that was played before something needed the player. */
function YearGone({ home, state, from }: { home: Place; state: State; from: number }) {
  const months = state.history.filter(({ month }) => month > from);
  const profit = months.reduce((all, each) => all + each.profit, 0);
  const news = state.news.filter(({ month }) => month > from && month < state.month);
  const early = months.length < YEAR;
  return (
    <section className="check year" aria-label={t("yearGone.title")} aria-live="polite">
      <p><b>{t("yearGone.dates", { from: dateFirst(from), to: dateOf(state.month) })}</b></p>
      {early && <p className="hint">{t("yearGone.early", { count: months.length })} {t(state.ask ? "yearGone.ask" : "yearGone.look")}</p>}
      <dl className="figures">
        <div className="sum"><dt>{t(profit < 0 ? "office.loss" : "office.profit")}</dt><dd className={tone(profit)}>{gain(profit)}</dd></div>
        <div><dt>{t("yearGone.people")}</dt><dd>{whole(months.reduce((all, { passengers }) => all + passengers, 0))}</dd></div>
      </dl>
      {news.length > 0 && <details className="past" open={news.length <= 8}><summary>{t("yearGone.news", { count: news.length })}</summary>
        <ul>{news.map((each, at) => <li key={at}><small>{dateFirst(each.month)}</small>{newsWords(home.country, each).title}</li>)}</ul>
      </details>}
    </section>
  );
}

function Question({ desk: { founding, home, state }, ask, onAnswer }: { desk: Desk; ask: NonNullable<State["ask"]>; onAnswer: (yes: boolean, pick?: number) => void }) {
  const { title, text, yes, no } = askWords(ask);
  if (ask.kind === "goal") return (
    <section className="check" aria-label={t("hq.question")}>
      <p><b>{title}</b></p>
      <p className="hint">{text} {t(keepsOf(founding, state) < 100 ? "ask.goal.given" : "ask.goal.reward", { percent: FAME * 100, part: GIVEN })}</p>
      <div className="goals">
        {ask.goals!.map((goal, at) => (
          <button key={goal.kind} type="button" className="plain bordered" onClick={() => onAnswer(true, at)}>
            <b>{pledgeWords(goal)}</b><small>{t("ask.goal.now", { value: amountOf(goal.kind, progress(home, state, goal, true).now) })}</small>
          </button>
        ))}
      </div>
      <div className="go"><button type="button" className="plain" onClick={() => onAnswer(false)}>{no}</button></div>
    </section>
  );
  const ways = ask.kind === "pay" ? payWays(home, state) : null;
  // A rival's offer: both ways side by side.
  const route = ask.kind === "share" ? state.routes.find((each) => each.to === ask.place && each.from === ask.from) : undefined;
  const fight = route && fightOf(home, state, route);
  const fighting = (route?.foe?.weary ?? 0) > 0;
  return (
    <section className="check warning" aria-label={t("hq.question")}>
      <p><b>{title}</b></p>
      <p className="hint">{ask.kind === "pay" && noStrikes(state) ? t("ask.pay.textOwners", { percent: Math.round((ask.raise ?? RAISES[1]) * 100) }) : text}</p>
      {route && fight && <ul className="hint ways-out">
        <li>{t("ask.share.sharing", { sum: sum(sharingOf(home, state, route)) })}</li>
        <li>{t(fighting ? "ask.share.fightOn" : "ask.share.driveOut", { count: fight.months, cost: sum(fight.cost), gain: sum(fight.gain) })}</li>
      </ul>}
      {ways && <ul className="hint ways-out">
        <li>{t("ask.pay.paying", { sum: sum(ways.pay) })}</li>
        <li>{t(noStrikes(state) ? "ask.pay.refusingOwners" : "ask.pay.refusing", { strike: sum(ways.strike), sour: sum(ways.sour), count: sourMonths(state) })}</li>
      </ul>}
      <div className="go"><button type="button" className="plain bordered" onClick={() => onAnswer(false)}>{fighting ? t("ask.share.keepFighting") : no}</button><button type="button" className="save" disabled={!["pay", "fuel", "charter", "share"].includes(ask.kind) && state.cash < ask.sum} onClick={() => onAnswer(true)}>{yes}</button></div>
    </section>
  );
}

function Closed({ state, onRestart, onClose }: { state: State; onRestart: () => void; onClose: () => void }) {
  const best = Math.max(0, ...state.history.map(({ cash }) => cash));
  return (
    <>
      <div className="check error"><p><AlertTriangle aria-hidden />{t("hq.bankClosed")}</p><ul><li>{t("hq.inDebt", { count: PATIENCE })}</li><li>{t("hq.lasted", { count: state.month, sum: sum(best) })}</li></ul></div>
      <p className="hint">{t("hq.advice")}</p>
      <div className="go"><button type="button" className="plain bordered" onClick={onRestart}><RotateCcw aria-hidden />{t("mine.restart")}</button><button type="button" className="save" onClick={onClose}>{t("hq.another")}</button></div>
    </>
  );
}

const nameOf = ({ kind, what, part }: Use): string => (kind === "terminal" || kind === "shops" || kind === "lounge" || kind === "base" ? cityName(what) : kind === "partner" || kind === "closer" ? PARTNERS[what as Zone] : kind === "buyOut" ? modelOf(what).name : kind === "school" ? (part === "better" ? t(`school.${what as SchoolKind}.better`) : t(part ? `school.${what as SchoolKind}.guests` : `school.${what as SchoolKind}.title`)) : what);
/** Where the money can be spent on it. */
const USE_TABS = { base: "routes", terminal: "terminals", shops: "terminals", lounge: "lounges", takeOver: "airlines", partner: "partners", closer: "partners", school: "schools", buyOut: "fleet" } as const satisfies Record<Use["kind"], Tab>;
/** What must be opened before the money can be spent on it. */
function stepFor(state: State, kind: Use["kind"]): StepId | null {
  const step: StepId | null = kind === "base" && state.base ? "third" : kind === "buyOut" || kind === "shops" || kind === "closer" ? null : kind === "school" ? "schools" : kind === "partner" && has(state, "partner") && state.partners.length ? "alliance" : kind;
  return step && !has(state, step) ? step : null;
}
/** What spare money could do, the quickest to pay back first. */
function Uses({ desk: { state, act, onStep, onBase }, uses, onTab }: { desk: Desk; uses: Use[]; onTab: (tab: Tab) => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <section className="check uses" aria-labelledby="uses">
      <h3 id="uses">{t("office.uses.title")}</h3>
      <p className="hint">{t("office.uses.text")}</p>
      <ol>
        {uses.map((use) => {
          const { kind, what, count = 1, cost, start = 0, brings, years, short } = use;
          const own = kind === "buyOut";
          return (
            <li key={`${kind}${what}`}>
              <b>{own ? t("office.uses.buyOut", { count, what: nameOf(use) }) : t(kind === "base" && state.base ? "office.uses.third" : use.small ? "office.uses.terminalSmall" : `office.uses.${kind}`, { what: nameOf(use) })}</b>
              <small>{t(own ? "office.uses.saves" : kind === "base" ? "office.uses.baseBrings" : "office.uses.brings", { cost: sum(cost), sum: sum(brings), start: sum(start) })}. {years < 0.95 ? t("office.uses.soon") : t("office.uses.years", { count: Math.round(years) })}</small>
              {short > 0 ? <small className="down">{t("office.uses.short", { sum: sum(short) })}</small>
                : own && asking ? <div className="go"><span>{t("office.uses.left", { sum: sum(state.cash - cost) })}</span><button type="button" className="plain" onClick={() => setAsking(false)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "buyOut", model: what, count }); setAsking(false); }}>{t("office.uses.yes")}</button></div>
                : <button type="button" className="link" onClick={() => (own ? setAsking(true) : stepFor(state, kind) ? onStep(stepFor(state, kind)!) : kind === "base" && onBase ? onBase(what) : onTab(USE_TABS[kind]))}>{t("office.uses.see")}</button>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** An airline with fewer routes does better to open more. */
const PLENTY = 12;
/** Millions: a single small aircraft is no news for an airline with money to spare. */
const IDLE_COST = 60;
const MOST_USES = 4;

function Office({ desk, onAirlines, onTab, onVisit }: { desk: Desk; onAirlines: () => void; onVisit: (to: Place) => void; onTab: (tab: Tab) => void }) {
  const { founding, home, state } = desk;
  const next = forecast(founding, home, state);
  const goalHint = [fameOf(state) > 0 && t("office.famous", { percent: Math.round(fameOf(state) * 100) }), !openGoal(state) && state.ask?.kind !== "goal" && t("office.nextGoal", { year: yearName(nextGoalYear(state)) })].filter(Boolean).join(" ");
  const paid = contractPay(state);
  const last = state.history.slice(-24);
  const high = Math.max(0.1, ...last.map(({ profit }) => Math.abs(profit)));
  const year = state.history.slice(-12).reduce((all, { profit }) => all + profit, 0);
  const value = worth(state, home.country);
  // What the crews own is no longer the backers' or yours.
  const yours = keepsOf(founding, state) * (1 - ownedPart(state));
  const large = state.routes.length >= PLENTY;
  // When the money runs out anyway, another warning says so.
  const warned = state.cash < 0 || lasts(founding, home, state) !== null;
  const thin = large && !warned ? thinOf(founding, home, state) : null;
  const uses = useMemo(() => (large && state.cash > 0 ? usesOf(founding, home, state).filter(({ kind, cost, short }) => short < cost && (kind !== "buyOut" || cost >= IDLE_COST)).slice(0, MOST_USES) : []), [founding, home, state, large]);
  return (
    <>
      {state.fleet.length === 0 && <div className="check"><p>{t("office.first")}</p><p className="hint">{t("office.firstHint")}</p><button type="button" className="save" onClick={() => onTab("buy")}><Plane aria-hidden />{t("seeAircraft")}</button></div>}
      {state.fleet.length > 0 && state.routes.length === 0 && <div className="check"><p>{t("office.nowhere")}</p><p className="hint">{t("office.openFrom", { city: cityName(home.id) })}</p><button type="button" className="save" onClick={() => onTab("routes")}><RouteIcon aria-hidden />{t("routes.open")}</button></div>}
      {thin && <div className="check warning"><p>{t("warn.thin", { loss: sum(thin.loss) })}</p><p className="hint">{t("warn.thinKeep", { count: thin.months, keep: sum(thin.keep) })}</p></div>}
      <div className="columns">
      {!warned && !thin && uses.some(({ short }) => short === 0) && <Uses desk={desk} uses={uses} onTab={onTab} />}
      <section className="block">
      <h2>{t("office.coming")}</h2>
      <dl className="figures">
        <div><dt>{t("tickets")}</dt><dd>{sum(next.income - next.sales)}</dd></div>
        {next.sales > 0.0005 && <div><dt>{t("board.sales")}</dt><dd>{sum(next.sales)}</dd></div>}
        {next.shops > 0.0005 && <div><dt>{t("terminal.shops.title")}</dt><dd>{sum(next.shops)}</dd></div>}
        {next.airlines > 0.0005 && <div><dt>{t("takeOver.income")}</dt><dd>{sum(next.airlines)}</dd></div>}
        <div><dt>{t("office.flying")}</dt><dd>{sum(-next.flying)}</dd></div>
        <div><dt>{t("office.rent")}</dt><dd>{sum(-next.rent)}</dd></div>
        <div><dt>{t("office.desk")}</dt><dd>{sum(-next.office)}</dd></div>
        {next.brand > 0 && <div><dt>{t("office.brand")}</dt><dd>{sum(-next.brand)}</dd></div>}
        {next.models > 0.0005 && <div><dt>{t("office.models")}</dt><dd>{sum(-next.models)}</dd></div>}
        {next.rush > 0.0005 && <div><dt>{t("office.rush")}</dt><dd>{sum(-next.rush)}</dd></div>}
        {Math.abs(next.staff) > 0.0005 && <div><dt>{t("office.staff")}</dt><dd>{sum(-next.staff)}</dd></div>}
        {paid > 0 && <div><dt>{t("office.contracts")}</dt><dd>{sum(paid)}</dd></div>}
        {next.aid - paid > 0.0005 && <div><dt>{t("office.aid")}</dt><dd>{sum(next.aid - paid)}</dd></div>}
        {next.makers > 0 && <div><dt>{t("office.makers")}</dt><dd>{sum(next.makers)}</dd></div>}
        {next.back > 0 && <div><dt>{t("office.back")}</dt><dd>{sum(-next.back)}</dd></div>}
        {next.tax > 0 && <div><dt>{t("office.tax", { percent: Math.round(TAX * 100), sum: sum(taxFree(state)) })}</dt><dd>{sum(-next.tax)}</dd></div>}
        {next.interest > 0 && <div><dt>{t("office.interest")}</dt><dd>{sum(-next.interest)}</dd></div>}
        <div className="sum"><dt>{next.profit < 0 ? t("office.loss") : t("office.profit")}</dt><dd className={tone(next.profit)}>{gain(next.profit)}</dd></div>
        {next.develop > 0 && <div><dt>{t("office.building")}</dt><dd>{sum(-next.develop)}</dd></div>}
      </dl>
      </section>
      {(state.events.length > 0 || state.contract > state.month || state.sponsor > state.month || state.strike > state.month || state.sour > state.month) && (
        <section className="block">
          <h2>{t("office.now")}</h2>
          <div className="news">
            {state.strike > state.month && <Item words={{ title: t("office.strike"), text: t("office.strikeHint"), mood: "bad" }} />}
            {state.sour > state.month && <Item words={{ title: t("office.sour"), text: t("office.sourHint"), mood: "bad" }} note={until(state.sour)} />}
            {state.events.map((event) => <Item key={`${event.kind}${event.place ?? ""}`} words={eventWords(home.country, event)} note={endOf(event)} onSee={event.place ? () => onVisit(placeOf(event.place!)!) : undefined} />)}
            {state.contract > state.month && <Item words={{ title: t("office.fuelFixed"), text: "", mood: "plain" }} note={until(state.contract)} />}
            {state.sponsor > state.month && <Item words={{ title: t("office.shirts"), text: "", mood: "good" }} note={until(state.sponsor)} />}
          </div>
        </section>
      )}
      {last.length > 0 && (
        <section className="block">
          <h2>{t("office.months")}</h2>
          <div className="bars" role="img" aria-label={t("office.chart", { count: last.length, sum: gain(last.reduce((all, { profit }) => all + profit, 0)) })}>
            {last.map(({ month, profit }) => <i key={month} title={`${dateOf(month - 1)}: ${gain(profit)}`} className={tone(profit)} style={{ height: `${Math.max(2, (Math.abs(profit) / high) * 46)}%`, [profit < 0 ? "top" : "bottom"]: "50%" }} />)}
          </div>
          <p className="hint">{t("office.last12")} <b className={tone(year)}>{gain(year)}</b></p>
        </section>
      )}
      <section className="block">
      <h2>{t("office.money")}</h2>
      <dl className="figures">
        <div><dt>{t("office.worth")}</dt><dd>{sum(value)}</dd></div>
        <div><dt>{t("office.yourPart", { percent: rounded(yours) })}</dt><dd>{sum((value * yours) / 100)}</dd></div>
        {ownedPart(state) > 0 && <div><dt>{t("office.crewsPart", { percent: rounded(ownedPart(state) * 100) })}</dt><dd>{sum(Math.max(0, value) * ownedPart(state))}</dd></div>}
        {yearNow(state) < TODAY && <div><dt>{t("office.litre")}</dt><dd>{cents(FUEL * conditionsOf(state).fuel)}</dd></div>}
        {state.loan > 0 && <div><dt>{t("office.loan", { percent: rounded(rateOf(founding, state)) })}</dt><dd>{sum(state.loan)}</dd></div>}
      </dl>
      <button type="button" className="plain bordered" onClick={() => onTab("money")}><Wallet aria-hidden />{t("wealth.see")}</button>
      </section>
      {founding.pledges.length > 0 && (
        <section className="block">
          <h2>{t("office.promises")}</h2>
          <ul className="promises">
            {founding.pledges.map((pledge) => {
              const { now, of } = progress(home, state, pledge);
              const judged = state.judged[keyOf(pledge)];
              if (judged !== undefined) return <li key={keyOf(pledge)}><b>{t("office.year", { year: yearName(pledge.year) })}</b><span>{pledgeWords(pledge)}</span><em className={judged ? "up" : "down"}>{judged ? t("office.kept") : t("office.broken")}</em></li>;
              const reward = rewardOf(founding, state);
              const penalty = penaltyOf(founding, pledge);
              return <li key={`${pledge.kind}${pledge.count}`}><b>{t("office.year", { year: yearName(pledge.year) })}</b><span>{pledgeWords(pledge)}<small>{[reward > 0 && t("office.ifKept", { sum: sum(reward) }), penalty > 0 ? t("office.ifBroken", { sum: sum(penalty) }) : !brokenOf(state) && t("office.ifBrokenNone")].filter(Boolean).join(" ")}</small></span><em className={now >= of ? "up" : undefined}>{pledge.kind === "profit" ? (now ? t("office.done") : t("office.notYet")) : t("office.of", { now: Math.min(now, of), of })}</em></li>;
            })}
          </ul>
          <p className="hint">{t(`backer.${founding.backer.kind}.name`)}. {t("office.theyLook")}</p>
        </section>
      )}
      {(state.goals.length > 0 || goalHint) && <section className="block">
      {(state.goals.length > 0 || goalHint) && <h2>{t("office.goals")}</h2>}
      {state.goals.length > 0 && (
        <ul className="promises">
          {state.goals.map((goal, at) => (
            <li key={at}><b>{t("office.year", { year: yearName(goal.year) })}</b><span>{pledgeWords(goal)}{goal.kept === undefined && (goal.kind === "abroad" || goal.kind === "homeCities") && <small>{t("office.settled", { count: KNOWN })}</small>}</span>
              {goal.kept === undefined ? <em>{t("office.of", { now: amountOf(goal.kind, Math.max(0, progress(home, state, goal, true).now)), of: amountOf(goal.kind, goal.count) })}</em>
                : <em className={goal.kept ? "up" : undefined}>{t(goal.kept ? "office.reached" : "office.missed")}</em>}</li>
          ))}
        </ul>
      )}
      {goalHint && <p className="hint">{goalHint}</p>}
      </section>}
      {state.news.length > 0 && (
        <details className="past block"><summary>{t("office.past")}</summary>
          <ul>{state.news.slice().reverse().map((each, at) => <li key={at}><small>{dateOf(each.month)}</small>{newsWords(home.country, each).title}</li>)}</ul>
        </details>
      )}
      </div>
      <button type="button" className="plain bordered alone" onClick={onAirlines}><PlaneTakeoff aria-hidden />{t("mine.button")}</button>
    </>
  );
}

/** The aircraft the airline has: what they do, and selling or giving them back. */
function Fleet({ desk, paint, shown, onShow, onShop, onVisit }: { onVisit: (to: Place, from?: Place) => void; desk: Desk; paint: Airline["paint"]; shown: string | null; onShow: (id: string) => void; onShop: (visit: Visit) => void }) {
  const { home, state, act } = desk;
  /** The model whose flights are being planned. */
  const [planned, setPlanned] = useState<string | null>(null);
  if (planned && state.fleet.some(({ model }) => model === planned)) return <Schedule desk={desk} model={planned} onBack={() => setPlanned(null)} onVisit={onVisit} />;
  return (
    <>
      <Idle desk={desk} />
      {state.fleet.length === 0 && <><p className="hint">{t("shop.empty")}</p><button type="button" className="save wide" onClick={() => onShop({})}><ShoppingCart aria-hidden />{t("shop.open")}</button></>}
      {state.fleet.length > 0 && (
        <dl className="tally">
          <div><Plane aria-hidden /><dd>{whole(state.fleet.reduce((all, { owned, rented }) => all + owned + rented, 0))}</dd><dt>{t("fleet.all")}</dt></div>
          <div><Banknote aria-hidden /><dd>{whole(state.fleet.reduce((all, { owned }) => all + owned, 0))}</dd><dt>{t("fleet.own")}</dt></div>
          <div><KeyRound aria-hidden /><dd>{whole(state.fleet.reduce((all, { rented }) => all + rented, 0))}</dd><dt>{t("fleet.hired")}</dt></div>
          <div><CalendarDays aria-hidden /><dd>{sum(state.fleet.reduce((all, { model, rented }) => all + rented * leaseOf(state, model), 0))}</dd><dt>{t("fleet.rentMonth")}</dt></div>
        </dl>
      )}
      {state.fleet.length > 0 && <Variety state={state} />}
      <div className="planes">
      {state.fleet.map(({ model: id, owned, rented }) => {
        const count = owned + rented;
        const used = busy(home, state, id) / (HOURS * count);
        const model = modelOf(id);
        const [own, hired] = [Math.floor(ageOf(state, id)), rented ? Math.floor(rentedAge(state, id)) : 0];
        const dearer = Math.max(own, hired) >= YOUNG ? agedCost(home, state, id) : 0;
        const ages = [owned && own > 0 && t("fleet.ownAge", { count: own }), hired > 0 && t("fleet.hiredAge", { count: hired }), dearer > 0.0005 && t("fleet.dearer", { sum: sum(dearer) })].filter(Boolean).join(" ");
        return (
          <section key={id} className={shown === id ? "card chosen" : "card"}>
            <button type="button" className="title" onClick={() => onShow(id)} title={t("fleet.seeColours")}><b>{count} × {model.name}</b><small>{t("fleet.seeIt")}</small><SideView model={model} paint={paint} /></button>
            <p className="cabin-line"><b>{cabinNameOf(state.cabins, id)}</b> {seatWords(model)}</p>
            <p className="hint">{[rented && t("fleet.rented", { count: rented, sum: sum(rented * leaseOf(state, id)) }), owned && t("fleet.owned", { count: owned })].filter(Boolean).join("; ")}</p>
            <div className="use"><i style={{ width: `${Math.min(100, used * 100)}%` }} /></div>
            <p className="hint">{t("fleet.busy", { percent: Math.round(used * 100) })}</p>
            <button type="button" className="plain bordered wide" onClick={() => setPlanned(id)}><CalendarClock aria-hidden />{t("schedule.open")}</button>
            {ages && <p className="hint">{ages}</p>}
            {!onSale(state, id) && <p className="hint">{t("fleet.notSold")}</p>}
            <div className="deeds">
              {onSale(state, id) && <button type="button" onClick={() => onShop({ model: id })}><Plus aria-hidden />{t("shop.same")}</button>}
              <button type="button" onClick={() => onShop({ model: id, refit: true })}><Armchair aria-hidden />{t("refit.open")}</button>
              {rented > 0 && <button type="button" onClick={() => act({ do: "part", model: id, how: "return" })}><Undo2 aria-hidden />{t("fleet.giveBack")}</button>}
              {owned > 0 && <button type="button" onClick={() => act({ do: "part", model: id, how: "sell" })}><Banknote aria-hidden />{t("fleet.sellOne", { sum: sum(resale(state, id)) })}</button>}
            </div>
          </section>
        );
      })}
      </div>
      {state.orders.length > 0 && <><h2>{t("fleet.onTheWay")}</h2><ul className="promises">{state.orders.map((each, at) => <li key={at}><b>{each.count} ×</b><span>{modelOf(each.model).name}<small>{cabinNameOf(state.cabins, each.model)}. {t(each.late ? "fleet.due" : "fleet.dueAbout", { date: dateOf(each.due) })} {t("fleet.thenPay", { sum: sum(each.price * each.count - each.paid) })}</small></span></li>)}</ul></>}
    </>
  );
}

/** Whether the crews can take more aircraft, or still learn to fly those there are. */
function Learning({ state }: { state: State }) {
  if (rushed(state) < 1e-9) return <p className="hint">{t("rush.ready", { count: roomFor(state) })}</p>;
  const { cost, months } = rushAhead(state, 0);
  return <p className="hint down">{t("rush.now", { count: months, sum: sum(cost) })}</p>;
}

/** What it costs to fly several models, and which one is hardly worth it. */
function Variety({ state }: { state: State }) {
  const models = modelsIn(state);
  const [rare] = models;
  const few = rare && models.length > 1 && rare.count <= Math.max(1, sizeOf(state) * 0.15) ? rare : null;
  return (
    <section className="card variety">
      <p><b>{t("fleet.models", { count: models.length })}</b> {models.length > 1 && t("fleet.modelsCost", { sum: sum(varietyCost(state)) })}</p>
      <p className="hint">{t("fleet.modelsAbout", { sum: sum(modelCost(state)) })} {few && t("fleet.modelsFew", { count: few.count, model: modelOf(few.id).name })}</p>
      <Learning state={state} />
    </section>
  );
}

/** With so many routes a list wants sorting, and a manager is worth the money. */
const MANY = 8;

/** A base the airline has. */
function OwnBase({ desk: { state, act }, city }: { desk: Desk; city: string }) {
  const [closing, setClosing] = useState(false);
  return (
    <section className="card">
      <h3>{t(city === state.base ? "base.yours" : "base.yoursThird", { city: cityName(city) })}</h3>
      <p className="hint">{t("base.costs", { sum: sum(baseMonthly(state, city)) })}</p>
      {closing
        ? <div className="go"><span>{t("base.closeAsk")}</span><button type="button" className="plain" onClick={() => setClosing(false)}>{t("keepIt")}</button><button type="button" className="danger" onClick={() => { act({ do: "leaveBase", city }); setClosing(false); }}>{t("base.close")}</button></div>
        : <div className="go"><button type="button" className="plain bordered" onClick={() => setClosing(true)}>{t("base.close")}</button></div>}
    </section>
  );
}

/** One more city to fly from; `aim` is the one somebody came for. */
function Base({ desk, aim }: { desk: Desk; aim: string | null }) {
  const { home, state, act } = desk;
  const [id, setId] = useState(aim ?? "");
  const card = useRef<HTMLElement>(null);
  // After the page went to its top.
  useEffect(() => {
    if (!aim) return;
    const wait = setTimeout(() => card.current?.scrollIntoView({ block: "center" }));
    return () => clearTimeout(wait);
  }, [aim]);
  const step = state.base ? "third" : "base";
  const year = yearNow(state);
  const cost = baseCost(state);
  const chosen = placeOf(id);
  const hope = useMemo(() => (chosen ? outlook(chosen, yearNow(state)) : null), [chosen, state]);
  const countries = useMemo(() => {
    const all = PLACES.filter((each) => each.id !== home.id && each.id !== state.base && mayBase(home.country, each.country, year)).sort((one, two) => cityName(one.id).localeCompare(cityName(two.id)));
    return [...new Set(all.map(({ country }) => country))].sort((one, two) => countryName(one).localeCompare(countryName(two))).map((country) => ({ country, cities: all.filter((each) => each.country === country) }));
  }, [home, year, state.base]);
  const missing = BASE_ROUTES - state.routes.length;
  return (
    <section ref={card} className="card">
      <h3>{t(state.base ? "base.third" : "base.title")}</h3>
      <p className="hint">{state.base ? t("base.aboutThird", { sum: sum(BASE_MONTHLY) }) : FRIENDS[home.country] ? t("base.aboutNear", { sum: sum(BASE_MONTHLY), countries: FRIENDS[home.country]!.map(countryName).join(", ") }) : t(mayBase(home.country, "Italy", year) ? "base.aboutUnion" : "base.aboutHome", { sum: sum(BASE_MONTHLY) })}{!mayBase(home.country, "Italy", year) && mayBase(home.country, "Italy") && ` ${t("base.later", { year: UNION_FROM })}`} {t("base.large")}</p>
      {!has(state, step) ? <Locked desk={desk} step={step} /> : missing > 0 ? <p className="hint">{t("base.first", { count: missing })}</p> : (
        <>
          <label className="field"><span>{t("base.where")}</span>
            <select value={id} onChange={(event) => setId(event.target.value)}>
              <option value="">{t("base.choose")}</option>
              {countries.map(({ country, cities }) => <optgroup key={country} label={countryName(country)}>{cities.map((each) => <option key={each.id} value={each.id}>{cityName(each.id)}</option>)}</optgroup>)}
            </select>
          </label>
          {hope && <p className={hope === "good" ? "hint up" : "hint down"}>{t(`base.hope.${hope}`)}</p>}
          <div className="go"><button type="button" className="save" disabled={!chosen || state.cash < cost} onClick={() => act({ do: "base", city: id })}>{t("base.open", { sum: sum(cost) })}</button></div>
        </>
      )}
    </section>
  );
}

const SHARES = ["ask", "yes", "no"] as const;
/** Somebody who looks after flights, tickets and rented aircraft. */
function Manager({ desk }: { desk: Desk }) {
  const { state, act } = desk;
  const work = state.manager;
  const did = work ? (["changed", "rented", "returned", "sold", "answered"] as const).filter((kind) => (work[kind] ?? 0) > 0) : [];
  return (
    <section className="card name" aria-labelledby="manager">
      <h3 id="manager">{t("manager.title")}</h3>
      <p className="hint">{t(work ? "manager.works" : "manager.about", { sum: sum(managerCost(state)) })}</p>
      {work && <p className="hint">{t("manager.leaves")}</p>}
      {work && <p className="hint">{did.length ? `${t("manager.year")} ${did.map((kind) => t(`manager.${kind}`, { number: whole(work[kind] ?? 0) })).join(", ")}.` : t("manager.idle")}</p>}
      {work && (
        <label className="field across">{t("manager.shares.title")}
          <select value={work.shares ?? "ask"} onChange={({ target }) => act({ do: "shares", rule: SHARES.find((each) => each === target.value)! })}>
            {SHARES.map((each) => <option key={each} value={each}>{t(`manager.shares.${each}`)}</option>)}
          </select>
        </label>
      )}
      {!work && !has(state, "manager") ? <Locked desk={desk} step="manager" /> : <div className="go"><button type="button" className={work ? "plain bordered" : "save"} onClick={() => act({ do: "manager", on: !work })}><UserCog aria-hidden />{t(work ? "manager.stop" : "manager.hire")}</button></div>}
    </section>
  );
}

function Routes({ desk, rows, list, choice, onChoose, start, onStart, onPick, onFleet, aim }: { desk: Desk; aim: string | null; rows: Row[]; list: Row[]; choice: Choice; onChoose: (choice: Choice) => void; start: Place; onStart: (start: Place) => void; onPick: (to: Place, from?: Place) => void; onFleet: () => void }) {
  const { home, state } = desk;
  const [text, setText] = useState("");
  const bases = basesOf(state).map((city) => placeOf(city)!);
  const choices = choicesOf(rows);
  const shown = choice.whole ? list : list.slice(0, SHOWN);
  const idle = idleRent(home, state);
  const wanted = text.trim().toLowerCase();
  const own = state.fleet.map(({ model }) => model);
  // What the player's own aircraft can reach, the busiest first.
  const found = PLACES.filter((to) => !isBack(home, state, start.id, to.id) && !routeTo(home, state, to, start) && mayFly(home.country, to.country)
    && (wanted ? `${to.name} ${to.countryName} ${to.airport} ${cityName(to.id)} ${countryName(to.country)}`.toLowerCase().includes(wanted) : own.some((id) => !barred(home, to, id, start))))
    .map((to) => ({ to, market: worldNow(home, state, to, start) })).sort((one, two) => two.market.people - one.market.people).slice(0, 12);
  return (
    <div className="split">
      {rows.length > 0 && (
        <div>
          <h2>{t("routes.yours")}</h2>
          {rows.length >= MANY && (
            <>
              {choices.length > 1 && (
                <div className="kinds chips" role="group" aria-label={t("routes.show")}>
                  {choices.map(({ show, count }) => <button key={show} type="button" aria-pressed={show === choice.show} onClick={() => onChoose({ ...choice, show })}>{show === "home" || show.startsWith("from:") ? t("base.fromCity", { city: cityName(show === "home" ? home.id : show.slice(5)) }) : t(`routes.shows.${show as "all" | "losing" | "rival" | "mine"}`)} <small>{count}</small></button>)}
                </div>
              )}
              <label className="field across">{t("routes.sort")}
                <select value={choice.sort} onChange={({ target }) => onChoose({ ...choice, sort: SORTS.find((each) => each === target.value)! })}>
                  {SORTS.map((each) => <option key={each} value={each}>{t(`routes.sorts.${each}`)}</option>)}
                </select>
              </label>
            </>
          )}
          <div className="rows">
            {shown.map(({ route, to, load, left }) => (
              <button key={`${route.from ?? ""} ${to.id}`} type="button" onClick={() => onPick(to, startOf(home, route))}>
                <b>{route.from ? `${cityName(route.from)} – ${cityName(to.id)}` : cityName(to.id)}</b><em className={tone(left)}>{gain(left)}</em>
                <small>{t("routes.weekly", { flights: route.flights, percent: Math.round(load * 100) })}{groupOf(home, state, route) && <span className="group-of"><Utensils aria-hidden />{groupOf(home, state, route)}</span>}{state.manager && route.mine && <span className="own">{t("routes.byYou")}</span>}{route.foe && <span className="foe"><Swords aria-hidden />{route.foe.rival}</span>}</small><small>{t("routes.aMonth")}</small>
              </button>
            ))}
          </div>
          {list.length > SHOWN && <button type="button" className="plain bordered" onClick={() => onChoose({ ...choice, whole: !choice.whole })}>{choice.whole ? t("routes.fewer") : t("routes.every", { number: list.length })}</button>}
          {idle >= 0.05 && <p className="hint down">{t("routes.idle", { sum: sum(idle) })}</p>}
          <p className="hint">{t("routes.after")}</p>
          <p><button type="button" className="link" onClick={desk.onBoard}>{t("board.open")}</button></p>
        </div>
      )}
      <div>
      {(rows.length >= MANY || state.manager) && <Manager desk={desk} />}
      <h2><Plus aria-hidden />{t("routes.open")}</h2>
      {bases.length > 0 && (
        <div className="kinds" role="group" aria-label={t("base.from")}>
          {[home, ...bases].map((each) => <button key={each.id} type="button" aria-pressed={each === start} onClick={() => onStart(each)}>{t("base.fromCity", { city: cityName(each.id) })}</button>)}
        </div>
      )}
      <label className="search"><Search aria-hidden /><input type="search" value={text} placeholder={t("routes.placeholder")} aria-label={t("routes.search")} onChange={(event) => setText(event.target.value)} /></label>
      {own.length === 0 && !wanted
        ? <p className="hint">{t("routes.noAircraft")} <button type="button" className="link" onClick={onFleet}>{t("routes.rentOne")}</button> {t("routes.orSearch")}</p>
        : <p className="hint">{!wanted && `${t("routes.busiest")} `}{t("routes.pick")}</p>}
      <div className="rows">
        {found.map(({ to, market }) => (
          <button key={to.id} type="button" onClick={() => onPick(to, start)}>
            <b>{cityName(to.id)}</b><span>{whole(market.people)}</span>
            <small>{countryName(to.country)}, {unit("km", tens(market.distance))}</small><small>{t("routes.want")}</small>
          </button>
        ))}
      </div>
      {wanted && found.length === 0 && <p className="hint">{t("routes.noCity")}</p>}
      {bases.map(({ id }) => <OwnBase key={id} desk={desk} city={id} />)}
      {bases.length < MOST_BASES && <Base key={`${state.base} ${aim}`} desk={desk} aim={aim} />}
      </div>
    </div>
  );
}

function RouteDesk({ desk: { home, state, act, onBoard }, from, to, onBack, onFleet }: { desk: Desk; from: Place; to: Place; onBack: () => void; onFleet: () => void }) {
  const now = routeTo(home, state, to, from);
  const second = from === home ? {} : { from: from.id };
  const market = useMemo(() => marketNow(home, state, to, from), [home, state, to, from]);
  const market0 = useMemo(() => worldNow(home, state, to, from), [home, state, to, from]);
  const rival = now?.foe && rivalOf(home.country, now.foe.rival);
  const helper = partnerTo(home, state, to);
  const shut = !mayFly(home.country, to.country);
  /** A contract that is signed for flights from home. */
  const deal = from === home ? state.contracts.find(({ place }) => place === to.id) : undefined;
  const own = state.fleet.map(({ model }) => modelOf(model));
  const able = own.filter(({ id }) => !barred(home, to, id, from));
  const [picked, setPicked] = useState(now?.model ?? (able.find(({ id }) => most(home, state, to, id, from) > 0) ?? able[0])?.id ?? null);
  const model = picked && able.some(({ id }) => id === picked) ? modelOf(picked) : null;
  const limit = model ? most(home, state, to, model.id, from) : 0;
  const [flights, setFlights] = useState(now?.flights ?? Math.min(7, Math.max(1, limit)));
  const [price, setPrice] = useState(now?.price ?? 1);
  const weekly = Math.min(flights, limit);
  const chosen = model && weekly > 0 ? { to: to.id, ...second, model: model.id, flights: weekly, price, opened: now?.opened ?? state.month, ...(now?.service === undefined ? {} : { service: now.service }) } : null;
  const made = chosen && resultOf(home, state, chosen, 1);
  // The rent for this plan's hours, as if each stood for itself.
  const rent = chosen ? rentOf(home, state, chosen) : 0;
  const goes = model ? flying(state, to.id, model.id) : 1;
  const special = goes < 1 || conditionsOf(state).fuel !== 1 || state.events.length > 0;
  const age = now ? state.month - now.opened : 0;
  const first = chosen && resultOf(home, state, chosen);
  const times = now?.foe ? strengthOf(now.foe, state.month) : 1;
  const theirs = rival ? flightsOf(rival, market0) * times : 0;
  const beaten = !!rival && !!model && losing(rival, worldNow(home, unnamed(state), to, from), { flights: weekly, price, seats: model.seats }, now?.foe ? holdsOf(now.foe, state.month) : 1);
  const patience = rival ? patienceOf(rival, marketIn(from, to, yearNow(state)), to.id) : 0;
  const fight = now?.foe ? fightOf(home, state, now) : null;
  const theirProfit = rival && now?.foe ? earnsOf(home, state, now) : 0;
  const hours = model ? (weekly * hoursOf(model, market.distance)) / HOURS : 0;
  const sold = soldNow(state);
  const reach = sold.filter(({ id }) => !barred(home, to, id, from));
  const costs: [string, number][] = made ? [[t("route.fuel"), made.fuel], [t("route.crew"), made.crew], [t("route.upkeep"), made.upkeep], [t("route.fees"), made.fees], [t("route.service"), made.service], ...(rent > 0 ? [[t("route.rent"), rent * 1e6] as [string, number]] : [])] : [];
  const same = now && model && now.model === model.id && now.flights === weekly && now.price === price;
  const slide = (label: string, value: number, low: number, high: number, step: number, says: ReactNode, set: (value: number) => void): ReactNode => (
    <label className="slide"><span>{label}<b>{says}</b></span><input className="range" type="range" min={low} max={high} step={step} value={value} style={{ "--at": `${high > low ? ((value - low) / (high - low)) * 100 : 100}%` } as React.CSSProperties} onChange={(event) => set(Number(event.target.value))} /></label>
  );
  return (
    <>
      <button type="button" className="plain back" onClick={onBack}><ArrowLeft aria-hidden />{t("routes.all")}</button>
      <h2 className="big">{cityName(from.id)} – {cityName(to.id)}</h2>
      <dl className="facts">
        <div><dt>{t("route.distance")}</dt><dd>{unit("km", tens(market.distance))}</dd></div>
        <div><dt>{t("route.people")}</dt><dd>{whole(market.people)}</dd></div>
        <div><dt>{t("route.rivals")}</dt><dd>{whole(market.rivals)}</dd></div>
        <div><dt>{t("route.usual")}</dt><dd>{dollars(market.fare)}</dd></div>
      </dl>
      {rival && now?.foe && (
        <div className={beaten !== !!now.foe.deal ? "check" : "check warning"}>
          <p><Swords aria-hidden />{t(now.foe.deal ? "route.rivalShares" : "route.rivalWants", { rival: rival.name })}</p>
          <p className="hint">{t(rival.kind === "cheap" ? "route.rivalFliesCheap" : "route.rivalFlies", { flights: whole(theirs) })} {now.foe.deal ? t("route.dealEnds", { ticket: dollars(market.fare * LOW) }) : t(model ? "route.givesUpMore" : "route.givesUp", { months: patience, ticket: dollars(market.fare * LOW), flights: model ? Math.ceil((CROWDED * theirs) / (model.seats / 150)) : 0 })}</p>
          {!now.foe.deal && <p className="hint">{(now.foe.push ?? 0) > state.month ? t("route.pushes") : t(rival.kind === "cheap" ? "route.answersCheap" : "route.answers")}</p>}
          {fight && !now.foe.deal && <p className="hint">{t("route.fight", { count: fight.months, cost: sum(fight.cost), gain: sum(fight.gain) })}{!now.foe.turned && ` ${t("route.halfWay")}`}</p>}
          {!now.foe.deal && !now.foe.weary && !beaten && <p className="hint">{isStrong(home, state, rival.name) && `${t("route.strong")} `}{t(Math.abs(theirProfit) < NOTHING ? "route.fares.nothing" : `route.fares.${faresOf(home, state, now)}`, { sum: sum(Math.abs(theirProfit)) })}</p>}
          {!now.foe.deal && <p className="hint"><span><b className={beaten ? "up" : "down"}>{beaten ? t("route.beaten") : t("route.notBeaten")}</b> {t("route.soFar", { now: now.foe.weary, of: patience })}</span></p>}
        </div>
      )}
      {now && state.manager && (
        <div className="check">
          <p>{t(now.mine ? "manager.yours" : "manager.its")}</p>
          <button type="button" className="link" onClick={() => act({ do: "keepRoute", to: to.id, ...second, mine: !now.mine })}>{t(now.mine ? "manager.give" : "manager.take")}</button>
        </div>
      )}
      {helper && <p className="hint up">{t("route.partner", { partner: PARTNERS[helper] })}</p>}
      {[from.id, to.id].filter((city) => loungesOf(state).includes(city)).map((city) => <p key={city} className="hint up">{t("route.lounge", { city: cityName(city) })}</p>)}
      {!rival && (now?.safe ?? 0) > state.month && <p className="hint up">{t("route.safe", { date: dateGen(now!.safe!) })}</p>}
      {shut && <p className="check warning">{t("route.shut", { country: countryName(to.country) })}</p>}
      {!shut && able.length === 0 && (
        <div className="check warning">
          <p>{own.length ? t("route.noneCan") : t("route.noAircraft")}</p>
          <p className="hint">{reach.length ? t("route.theseCan", { names: reach.map(({ name }) => name).join(", ") }) : market.distance > Math.max(...sold.map(({ range }) => range)) ? t("route.tooFar") : t("route.tooShort")}</p>
          {reach.length > 0 && <button type="button" className="save" onClick={onFleet}><Plane aria-hidden />{t("seeAircraft")}</button>}
        </div>
      )}
      {!shut && !now && (model || able.length === 0) && <Forecast desk={{ home, state }} to={to} from={from} need={deal && { flights: deal.flights, business: deal.kind === "business" }} paid={deal && { sum: deal.sum, months: deal.until - state.month, flown: false }} onUse={able.length ? (plan) => { setPicked(plan.model); setFlights(plan.flights); setPrice(plan.price); } : undefined} />}
      {model && (
        <>
          <label className="field">{t("route.aircraft")}
            <select value={model.id} onChange={(event) => { setPicked(event.target.value); setFlights(Math.min(7, Math.max(1, most(home, state, to, event.target.value, from)))); }}>
              {own.map(({ id, name, seats }) => { const bar = barred(home, to, id, from); return <option key={id} value={id} disabled={bar !== null}>{name}, {cabinName(state.cabins, cabinIn(id))}, {t("seatsCount", { count: seats })}{bar ? `: ${t(`why.${bar}`)}` : ""}</option>; })}
            </select>
          </label>
          {limit === 0 ? <p className="check warning">{t("route.noTime", { model: model.name })}</p> : (
            <>
              {made && first && (
                <dl className="figures result" aria-live="polite">
                  <div className="sum"><dt>{t("route.once")}<small>{t("route.filled")}: {Math.round(made.load * 100)}%</small></dt><dd className={tone(made.profit / 1e6 - rent)}>{gain(made.profit / 1e6 - rent)}</dd></div>
                </dl>
              )}
              {slide(t("route.flights"), weekly, 1, limit, 1, weekly, setFlights)}
              {weekly < DAILY && <p className="hint">{t("route.seldom")}</p>}
              {slide(t("route.ticket"), price, PRICES[0], PRICES[1], 0.05, dollars(market.fare * price), setPrice)}
              <p className="hint">{t(`route.who.${whoFlies(market)}`)}</p>
              {now && (
                <div className="field"><label htmlFor="route-board">{t("board.group")}</label>
                  <select id="route-board" value={groupOf(home, state, now) ?? ""} onChange={({ target: { value } }) => act({ do: "routePlan", to: to.id, ...second, name: value || null })}>
                    <option value="">{t("board.none")}</option>
                    {state.service.plans.map(({ name }) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  <button type="button" className="link" onClick={onBoard}>{t("board.open")}</button>
                </div>
              )}
              <p className="hint">{t("route.keeps", { value: fixed(hours, 1) })} {t("route.week", { each: fixed(hoursOf(model, market.distance), 1), model: model.name, used: whole(busy(home, state, model.id, now) + weekly * hoursOf(model, market.distance)), all: whole(HOURS * state.fleet.filter((each) => each.model === model.id).reduce((all, { owned, rented }) => all + owned + rented, 0)) })} {weekly === limit ? t("route.allTime") : t("route.timeFor", { flights: limit })}</p>
              {made && first && (
                <dl className="figures">
                  {knownAt(age) < 1 && <div><dt>{now ? t("route.thisMonth") : t("route.firstMonth")}</dt><dd className={tone(first.profit / 1e6 - rent)}>{gain(first.profit / 1e6 - rent)}</dd></div>}
                  <div><dt>{t("forecast.people")}</dt><dd>{tens(made.passengers)}</dd></div>
                  <div><dt>{t("tickets")}</dt><dd>{sum((made.income - made.sales) / 1e6)}</dd></div>
                  {made.sales > 0 && <div><dt>{t("board.sales")}</dt><dd>{sum(made.sales / 1e6)}</dd></div>}
                  {costs.map(([name, cost]) => <div key={name}><dt>{name}</dt><dd>{sum(-cost / 1e6)}</dd></div>)}
                </dl>
              )}
              {cheapFuel(home.country) > 0 && <p className="hint up">{t("route.cheapFuel", { percent: Math.round(cheapFuel(home.country) * 100) })}</p>}
              {special && <p className="hint">{goes < 1 && `${t("route.only", { percent: Math.round(goes * 100) })} `}{t("route.asNow")}</p>}
              <p className="hint">{t("route.after")}</p>
            </>
          )}
          <div className="go">
            {now && <button type="button" className="plain bordered" onClick={() => { act({ do: "drop", to: to.id, ...second }); onBack(); }}>{t("route.stop")}</button>}
            <button type="button" className="save" disabled={limit === 0 || same === true} onClick={() => { if (act({ do: "plan", to: to.id, ...second, model: model.id, flights: weekly, price }) && !now) onBack(); }}>{now ? t("route.change") : t("route.openFor", { sum: sum(OPENING) })}</button>
          </div>
        </>
      )}
      {!model && now && <button type="button" className="plain bordered" onClick={() => { act({ do: "drop", to: to.id, ...second }); onBack(); }}>{t("route.stop")}</button>}
    </>
  );
}
