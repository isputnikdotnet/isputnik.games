import { useMemo, useRef, useState } from "react";
import { ArrowUpFromLine, CalendarClock, ChartNoAxesColumnIncreasing, Coins, HandCoins, Landmark, Plane, Route as RouteIcon, Store, Swords, UserPlus } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { chance, seedOf } from "@isputnik/games-engine/aviation/airline/chance";
import { forSale, onceKnown, resultOf, takeOver, type State } from "@isputnik/games-engine/aviation/airline/game";
import { BOUGHT_DRAW, KEEPS, MOST_BOUGHT, joinCost, ownIncome, sellsFor, type Bought } from "@isputnik/games-engine/aviation/airline/grand";
import { soldNow, type Model } from "@isputnik/games-engine/aviation/airline/market";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import { rivalOf, type Rival } from "@isputnik/games-engine/aviation/airline/rivals";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { RouteMap } from "./RouteMap";
import { SideView, hasPicture } from "./SideView";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, tens, whole } from "./words";

/** Old airlines in quiet colours, cheap ones in loud ones. */
const PAINTS: Record<Rival["kind"], Airline["paint"][]> = {
  large: [
    { base: "#f5f5f2", tail: "#1b2f5b", accent: "#c8a24a", belly: "#c5cad0" }, { base: "#f2f4f5", tail: "#7a1f2b", accent: "#b8bcc2", belly: "#c5c9cc" }, { base: "#f4f5f0", tail: "#1f5a43", accent: "#d8b45a", belly: "#c6ccc4" },
    { base: "#eef1f6", tail: "#4b3a78", accent: "#9fb4d8", belly: "#bfc5d2" }, { base: "#f6f3ec", tail: "#2b2f36", accent: "#c4532f", belly: "#cbc6ba" }
  ],
  cheap: [
    { base: "#fdf6e3", tail: "#f2a516", accent: "#1d5fa8", belly: "#e0d3b0" }, { base: "#f5fbf7", tail: "#2fa84f", accent: "#f5d33f", belly: "#c3d9ca" }, { base: "#fbf3f7", tail: "#d6247c", accent: "#45297a", belly: "#dcc6d1" },
    { base: "#f1fafd", tail: "#14a3c7", accent: "#ff7a3d", belly: "#bcd7df" }, { base: "#fdf3ee", tail: "#e8481f", accent: "#2b2b38", belly: "#dfcac0" }
  ]
};
/** The same for an airline every time it is looked at. */
const pickFor = <T,>(name: string, from: readonly T[], turn: number): T => from[Math.floor(chance(seedOf(name), 0, turn) * from.length)]!;
/** Cheap airlines fly single-aisle aircraft, large ones long ones too, metres. */
const LONG = 50;
function aircraftOf(state: State, { name, kind }: Rival): Model {
  const sold = soldNow(state);
  const pictured = sold.filter(({ id }) => hasPicture(id));
  const all = pictured.length ? pictured : sold;
  const fit = all.filter(({ length }) => (kind === "large" ? length >= LONG : length < LONG && length > 30));
  return pickFor(name, fit.length ? fit : all, 2);
}

type Way = "join" | "own";
/** One that is for sale, or was bought. */
interface Shown { rival: Rival; strong?: boolean; cost?: number; brings?: number; earns?: number; had?: Bought }
const peopleOf = (desk: Desk, state: State): number => state.routes.reduce((all, route) => all + resultOf(desk.home, state, route).passengers, 0);
const percent = (part: number): string => `${Math.round(part * 100)}%`;
/** The airline with this one as it says, or without it. */
const withOne = (state: State, name: string, one: Bought | null): State => ({ ...state, bought: [...state.bought.filter((each) => each.name !== name), ...(one ? [one] : [])] });
const joined = ({ name, paid }: Bought): Bought => ({ name, paid });

const Badge = ({ shown: { had, strong, rival } }: { shown: Shown }) => <em className={had ? "badge is-open" : "badge"}>{t(had ? (had.own ? "takeOver.stage.own" : "takeOver.stage.joined") : strong ? "takeOver.stage.strong" : `takeOver.stage.${rival.kind}`)}</em>;
const metOn = (state: State, name: string): State["routes"] => state.routes.filter(({ foe }) => foe?.rival === name);

