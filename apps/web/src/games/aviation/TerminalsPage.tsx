import { useEffect, useMemo, useState } from "react";
import { ArrowUpFromLine, Building, CalendarClock, ChartNoAxesColumnIncreasing, Coins, Hammer, PlaneLanding, PlaneTakeoff, ShoppingBag, UserPlus, Users } from "lucide-react";
import { basesOf, onceKnown } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { PLACES, placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import { GROW_MONTHS, TERMINALS, builtOf, flightsAt, growCost, grownOf, passingAt, shopsCost, shopsIncome, shopsTake, sizeOfTerminal, terminalCost, type Size, type Terminal } from "@isputnik/games-engine/aviation/airline/terminals";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { dateOf, gain, sum, tone } from "./airline-money";
import type { TerminalShot } from "./scene/terminal";
import { t } from "./text";
import { cityName, tens, whole } from "./words";

const title = (city: string): string => `${cityName(city)} (${placeOf(city)!.airport})`;
const percent = (part: number): string => `${Math.round(part * 100)}%`;
/** Weeks in a month: flights are planned by the week. */
const WEEKS = 52 / 12;

/** The aircraft an airline has most of stand at its gates. */
function parked({ state }: Desk): Design[] {
  const counts = new Map<string, number>();
  for (const { model, owned, rented } of state.fleet) if (owned + rented > 0) counts.set(model, owned + rented);
  const most = [...counts].sort(([, one], [, two]) => two - one).slice(0, 2).map(([model]) => modelOf(model).design);
  return most.length ? most : [TEMPLATES.narrow];
}
/** What a city's picture shows; `wish` is the size that is looked at before it is built. */
function shotOf(desk: Desk, city: string, wish: Size): TerminalShot {
  const { name, paint, state } = desk;
  const had = state.terminals.find((each) => each.city === city);
  const part = (small: boolean | undefined): 0.5 | 1 => (small ? 0.5 : 1);
  const { tail, accent, base, belly } = paint;
  const about = { name, paint: { tail, accent, base, belly }, designs: parked(desk), place: PLACES.findIndex(({ id }) => id === city) % 3 };
  // Before it is built, the picture shows what it would be.
  if (!had) return { ...about, open: part(wish === "small"), built: null, wide: part(wish === "small") };
  if (had.ready > state.month) return { ...about, open: 0, built: builtOf(state, had), wide: part(had.small) };
  return { ...about, open: part(had.small), built: had.grows === undefined ? null : grownOf(state, had), wide: had.grows === undefined ? part(had.small) : 1 };
}

/** The terminal itself, as it stands this month. The picture before stays until the new one is ready. */
function Photo({ shot, about }: { shot: TerminalShot; about: string }) {
  const words = JSON.stringify(shot);
  const [picture, setPicture] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    let timer = 0;
    // The 3D part is large and comes only when somebody looks.
    void import("./scene/terminal").then(({ terminalPicture }) => {
      if (gone) return;
      timer = window.setTimeout(() => {
        try { setPicture(terminalPicture(JSON.parse(words) as TerminalShot)); setFailed(false); }
        catch (error) { console.error(error); setFailed(true); }
      }, 30);
    }).catch((error: unknown) => { console.error(error); if (!gone) setFailed(true); });
    return () => { gone = true; window.clearTimeout(timer); };
  }, [words]);
  return <span className="terminal-photo" aria-busy={!picture && !failed}>{picture ? <img src={picture} alt={about} width={1280} height={720} /> : failed && <small>{t("studio.preview.unavailable")}</small>}</span>;
}

type Stage = "none" | "building" | "open" | "growing";
const stageOf = (month: number, had: Terminal | undefined): Stage => (!had ? "none" : had.ready > month ? "building" : had.grows !== undefined ? "growing" : "open");
const Badge = ({ stage }: { stage: Stage }) => <em className={stage === "none" ? "badge" : stage === "building" ? "badge is-busy" : "badge is-open"}>{t(`terminal.stage.${stage}`)}</em>;
/** How far the builders are, and when they are done. */
function Work({ share, until, words }: { share: number; until: number; words: string }) {
  return <div className="terminal-work"><span><Hammer aria-hidden />{words}</span><b>{dateOf(until)}</b><span className="use" role="progressbar" aria-label={words} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><i style={{ width: percent(share) }} /></span></div>;
}

