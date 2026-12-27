import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Building2, CalendarDays, Factory, FastForward, Pencil, Plane, Plus, Route as RouteIcon, Search, Swords, Table2 } from "lucide-react";
import type { Airline } from "../airline/airline.ts";
import { conditionsOf, flying, worldNow } from "../airline/events.ts";
import { CROWDED, LOW, WEARY, flightsOf, losing, rivalOf } from "../airline/rivals.ts";
import { HOURS, hoursOf, knownAt, marketOf } from "../airline/economy.ts";
import { found, type Founding } from "../airline/founding.ts";
import { OPENING, PATIENCE, answer, barred, brokenOf, keyOf, marketNow, penaltyOf, rewardOf, busy, buy, countOf, drop, forecast, most, order, part, pass, plan, progress, rent, repay, resale, resultOf, worth, type Outcome, type Refusal, type State } from "../airline/game.ts";
import { DEPOSIT, MODELS, modelOf, type Model } from "../airline/market.ts";
import { FIRST, cheaper, isOwn, leaseOf, orderPrice, priceOf, waits } from "../airline/makers.ts";
import { PLACES, distance, mayFly, placeOf, type Place } from "../airline/places.ts";
import type { Look, Pin } from "../scene/globe.ts";
import { dateOf, gain, sum, tone } from "./airline-money.ts";
import { BACKERS, pledgeWords } from "./airline-words.ts";
import { askWords, endOf, eventWords, newsWords, type Words } from "./news-words.ts";
import { PaintedAircraft } from "./Hangar.tsx";
import { Makers } from "./Makers.tsx";
import { SideView } from "./SideView.tsx";
import { World } from "./World.tsx";
import { money, tens, whole } from "./words.ts";

const TABS = [
  { id: "office", name: "Office", icon: Building2 },
  { id: "fleet", name: "Aircraft", icon: Plane },
  { id: "routes", name: "Routes", icon: RouteIcon },
  { id: "makers", name: "Makers", icon: Factory }
] as const;
type Tab = (typeof TABS)[number]["id"];

const WHY: Record<Refusal, string> = {
  noMoney: "There isn't enough money in the bank.",
  noHours: "Your aircraft have no time left for that.",
  tooFar: "too far for it",
  runway: "the runway is too short for it",
  shut: "That country is closed to your airline.",
  already: "You already fly there.",
  nothing: "There is nothing to change.",
  inUse: "Its flights are still needed. Cut some flights first.",
  closed: "The airline is closed.",
  enough: "That is more than you can have.",
  unfit: "Nobody can build that aircraft as it is.",
  busy: "You are building an aircraft already."
};

export interface Desk { founding: Founding; home: Place; state: State; act: (outcome: Outcome) => boolean; change: (state: State) => void }