/** The other airlines of the country: what each is, where it is in the way, and what it would bring in each of two ways. */
export function OtherAirlines({ desk }: { desk: Desk }) {
  const { founding, home, state } = desk;
  const rows = useMemo<Shown[]>(() => [
    ...state.bought.map((had) => ({ rival: rivalOf(home.country, had.name) ?? { name: had.name, kind: "cheap" as const }, had })),
    ...forSale(founding, home, state)
  ], [founding, home, state]);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = rows.find(({ rival }) => rival.name === picked) ?? rows[0];
  const totals = useMemo(() => {
    const none: State = { ...state, bought: [] };
    return state.bought.length ? { net: onceKnown(founding, home, state) - onceKnown(founding, home, none), worth: state.bought.reduce((all, { paid }) => all + KEEPS * paid, 0) } : { net: 0, worth: 0 };
  }, [founding, home, state]);
  const detail = useRef<HTMLDivElement>(null);
  const pick = (name: string): void => {
    setPicked(name);
    if (window.matchMedia("(max-width: 1250px)").matches) detail.current?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <dl className="lounge-sum">
        <div><Store aria-hidden /><dd>{t("takeOver.of", { count: state.bought.length, most: MOST_BOUGHT })}</dd><dt>{t("takeOver.have")}</dt></div>
        <div><Coins aria-hidden /><dd className={tone(totals.net)}>{gain(totals.net)}</dd><dt>{t("takeOver.netAll")}</dt></div>
        <div><HandCoins aria-hidden /><dd>{sum(ownIncome(state))}</dd><dt>{t("takeOver.ownAll")}</dt></div>
        <div><Landmark aria-hidden /><dd>{sum(totals.worth)}</dd><dt>{t("takeOver.worth")}</dt></div>
      </dl>
      <p className="hint">{t("takeOver.about", { count: MOST_BOUGHT })}</p>
      {!opened(state, "takeOver") && <Locked desk={desk} step="takeOver" />}
      <div className="lounge-page">
        <div className="lounge-cards">
          {rows.map((each) => {
            const { rival: { name, kind }, had, cost } = each;
            const met = metOn(state, name).length;
            return (
              <button key={name} type="button" className={`lounge-card partner-card airline-card${had ? " is-mine" : ""}`} aria-pressed={name === shown?.rival.name} onClick={() => pick(name)}>
                <span className="partner-sky"><SideView model={aircraftOf(state, each.rival)} paint={pickFor(name, PAINTS[kind], 1)} /></span>
                <span className="lounge-words"><span><b>{name}</b><small>{had ? t("takeOver.paid", { sum: sum(had.paid) }) : met ? t("takeOver.meets", { count: met }) : t("takeOver.meetsNot")}</small></span>
                  <span className="lounge-side"><Badge shown={each} />{cost !== undefined && <small>{sum(cost)}</small>}</span></span>
              </button>
            );
          })}
        </div>
        {shown && <div ref={detail} className="lounge-side-page"><Detail key={`${shown.rival.name} ${shown.had ? "mine" : ""}`} desk={desk} shown={shown} /></div>}
      </div>
    </>
  );
}