/** The airline's own terminals: a picture of each as it stands, and what it costs, brings and could become. */
export function Terminals({ desk }: { desk: Desk }) {
  const { founding, home, state } = desk;
  const cities = [home.id, ...basesOf(state)];
  const [picked, setPicked] = useState<string | null>(null);
  const city = picked && cities.includes(picked) ? picked : home.id;
  const open = state.terminals.filter(({ ready }) => ready <= state.month);
  const net = useMemo(() => { const standing = state.terminals.some(({ ready }) => ready <= state.month); return standing ? onceKnown(founding, home, state) - onceKnown(founding, home, { ...state, terminals: [] }) : 0; }, [founding, home, state]);
  const people = open.reduce((all, each) => all + passingAt(home, state, each.city), 0);
  return (
    <>
      <dl className="lounge-sum">
        <div><Building aria-hidden /><dd>{whole(open.length)}</dd><dt>{t("terminal.nowOpen")}</dt></div>
        <div><Users aria-hidden /><dd>{tens(people)}</dd><dt>{t("terminal.people")}</dt></div>
        <div><ShoppingBag aria-hidden /><dd>{sum(shopsIncome(home, state))}</dd><dt>{t("terminal.shopsAll")}</dt></div>
        <div><Coins aria-hidden /><dd className={tone(net)}>{gain(net)}</dd><dt>{t("terminal.netAll")}</dt></div>
      </dl>
      <p className="hint">{t("terminal.about")}</p>
      {!opened(state, "terminal") && <Locked desk={desk} step="terminal" />}
      {cities.length > 1 && (
        <div className="terminal-cities" role="group" aria-label={t("terminal.where")}>
          {cities.map((each) => <button key={each} type="button" aria-pressed={each === city} onClick={() => setPicked(each)}><PlaneTakeoff aria-hidden /><b>{title(each)}</b><Badge stage={stageOf(state.month, state.terminals.find((one) => one.city === each))} /></button>)}
        </div>
      )}
      <Place key={city} desk={desk} city={city} />
      {cities.length === 1 && <p className="hint">{t("terminal.more", { city: cityName(home.id) })}</p>}
    </>
  );
}