export function Headquarters({ airline, lost, onLists, onChange, onClose }: { airline: Airline; onLists: () => void; lost: boolean; onChange: (state: State) => void; onClose: () => void }) {
  const { state } = airline;
  const founding = useMemo(() => found(airline.choice)!, [airline.choice]);
  const home = placeOf(founding.city.id)!;
  const [tab, setTab] = useState<Tab>("office");
  const [place, setPlace] = useState<Place | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);

  const change = (next: State): void => { setRefused(null); onChange(next); };
  const act = (outcome: Outcome): boolean => {
    if (outcome.state) { change(outcome.state); return true; }
    setRefused(WHY[outcome.refused]);
    return false;
  };
  const go = (next: Tab): void => { setTab(next); setPlace(null); setShown(null); setRefused(null); };
  const visit = (to: Place | null): void => { setTab("routes"); setPlace(to); setShown(null); setRefused(null); };
  const desk: Desk = { founding, home, state, act, change };

  const passMonths = (count: number): void => {
    let next = state;
    // Several months stop at the first news.
    for (let at = 0; at < count && !next.closed && !next.ask && (at === 0 || next.news.at(-1)?.month !== next.month); at += 1) next = pass(founding, home, next);
    change(next);
  };
  const fresh = state.news.filter(({ month }) => month === state.month && month > 0);

  const flown = useMemo(() => state.routes.map(({ to }) => placeOf(to)!), [state.routes]);
  const pins = useMemo<Pin[]>(() => {
    const fought = new Set(state.routes.filter(({ foe }) => foe).map(({ to }) => to));
    const ids = new Set(flown.map(({ id }) => id));
    const others = tab !== "routes" ? [] : PLACES.filter((each) => each.id !== home.id && !ids.has(each.id) && each !== place && mayFly(home.country, each.country)).map((each) => ({ ...each, tone: "faint" as const }));
    return [{ ...home, chosen: true }, ...flown.map((each) => ({ ...each, tone: fought.has(each.id) ? "fought" as const : "flown" as const })), ...others, ...(place && !ids.has(place.id) ? [{ ...place, tone: "flown" as const }] : [])];
  }, [flown, state.routes, tab, place, home]);
  const from = useMemo<Pin>(() => ({ ...home }), [home]);
  const to = useMemo<Pin[]>(() => (place && !flown.includes(place) ? [...flown, place] : flown), [flown, place]);
  const look = useMemo<Look>(() => {
    if (!place) return { lat: home.lat, lon: home.lon, away: Math.max(1.7, founding.country.look.away) };
    const turn = (((place.lon - home.lon) % 360) + 540) % 360 - 180;
    return { lat: (home.lat + place.lat) / 2, lon: home.lon + turn / 2, away: Math.min(3.6, 1.35 + distance(home, place) / 5200) };
  }, [place, home, founding]);
  const model = shown ? modelOf(shown) : null;

  return (
    <div className="airline">
      <header className="top">
        <span className="brand"><Plane aria-hidden />Aviation Dynasty</span>
        <span className="gap" />
        <button type="button" className="plain" onClick={onLists}><Table2 aria-hidden />Your lists</button>
        <a className="plain" href="#designer" aria-label="Aircraft designer"><Pencil aria-hidden /><span className="long">Aircraft designer</span></a>
      </header>
      <main className="stage">
        {model ? <PaintedAircraft name={airline.name} paint={airline.paint} design={model.design} />
          : <World pins={pins} from={from} to={to} look={look} onPick={(id) => { if (id !== home.id) visit(placeOf(id)!); }} />}
        {model && <div className="views"><button type="button" onClick={() => setShown(null)}><ArrowLeft aria-hidden />Map</button></div>}
      </main>
      <aside className="right founding">
        <div className="flagship"><i style={{ background: airline.paint.tail, borderColor: airline.paint.accent }} aria-hidden /><div><h1>{airline.name}</h1><p className="hint">{home.name}. {dateOf(state.month)}.</p></div></div>
        {lost && <p className="check warning">This browser would not keep your airline. It will be gone when you close the page.</p>}
        {state.closed ? <Closed state={state} onClose={onClose} /> : (
          <>
            <nav className="tabs" aria-label="Airline">
              {TABS.map(({ id, name, icon: Icon }) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}><Icon aria-hidden />{name}</button>)}
            </nav>
            {state.ask && <Question ask={state.ask} cash={state.cash} onAnswer={(yes) => act(answer(state, yes))} />}
            {fresh.length > 0 && <section className="news" aria-label="News" aria-live="polite">{fresh.map((each, at) => <Item key={at} words={newsWords(home.country, each)} onSee={each.place ? () => visit(placeOf(each.place!)!) : undefined} />)}</section>}
            {refused && <p className="check warning" role="alert">{refused}</p>}
            {tab === "office" && <Office desk={desk} name={airline.name} onClose={onClose} onTab={go} onVisit={visit} />}
            {tab === "fleet" && <Aircraft desk={desk} paint={airline.paint} shown={shown} onShow={setShown} />}
            {tab === "makers" && <Makers desk={desk} paint={airline.paint} onFleet={() => go("fleet")} />}
            {tab === "routes" && (place ? <RouteDesk key={place.id} desk={desk} to={place} onBack={() => visit(null)} onFleet={() => go("fleet")} /> : <Routes desk={desk} onPick={visit} onFleet={() => go("fleet")} />)}
            <footer>
              <p className="total"><span>In the bank</span><b className={state.cash < 0 ? "down" : undefined}>{sum(state.cash)}</b></p>
              <div className="go">
                <button type="button" className="plain" disabled={state.ask !== null} title="Stops when there is news" onClick={() => passMonths(3)}><FastForward aria-hidden />3 months</button>
                <button type="button" className="save" disabled={state.ask !== null} onClick={() => passMonths(1)}><CalendarDays aria-hidden />Next month</button>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

function Item({ words: { title, text, mood }, note, onSee }: { words: Words; note?: string; onSee?: () => void }) {
  return <div className={`item ${mood}`}><b>{title}</b>{text && <p>{text}</p>}{note && <small>{note}</small>}{onSee && <button type="button" className="link" onClick={onSee}>See the route</button>}</div>;
}

function Question({ ask, cash, onAnswer }: { ask: NonNullable<State["ask"]>; cash: number; onAnswer: (yes: boolean) => void }) {
  const { title, text, yes, no } = askWords(ask);
  return (
    <section className="check warning" aria-label="A question for you">
      <p><b>{title}</b></p>
      <p className="hint">{text}</p>
      <div className="go"><button type="button" className="plain bordered" onClick={() => onAnswer(false)}>{no}</button><button type="button" className="save" disabled={ask.kind === "sponsor" && cash < ask.sum} onClick={() => onAnswer(true)}>{yes}</button></div>
    </section>
  );
}

function Closed({ state, onClose }: { state: State; onClose: () => void }) {
  const best = Math.max(0, ...state.history.map(({ cash }) => cash));
  return (
    <>
      <div className="check error"><p><AlertTriangle aria-hidden />The bank has closed your airline</p><ul><li>It was in debt for {PATIENCE} months in a row.</li><li>It lasted {state.month} months, and once had {sum(best)} in the bank.</li></ul></div>
      <p className="hint">Rent fewer aircraft at first, and keep some months of rent in the bank: a new route needs about half a year to become known.</p>
      <button type="button" className="save" onClick={onClose}>Start another airline</button>
    </>
  );
}

function Office({ desk: { founding, home, state, act }, name, onClose, onTab, onVisit }: { desk: Desk; name: string; onClose: () => void; onVisit: (to: Place) => void; onTab: (tab: Tab) => void }) {
  const [closing, setClosing] = useState(false);
  const next = forecast(founding, home, state);
  const last = state.history.slice(-24);
  const high = Math.max(0.1, ...last.map(({ profit }) => Math.abs(profit)));
  const year = state.history.slice(-12).reduce((all, { profit }) => all + profit, 0);
  const value = worth(state, home.country);
  return (
    <>
      {state.red > 0 && <p className="check error">You are in debt. The bank closes the airline after {PATIENCE} months of it: this was month {state.red}.</p>}
      {state.fleet.length === 0 && <div className="check"><p>First, rent an aircraft</p><p className="hint">Renting asks for little money at first. Then open a route for it.</p><button type="button" className="save" onClick={() => onTab("fleet")}><Plane aria-hidden />See the aircraft</button></div>}
      {state.fleet.length > 0 && state.routes.length === 0 && <div className="check"><p>Your aircraft has nowhere to fly</p><p className="hint">Open a route from {home.name}.</p><button type="button" className="save" onClick={() => onTab("routes")}><RouteIcon aria-hidden />Open a route</button></div>}
      <h2>The coming month</h2>
      <dl className="figures">
        <div><dt>Tickets</dt><dd>{sum(next.income)}</dd></div>
        <div><dt>Flying: fuel, crew, upkeep and fees</dt><dd>{sum(-next.flying)}</dd></div>
        <div><dt>Aircraft rent</dt><dd>{sum(-next.rent)}</dd></div>
        <div><dt>Office</dt><dd>{sum(-next.office)}</dd></div>
        {next.aid > 0 && <div><dt>Support from the state and cities</dt><dd>{sum(next.aid)}</dd></div>}
        {next.makers > 0 && <div><dt>From makers and your own aircraft</dt><dd>{sum(next.makers)}</dd></div>}
        {next.back > 0 && <div><dt>Money back to your backers</dt><dd>{sum(-next.back)}</dd></div>}
        {next.interest > 0 && <div><dt>Loan interest</dt><dd>{sum(-next.interest)}</dd></div>}
        <div className="sum"><dt>{next.profit < 0 ? "Loss" : "Profit"}</dt><dd className={tone(next.profit)}>{gain(next.profit)}</dd></div>
        {next.develop > 0 && <div><dt>Building your aircraft, on top of that</dt><dd>{sum(-next.develop)}</dd></div>}
      </dl>
      {(state.events.length > 0 || state.contract > state.month || state.sponsor > state.month || state.strike > state.month) && (
        <>
          <h2>Going on now</h2>
          <section className="news">
            {state.strike > state.month && <Item words={{ title: "Your crews are on strike", text: "Half of your flights won't go this month.", mood: "bad" }} />}
            {state.events.map((event) => <Item key={`${event.kind}${event.place ?? ""}`} words={eventWords(home.country, event)} note={endOf(event)} onSee={event.place ? () => onVisit(placeOf(event.place!)!) : undefined} />)}
            {state.contract > state.month && <Item words={{ title: "Your fuel price is fixed", text: "", mood: "plain" }} note={`Until ${dateOf(state.contract)}`} />}
            {state.sponsor > state.month && <Item words={{ title: "Your name is on the football shirts", text: "", mood: "good" }} note={`Until ${dateOf(state.sponsor)}`} />}
          </section>
        </>
      )}
      {last.length > 0 && (
        <>
          <h2>Month by month</h2>
          <div className="bars" role="img" aria-label={`Profit of the last ${last.length} months, together ${gain(last.reduce((all, { profit }) => all + profit, 0))}`}>
            {last.map(({ month, profit }) => <i key={month} title={`${dateOf(month - 1)}: ${gain(profit)}`} className={tone(profit)} style={{ height: `${Math.max(2, (Math.abs(profit) / high) * 46)}%`, [profit < 0 ? "top" : "bottom"]: "50%" }} />)}
          </div>
          <p className="hint">Last 12 months: <b className={tone(year)}>{gain(year)}</b></p>
        </>
      )}
      <dl className="figures">
        <div><dt>The airline is worth</dt><dd>{sum(value)}</dd></div>
        <div><dt>Your part, {founding.keeps}%</dt><dd>{sum((value * founding.keeps) / 100)}</dd></div>
        {state.loan > 0 && <div><dt>Bank loan at {founding.backer.interest}%</dt><dd>{sum(state.loan)}</dd></div>}
      </dl>
      {state.loan > 0 && <button type="button" className="plain bordered" disabled={state.cash < Math.min(5, state.loan)} onClick={() => act(repay(state, 5))}>Pay back {sum(Math.min(5, state.loan))}</button>}
      {founding.pledges.length > 0 && (
        <>
          <h2>Your promises</h2>
          <ul className="promises">
            {founding.pledges.map((pledge) => {
              const { now, of } = progress(home, state, pledge);
              const judged = state.judged[keyOf(pledge)];
              if (judged !== undefined) return <li key={keyOf(pledge)}><b>Year {pledge.year}</b><span>{pledgeWords(pledge)}</span><em className={judged ? "up" : "down"}>{judged ? "Kept" : "Broken"}</em></li>;
              const reward = rewardOf(founding, state);
              const penalty = penaltyOf(founding, pledge);
              return <li key={`${pledge.kind}${pledge.count}`}><b>Year {pledge.year}</b><span>{pledgeWords(pledge)}<small>{[reward > 0 && `Kept: ${sum(reward)} more.`, penalty > 0 ? `Broken: ${sum(penalty)} back.` : !brokenOf(state) && "Broken: no more money."].filter(Boolean).join(" ")}</small></span><em className={now >= of ? "up" : undefined}>{pledge.kind === "profit" ? (now ? "Done" : "Not yet") : `${Math.min(now, of)} of ${of}`}</em></li>;
            })}
          </ul>
          <p className="hint">{BACKERS[founding.backer.kind].name}. They look at each promise when its year is over.</p>
        </>
      )}
      {state.news.length > 0 && (
        <details className="past"><summary>What has happened</summary>
          <ul>{state.news.slice().reverse().map((each, at) => <li key={at}><small>{dateOf(each.month)}</small>{newsWords(home.country, each).title}</li>)}</ul>
        </details>
      )}
      {closing
        ? <div className="go"><span>Close {name} for good?</span><button type="button" className="plain" onClick={() => setClosing(false)}>Keep it</button><button type="button" className="danger" onClick={onClose}>Close the airline</button></div>
        : <button type="button" className="plain bordered" onClick={() => setClosing(true)}>Start another airline</button>}
    </>
  );
}

const KINDS = [{ id: "small", name: "Small" }, { id: "one", name: "One aisle" }, { id: "two", name: "Two aisles" }, { id: "own", name: "Yours" }] as const;
type Kind = (typeof KINDS)[number]["id"];
/** Up to 110 seats an aircraft is small. */
const kindOf = ({ id, seats, aisles }: Model): Kind => (isOwn(id) ? "own" : aisles > 1 ? "two" : seats <= 110 ? "small" : "one");

function Aircraft({ desk: { home, state, act }, paint, shown, onShow }: { desk: Desk; paint: Airline["paint"]; shown: string | null; onShow: (id: string) => void }) {
  const [kind, setKind] = useState<Kind>(() => (MODELS.some((model) => kindOf(model) === "one") ? "one" : kindOf(MODELS[0]!)));
  const [ordering, setOrdering] = useState<string | null>(null);
  const onSale = [...MODELS, ...state.lines.map((line) => modelOf(line.model))].filter((model) => kindOf(model) === kind).sort((one, two) => one.seats - two.seats);
  return (
    <>
      {state.fleet.length > 0 && <h2>Your aircraft</h2>}
      {state.fleet.map(({ model: id, owned, rented }) => {
        const used = busy(home, state, id) / (HOURS * (owned + rented));
        const count = owned + rented;
        return (
          <section key={id} className="card">
            <h3>{count} × {modelOf(id).name}</h3>
            <SideView model={modelOf(id)} paint={paint} />
            <p className="hint">{[rented && `${rented} rented, ${sum(rented * leaseOf(state, id))} a month`, owned && `${owned} your own`].filter(Boolean).join("; ")}</p>
            <div className="use"><i style={{ width: `${Math.min(100, used * 100)}%` }} /></div>
            <p className="hint">Busy {Math.round(used * 100)}% of the time</p>
            <div className="go">
              {rented > 0 && <button type="button" className="plain bordered" onClick={() => act(part(home, state, id, "return"))}>Give one back</button>}
              {owned > 0 && <button type="button" className="plain bordered" onClick={() => act(part(home, state, id, "sell"))}>Sell one for {sum(resale(state, id))}</button>}
            </div>
          </section>
        );
      })}
      {state.orders.length > 0 && <><h2>On the way</h2><ul className="promises">{state.orders.map((each, at) => <li key={at}><b>{each.count} ×</b><span>{modelOf(each.model).name}<small>{dateOf(each.due)}{each.late ? "" : ", or a little later"}. Then you pay {sum(each.price * each.count - each.paid)}.</small></span></li>)}</ul></>}
      <h2>For sale and for rent</h2>
      <p className="hint">Renting takes {DEPOSIT} months of rent at once, which you don't get back. Buying costs far more now and less in the end.</p>
      <div className="kinds" role="group" aria-label="Kind of aircraft">
        {KINDS.filter(({ id }) => id !== "own" || state.lines.length > 0).map(({ id, name }) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{name}</button>)}
      </div>
      {onSale.length === 0 && <p className="hint">None on this list.</p>}
      {onSale.map((model) => {
        const short = model.runway > home.runway;
        return (
          <section key={model.id} className={shown === model.id ? "card chosen" : "card"}>
            <button type="button" className="title" onClick={() => onShow(model.id)} title="See it in your colours"><b>{model.name}</b><small>See it</small><SideView model={model} paint={paint} /></button>
            <dl className="facts">
              <div><dt>Seats</dt><dd>{model.seats}</dd></div>
              <div><dt>Flies</dt><dd>{tens(model.range)} km</dd></div>
              <div><dt>Runway</dt><dd>{tens(model.runway)} m</dd></div>
              <div><dt>Fuel a seat</dt><dd>{model.fuel.toFixed(1)} L</dd></div>
              <div><dt>Speed</dt><dd>{tens(model.speed)} km/h</dd></div>
            </dl>
            {short ? <p className="hint down">The runway in {home.name} is too short for it.</p> : (
              <><div className="go">
                <button type="button" className="plain bordered" disabled={state.cash < priceOf(state, model.id)} onClick={() => act(buy(state, model.id))}>Buy: {money(priceOf(state, model.id))}</button>
                <button type="button" className="save" disabled={state.cash < leaseOf(state, model.id) * DEPOSIT} onClick={() => act(rent(state, model.id))}>Rent: {sum(leaseOf(state, model.id))} a month</button>
              </div>
              {!isOwn(model.id) && (ordering === model.id
                ? <Early state={state} model={model} onOrder={(count) => { if (act(order(state, model.id, count))) setOrdering(null); }} onClose={() => setOrdering(null)} />
                : <button type="button" className="link" onClick={() => setOrdering(model.id)}>Order early for less</button>)}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

function Routes({ desk: { home, state }, onPick, onFleet }: { desk: Desk; onPick: (to: Place) => void; onFleet: () => void }) {
  const [text, setText] = useState("");
  const rows = state.routes.map((route) => ({ route, to: placeOf(route.to)!, now: resultOf(home, state, route) })).sort((one, two) => two.now.profit - one.now.profit);
  const flown = new Set(state.routes.map(({ to }) => to));
  const wanted = text.trim().toLowerCase();
  const own = state.fleet.map(({ model }) => model);
  // What the player's own aircraft can reach, the busiest first.
  const found = PLACES.filter((to) => to.id !== home.id && !flown.has(to.id) && mayFly(home.country, to.country)
    && (wanted ? `${to.name} ${to.countryName} ${to.airport}`.toLowerCase().includes(wanted) : own.some((id) => !barred(home, to, id))))
    .map((to) => ({ to, market: marketOf(home, to) })).sort((one, two) => two.market.people - one.market.people).slice(0, 12);
  return (
    <>
      {rows.length > 0 && (
        <>
          <h2>Your routes</h2>
          <div className="rows">
            {rows.map(({ route, to, now }) => (
              <button key={to.id} type="button" onClick={() => onPick(to)}>
                <b>{to.name}</b><em className={tone(now.profit)}>{gain(now.profit / 1e6)}</em>
                <small>{route.flights} a week, {Math.round(now.load * 100)}% full{route.foe && <span className="foe"><Swords aria-hidden />{route.foe.rival}</span>}</small><small>a month</small>
              </button>
            ))}
          </div>
          <p className="hint">Before aircraft rent and the office.</p>
        </>
      )}
      <h2><Plus aria-hidden />Open a route</h2>
      <label className="search"><Search aria-hidden /><input type="search" value={text} placeholder="City, country or airport" aria-label="Search for a city" onChange={(event) => setText(event.target.value)} /></label>
      {own.length === 0 && !wanted
        ? <p className="hint">You have no aircraft yet. <button type="button" className="link" onClick={onFleet}>Rent one</button>, or search for a city, or pick one on the globe.</p>
        : <p className="hint">{wanted ? "" : "The busiest your aircraft can reach. "}You can also pick a city on the globe.</p>}
      <div className="rows">
        {found.map(({ to, market }) => (
          <button key={to.id} type="button" onClick={() => onPick(to)}>
            <b>{to.name}</b><span>{whole(market.people)}</span>
            <small>{to.countryName}, {tens(market.distance)} km</small><small>want to fly each week</small>
          </button>
        ))}
      </div>
      {wanted && found.length === 0 && <p className="hint">No such city, or its country is closed to your airline.</p>}
    </>
  );
}

function RouteDesk({ desk: { home, state, act, change }, to, onBack, onFleet }: { desk: Desk; to: Place; onBack: () => void; onFleet: () => void }) {
  const now = state.routes.find((route) => route.to === to.id);
  const market = useMemo(() => marketNow(home, state, to), [home, state, to]);
  const market0 = useMemo(() => worldNow(home, state, to), [home, state, to]);
  const rival = now?.foe && rivalOf(home.country, now.foe.rival);
  const shut = !mayFly(home.country, to.country);
  const own = state.fleet.map(({ model }) => modelOf(model));
  const able = own.filter(({ id }) => !barred(home, to, id));
  const [picked, setPicked] = useState(now?.model ?? (able.find(({ id }) => most(home, state, to, id) > 0) ?? able[0])?.id ?? null);
  const model = picked && able.some(({ id }) => id === picked) ? modelOf(picked) : null;
  const limit = model ? most(home, state, to, model.id) : 0;
  const [flights, setFlights] = useState(now?.flights ?? Math.min(7, Math.max(1, limit)));
  const [price, setPrice] = useState(now?.price ?? 1);
  const weekly = Math.min(flights, limit);
  const chosen = model && weekly > 0 ? { to: to.id, model: model.id, flights: weekly, price, opened: now?.opened ?? state.month } : null;
  const made = chosen && resultOf(home, state, chosen, 1);
  const goes = model ? flying(state, to.id, model.id) : 1;
  const special = goes < 1 || conditionsOf(state).fuel !== 1 || state.events.length > 0;
  const age = now ? state.month - now.opened : 0;
  const first = chosen && resultOf(home, state, chosen);
  const beaten = !!rival && !!model && losing(rival, market0, { flights: weekly, price, seats: model.seats });
  const hours = model ? (weekly * hoursOf(model, market.distance)) / HOURS : 0;
  const reach = MODELS.filter(({ id }) => !barred(home, to, id));
  const costs: [string, number][] = made ? [["Fuel", made.fuel], ["Crew", made.crew], ["Upkeep", made.upkeep], ["Airport fees", made.fees], ["Passengers: food, bags and sales", made.service]] : [];
  const same = now && model && now.model === model.id && now.flights === weekly && now.price === price;
  const slide = (label: string, value: number, low: number, high: number, step: number, says: ReactNode, set: (value: number) => void): ReactNode => (
    <label className="slide"><span>{label}<b>{says}</b></span><input className="range" type="range" min={low} max={high} step={step} value={value} style={{ "--at": `${high > low ? ((value - low) / (high - low)) * 100 : 100}%` } as React.CSSProperties} onChange={(event) => set(Number(event.target.value))} /></label>
  );
  return (
    <>
      <button type="button" className="plain back" onClick={onBack}><ArrowLeft aria-hidden />All routes</button>
      <h2 className="big">{home.name} – {to.name}</h2>
      <dl className="facts">
        <div><dt>Distance</dt><dd>{tens(market.distance)} km</dd></div>
        <div><dt>People a week</dt><dd>{whole(market.people)}</dd></div>
        <div><dt>Rival flights</dt><dd>{whole(market.rivals)}</dd></div>
        <div><dt>Usual ticket</dt><dd>${whole(market.fare)}</dd></div>
      </dl>
      {rival && now?.foe && (
        <div className={beaten ? "check" : "check warning"}>
          <p><Swords aria-hidden />{rival.name} wants this route</p>
          <p className="hint">It flies {whole(flightsOf(rival, market0))} times a week{rival.kind === "cheap" ? " and has pushed the ticket down" : ""}. It gives up after {WEARY} months of losing money: with your ticket at ${whole(market.fare * LOW)} or less{model && (() => { const need = Math.ceil((CROWDED * flightsOf(rival, market0)) / (model.seats / 150)); return `, or with ${need} flights a week or more`; })()}.</p>
          <p className="hint"><span><b className={beaten ? "up" : "down"}>{beaten ? "This plan makes it lose money." : "This plan doesn't hurt it."}</b> So far: {now.foe.weary} of {WEARY} months.</span></p>
        </div>
      )}
      {!rival && (now?.safe ?? 0) > state.month && <p className="hint up">No rival will come here until {dateOf(now!.safe!)}.</p>}
      {shut && <p className="check warning">{to.countryName} is closed to your airline.</p>}
      {!shut && able.length === 0 && (
        <div className="check warning">
          <p>{own.length ? "None of your aircraft can fly this" : "You have no aircraft yet"}</p>
          <p className="hint">{reach.length ? `These can: ${reach.map(({ name }) => name).join(", ")}.` : market.distance > Math.max(...MODELS.map(({ range }) => range)) ? "It is too far for any aircraft on sale." : "The runway is too short for any aircraft on sale that flies this far."}</p>
          {reach.length > 0 && <button type="button" className="save" onClick={onFleet}><Plane aria-hidden />See the aircraft</button>}
        </div>
      )}
      {model && (
        <>
          <label className="field">Aircraft
            <select value={model.id} onChange={(event) => { setPicked(event.target.value); setFlights(Math.min(7, Math.max(1, most(home, state, to, event.target.value)))); }}>
              {own.map(({ id, name, seats }) => { const bar = barred(home, to, id); return <option key={id} value={id} disabled={bar !== null}>{name}, {seats} seats{bar ? `: ${WHY[bar]}` : ""}</option>; })}
            </select>
          </label>
          {limit === 0 ? <p className="check warning">Your {countOf(state, model.id) === 1 ? "one" : countOf(state, model.id)} {model.name} {countOf(state, model.id) === 1 ? "has" : "have"} no time left. Rent another, or cut flights on another route.</p> : (
            <>
              {slide("Return flights a week", weekly, 1, limit, 1, weekly, setFlights)}
              {slide("Ticket", price, 0.6, 1.6, 0.05, `$${whole(market.fare * price)}`, setPrice)}
              <p className="hint">Keeps {hours.toFixed(1)} aircraft busy. {weekly === limit ? "That is all the time you have for it." : `You have time for ${limit}.`}</p>
              {made && first && (
                <dl className="figures">
                  <div className="sum"><dt>Each month, once known</dt><dd className={tone(made.profit)}>{gain(made.profit / 1e6)}</dd></div>
                  {knownAt(age) < 1 && <div><dt>{now ? "This month" : "In the first month"}</dt><dd className={tone(first.profit)}>{gain(first.profit / 1e6)}</dd></div>}
                  <div><dt>Seats filled</dt><dd>{Math.round(made.load * 100)}%</dd></div>
                  <div><dt>Tickets</dt><dd>{sum(made.income / 1e6)}</dd></div>
                  {costs.map(([name, cost]) => <div key={name}><dt>{name}</dt><dd>{sum(-cost / 1e6)}</dd></div>)}
                </dl>
              )}
              {special && <p className="hint">{goes < 1 ? `Only ${Math.round(goes * 100)}% of the flights can go this month. ` : ""}As things are now: see the Office for what is going on.</p>}
              <p className="hint">Before aircraft rent and the office. Renting this much {model.name} costs {sum(model.lease * hours)} a month.</p>
            </>
          )}
          <div className="go">
            {now && <button type="button" className="plain bordered" onClick={() => { change(drop(state, to.id)); onBack(); }}>Stop flying it</button>}
            <button type="button" className="save" disabled={limit === 0 || same === true} onClick={() => { if (act(plan(home, state, { to: to.id, model: model.id, flights: weekly, price })) && !now) onBack(); }}>{now ? "Change the route" : `Open it for ${sum(OPENING)}`}</button>
          </div>
        </>
      )}
      {!model && now && <button type="button" className="plain bordered" onClick={() => { change(drop(state, to.id)); onBack(); }}>Stop flying it</button>}
    </>
  );
}

/** Pay part now, wait, and pay less. */
function Early({ state, model, onOrder, onClose }: { state: State; model: Model; onOrder: (count: number) => void; onClose: () => void }) {
  const [count, setCount] = useState(1);
  const all = orderPrice(state, model.id, count) * count;
  return (
    <div className="early">
      <div className="kinds" role="group" aria-label="How many">
        {[1, 3, 6].map((each) => <button key={each} type="button" aria-pressed={count === each} onClick={() => setCount(each)}>{each}: {Math.round(cheaper(each) * 100)}% off</button>)}
      </div>
      <p className="hint">Pay {sum(all * FIRST)} now and {sum(all * (1 - FIRST))} when {count === 1 ? "it comes" : "they come"}, in about {waits(state, model.id)} months. If the money isn't there then, you lose what you paid.</p>
      <div className="go"><button type="button" className="plain" onClick={onClose}>Not now</button><button type="button" className="save" disabled={state.cash < all * FIRST} onClick={() => onOrder(count)}>Order {count}: {sum(all * FIRST)} now</button></div>
    </div>
  );
}