function Detail({ desk, shown }: { desk: Desk; shown: Shown }) {
  const { founding, home, state, act } = desk;
  const { rival, had, cost = 0, brings = 0, earns = 0 } = shown;
  const { name, kind } = rival;
  const [wish, setWish] = useState<Way>(earns > brings ? "own" : "join");
  const [asking, setAsking] = useState<"buy" | "join" | "sell" | null>(null);
  const way: Way = had ? (had.own ? "own" : "join") : wish;
  const met = useMemo(() => metOn(desk.state, name), [desk, name]);
  const no = useMemo(() => (had ? null : takeOver(founding, home, { ...state, cash: Infinity }, name).refused), [founding, home, state, name, had]);
  const now = useMemo(() => {
    const none = withOne(desk.state, name, null);
    const as = (one: Bought): number => onceKnown(desk.founding, desk.home, withOne(desk.state, name, one)) - onceKnown(desk.founding, desk.home, none);
    return { more: peopleOf(desk, withOne(desk.state, name, { name, paid: 0 })) - peopleOf(desk, none), ...(had ? { join: as(joined(had)), own: had.own ? as(had) : 0 } : null) };
  }, [desk, name, had]);
  const net = had ? now[way]! : way === "own" ? earns : brings;
  const better = had ? now.join! - now.own! : 0;
  const locked = !opened(state, "takeOver");
  const full = state.bought.length >= MOST_BOUGHT;
  const why = full ? t("takeOver.full", { count: MOST_BOUGHT }) : no ? t("takeOver.last") : state.cash < cost ? t("lounge.short", { sum: sum(cost - state.cash) }) : null;
  const join = had?.own ? joinCost(had) : 0;
  const answer = (): void => {
    if (asking === "buy") act({ do: "takeOver", rival: name, ...(way === "own" ? { own: true } : {}) });
    else if (asking) act({ do: "bought", name, then: asking });
    setAsking(null);
  };
  return (
    <section className="block lounge-detail partner-detail" aria-labelledby="airline-title">
      <header><div><h2 id="airline-title">{name}</h2><p><Plane aria-hidden />{t(shown.strong ? "takeOver.is.strong" : `takeOver.is.${kind}`)}</p></div>{had && <Badge shown={shown} />}</header>
      {met.length > 0 && <><RouteMap home={home} routes={met} /><p className="hint"><Swords aria-hidden className="in-words" /> {t("takeOver.fights", { cities: [...new Set(met.map(({ to }) => cityName(to)))].slice(0, 6).join(", ") })}</p></>}
      {!had && (
        <div className="kinds two" role="group" aria-label={t("takeOver.how")}>
          {(["join", "own"] as const).map((each) => <button key={each} type="button" aria-pressed={wish === each} onClick={() => { setWish(each); setAsking(null); }}><b>{t(`takeOver.way.${each}`)}</b><small><span className={tone(each === "own" ? earns : brings)}>{gain(each === "own" ? earns : brings)}</span> {t("routes.aMonth")}</small></button>)}
        </div>
      )}
      <p className="hint">{t(`takeOver.wayText.${way}`, { percent: percent(BOUGHT_DRAW[kind]) })}</p>
      <dl className="lounge-facts">
        {way === "join" && <div><UserPlus aria-hidden /><dt>{t("takeOver.more")}</dt><dd>+{tens(now.more)}</dd></div>}
        {had?.own && <div><HandCoins aria-hidden /><dt>{t("takeOver.pays")}</dt><dd>{sum(ownIncome({ ...state, bought: [had] }))}</dd></div>}
        {!had && <div><RouteIcon aria-hidden /><dt>{t("takeOver.leaves")}</dt><dd>{whole(met.length)}</dd></div>}
        <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("partner.net")}</dt><dd className={tone(net)}>{gain(net)}</dd></div>
        {!had && net > 0.01 && <div><CalendarClock aria-hidden /><dt>{t("takeOver.back")}</dt><dd>{t("takeOver.years", { count: Math.max(1, Math.round(cost / net / 12)) })}</dd></div>}
      </dl>
      {had && <p className="hint">{t("takeOver.also")}</p>}
      {!had && !asking && <div className="lounge-go"><button type="button" className="save" disabled={locked || why !== null} onClick={() => setAsking("buy")}><Store aria-hidden />{t("takeOver.buy", { sum: sum(cost) })}</button></div>}
      {!had && !locked && why && <p className="hint">{why}</p>}
      {had?.own && !asking && (
        <ul className="terminal-more">
          <li><ArrowUpFromLine aria-hidden /><div><b>{t("takeOver.join.title")}</b><small>{t("takeOver.join.would", { percent: percent(BOUGHT_DRAW[kind]) })}</small><small>{t(better >= 0 ? "partner.close.better" : "takeOver.join.worse")} <span className={tone(better)}>{gain(better)}</span> {t("routes.aMonth")}</small>
            {state.cash < join && <small className="down">{t("lounge.short", { sum: sum(join - state.cash) })}</small>}</div>
            <button type="button" className="plain bordered" disabled={state.cash < join} onClick={() => setAsking("join")}>{t("takeOver.join.start", { sum: sum(join) })}</button></li>
          <li><HandCoins aria-hidden /><div><b>{t("takeOver.sell.title")}</b><small>{t("takeOver.sell.would")}</small></div><button type="button" className="plain bordered" onClick={() => setAsking("sell")}>{t("takeOver.sell.start", { sum: sum(sellsFor(had)) })}</button></li>
        </ul>
      )}
      {asking && <div className="check warning" role="alert"><p>{t(asking === "buy" ? (way === "own" ? "takeOver.askOwn" : "takeOver.ask") : `takeOver.${asking}.ask`, { rival: name, sum: sum(asking === "buy" ? cost : asking === "join" ? join : sellsFor(had!)) })}</p><div className="go"><button type="button" className="plain bordered" onClick={() => setAsking(null)}>{t("ask.no")}</button><button type="button" className="save" onClick={answer}>{t(asking === "buy" ? "takeOver.yes" : `takeOver.${asking}.yes`)}</button></div></div>}
    </section>
  );
}