function Place({ desk, city }: { desk: Desk; city: string }) {
  const { founding, home, state, act } = desk;
  const [wish, setWish] = useState<Size>("small");
  const had = state.terminals.find((each) => each.city === city);
  const stage = stageOf(state.month, had);
  const size = had ? sizeOfTerminal(had) : wish;
  const { draw, saves, months } = TERMINALS[size];
  const brings = useMemo(() => {
    const others = state.terminals.filter((each) => each.city !== city);
    const as = (terminal: Partial<Terminal> | null): number => onceKnown(founding, home, { ...state, terminals: terminal ? [...others, { city, ready: 0, paid: 0, ...terminal }] : others });
    const none = as(null);
    const shops = state.terminals.find((each) => each.city === city)?.shops ? { shops: true as const } : {};
    return { small: as({ small: true, ...shops }) - none, large: as(shops) - none };
  }, [founding, home, state, city]);
  const net = brings[size];
  const better = brings.large - brings.small;
  const people = passingAt(home, state, city);
  const cost = terminalCost(state, size);
  const may = opened(state, "terminal");
  const short = (price: number) => state.cash < price && <small className="down">{t("lounge.short", { sum: sum(price - state.cash) })}</small>;
  const years = (price: number, more: number): string => (more > 0.01 ? t("office.uses.years", { count: Math.max(1, Math.round(price / more / 12)) }) : t("terminal.never"));
  // While the other half is built, shops are made for the large one.
  const shopSize: Size = stage === "growing" ? "large" : size;
  const shopPrice = shopsCost(state, shopSize);
  const takes = shopsTake(home, state, city, had?.shops ? size : shopSize);
  const growPrice = growCost(state, had ?? {});
  return (
    <div className="terminal-page">
      <div className="terminal-view">
        <Photo shot={shotOf(desk, city, wish)} about={t(`terminal.seen.${stage}`, { city: cityName(city) })} />
        {stage === "none" && <p className="terminal-plan">{t("terminal.plan")}</p>}
        {stage === "building" && <Work share={builtOf(state, had!)} until={had!.ready} words={t("terminal.opens")} />}
        {stage === "growing" && <Work share={grownOf(state, had!)} until={had!.grows!} words={t("terminal.larger")} />}
      </div>
      <section className="block lounge-detail" aria-labelledby="terminal-title">
        <header><div><h2 id="terminal-title">{title(city)}</h2><p>{had ? t(`terminal.${size}`) : t("terminal.idea")}</p></div><Badge stage={stage} /></header>
        {!had && <div className="kinds two" role="group" aria-label={t("terminal.size")}>{(["small", "large"] as const).map((each) => <button key={each} type="button" aria-pressed={wish === each} onClick={() => setWish(each)}><b>{t(`terminal.${each}`)}</b><small>{sum(terminalCost(state, each))}</small></button>)}</div>}
        <dl className="lounge-facts">
          {!had && <div><CalendarClock aria-hidden /><dt>{t("terminal.takes")}</dt><dd>{t("terminal.months", { count: months })}</dd></div>}
          <div><UserPlus aria-hidden /><dt>{t("terminal.draw")}</dt><dd>+{percent(draw)}</dd></div>
          <div><PlaneLanding aria-hidden /><dt>{t("terminal.landing")}</dt><dd>−{percent(saves)}</dd></div>
          <div><PlaneTakeoff aria-hidden /><dt>{t("terminal.flights")}</dt><dd>{whole(flightsAt(home, state, city) * WEEKS)}</dd></div>
          <div><Users aria-hidden /><dt>{t("terminal.passing")}</dt><dd>{tens(people)}</dd></div>
          <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("terminal.net")}</dt><dd className={tone(net)}>{gain(net)}</dd></div>
        </dl>
        {people < 1 ? <p className="hint">{t("terminal.noFlights")}</p> : !had && <p className="hint">{years(cost, net)}</p>}
        {!had && <div className="lounge-go"><button type="button" className="save" disabled={!may || state.cash < cost} onClick={() => act({ do: "terminal", city, ...(wish === "small" ? { small: true } : {}) })}><Hammer aria-hidden />{t("terminal.build", { sum: sum(cost) })}</button></div>}
        {!had && may && short(cost)}
        {had && stage !== "building" && (
          <ul className="terminal-more">
            <li>
              <ShoppingBag aria-hidden /><div><b>{t("terminal.shops.title")}</b><small>{had.shops ? t("terminal.shops.open", { sum: sum(takes) }) : `${t("terminal.shops.would", { sum: sum(takes) })} ${years(shopPrice, takes)}`}</small>{!had.shops && short(shopPrice)}</div>
              {had.shops ? <em className="badge is-open">{t("terminal.shops.badge")}</em> : <button type="button" className="plain bordered" disabled={state.cash < shopPrice} onClick={() => act({ do: "terminal", city, add: "shops" })}>{t("terminal.shops.add", { sum: sum(shopPrice) })}</button>}
            </li>
            {had.small && (
              <li>
                <ArrowUpFromLine aria-hidden /><div><b>{t("terminal.grow.title")}</b><small>{stage === "growing" ? t("terminal.grow.now", { date: dateOf(had.grows!) }) : `${t("terminal.grow.would", { count: GROW_MONTHS, sum: gain(better) })} ${years(growPrice, better)}`}</small>{stage === "open" && short(growPrice)}</div>
                {stage === "open" && <button type="button" className="plain bordered" disabled={state.cash < growPrice} onClick={() => act({ do: "terminal", city, add: "large" })}>{t("terminal.grow.add", { sum: sum(growPrice) })}</button>}
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
