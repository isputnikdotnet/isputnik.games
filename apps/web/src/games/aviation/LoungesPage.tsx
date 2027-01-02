import { useMemo, useRef, useState } from "react";
import { Armchair, ArrowUpFromLine, ChartNoAxesColumnIncreasing, Coins, Plane, Plus, Star, Users, X } from "lucide-react";
import { onceKnown, type State } from "@isputnik/games-engine/aviation/airline/game";
import { LOUNGES_MOST, costOfLounge, guestsAt, isLarge, isPremium, loungeIdeas, loungePoints, loungesMonthly, loungesOf, monthlyOfLounge, pointsOfLounge, seatsOf, upgradeCost } from "@isputnik/games-engine/aviation/airline/lounges";
import { basesOf } from "@isputnik/games-engine/aviation/airline/game";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, fixed, tens, whole } from "./words";
import bar from "./assets/lounge-bar.webp";
import premium0 from "./assets/lounge-premium-0.webp";
import premium1 from "./assets/lounge-premium-1.webp";
import standard0 from "./assets/lounge-standard-0.webp";
import standard1 from "./assets/lounge-standard-1.webp";

const STANDARD = [standard0, standard1];
const PREMIUM = [premium0, premium1];
/** A few cities without a lounge are shown beside those with one. */
const IDEAS = 4;
const title = (city: string): string => `${cityName(city)} (${placeOf(city)!.airport})`;
const without = (cities: string[], city: string): string[] => cities.filter((each) => each !== city);
type Filter = "all" | "open" | "ideas";

/** The airline's lounges as pictures, and beside them the one that is chosen: what it costs, brings and holds. */
export function Lounges({ desk }: { desk: Desk }) {
  const { founding, home, state } = desk;
  const mine = loungesOf(state);
  const ideas = useMemo(() => {
    const { lounges } = state;
    return [...[home.id, ...basesOf(state)].filter((city) => !lounges.includes(city)).map((city) => ({ city, guests: guestsAt(home, state, city) })), ...loungeIdeas(home, state)];
  }, [home, state]);
  const [picked, setPicked] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const known = (city: string | null): city is string => city !== null && (mine.includes(city) || ideas.some((each) => each.city === city));
  const city = known(picked) ? picked : (mine[0] ?? ideas[0]!.city);
  // The one that was picked from the long list is shown as well.
  const few = ideas.slice(0, IDEAS);
  const shown = [...few, ...ideas.filter((each) => each.city === city && !few.includes(each))].map((each) => each.city);
  const cards = [...(filter === "ideas" ? [] : mine), ...(filter === "open" ? [] : shown)];
  const totals = useMemo(() => {
    const all = loungesOf(state).map((each) => { const guests = guestsAt(home, state, each); return { guests, ...seatsOf(guests, isPremium(state, each)) }; });
    return { guests: all.reduce((all, { guests }) => all + guests, 0), seats: all.reduce((all, { seats }) => all + seats, 0), net: all.length ? onceKnown(founding, home, state) - onceKnown(founding, home, { ...state, lounges: [], outposts: [], premium: [] }) : 0 };
  }, [founding, home, state]);
  const detail = useRef<HTMLDivElement>(null);
  const pick = (next: string): void => {
    setPicked(next);
    setAdding(false);
    // On a narrow screen the details are above the pictures, out of sight.
    if (window.matchMedia("(max-width: 1250px)").matches) detail.current?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <dl className="lounge-sum">
        <div><Armchair aria-hidden /><dd>{whole(mine.length)}</dd><dt>{t("lounge.nowOpen")}</dt></div>
        <div><Users aria-hidden /><dd>{whole(totals.seats)}</dd><dt>{t("lounge.seatsAll")}</dt></div>
        <div><Star aria-hidden /><dd>+{whole(loungePoints(state))}</dd><dt>{t("lounge.reputation", { most: LOUNGES_MOST })}</dt></div>
        <div><Coins aria-hidden /><dd className={tone(totals.net)}>{gain(totals.net)}</dd><dt>{t("lounge.netAll", { sum: sum(loungesMonthly(home, state)) })}</dt></div>
      </dl>
      <p className="hint">{t("lounge.about")}</p>
      {!opened(state, "lounge") && <Locked desk={desk} step="lounge" />}
      <div className="lounge-page">
        <div>
          <div className="lounge-tools">
            <div role="group" aria-label={t("tab.lounges")}>{(["all", "open", "ideas"] as const).map((each) => <button key={each} type="button" aria-pressed={filter === each} onClick={() => setFilter(each)}>{each === "all" ? t("lounge.all") : `${t(`lounge.filter.${each}`)} (${whole(each === "open" ? mine.length : ideas.length)})`}</button>)}</div>
            <button type="button" className="lounge-add" aria-expanded={adding} disabled={!ideas.length} onClick={() => setAdding(!adding)}><Plus aria-hidden />{t("lounge.add")}</button>
          </div>
          {adding && (
            <section className="block lounge-pick" aria-label={t("lounge.where")}>
              <header><h2>{t("lounge.where")}</h2><button type="button" className="plain square" aria-label={t("menu.closeList")} onClick={() => setAdding(false)}><X aria-hidden /></button></header>
              <ul>{ideas.map(({ city: each, guests }) => <li key={each}><button type="button" onClick={() => pick(each)}><Plane aria-hidden /><span>{title(each)}</span><small>{t("lounge.guests", { guests: tens(guests) })}</small></button></li>)}</ul>
            </section>
          )}
          {cards.length === 0 && <p className="hint">{t("lounge.none")}</p>}
          <div className="lounge-cards">{cards.map((each) => <Card key={each} desk={desk} city={each} at={mine.includes(each) ? mine.indexOf(each) : shown.indexOf(each) + mine.length} chosen={each === city} onPick={() => pick(each)} />)}</div>
        </div>
        <div ref={detail} className="lounge-side-page"><Detail key={city} desk={desk} city={city} at={mine.includes(city) ? mine.indexOf(city) : shown.indexOf(city) + mine.length} /></div>
      </div>
    </>
  );
}

const Badge = ({ open }: { open: boolean }) => <em className={open ? "badge is-open" : "badge"}>{t(open ? "lounge.working" : "lounge.notBuilt")}</em>;
const kindOf = (open: boolean, premium: boolean): string => (open ? t(premium ? "lounge.premium" : "lounge.standard") : t("lounge.idea"));

function Card({ desk: { home, state }, city, at, chosen, onPick }: { desk: Desk; city: string; at: number; chosen: boolean; onPick: () => void }) {
  const open = loungesOf(state).includes(city);
  const premium = isPremium(state, city);
  const guests = guestsAt(home, state, city);
  return (
    <button type="button" className={open ? "lounge-card" : "lounge-card is-idea"} aria-pressed={chosen} onClick={onPick}>
      <img src={(premium ? PREMIUM : STANDARD)[at % 2]} alt="" width={800} height={470} loading="lazy" />
      <span className="lounge-words"><Plane aria-hidden /><span><b>{title(city)}</b><small>{kindOf(open, premium)}</small></span>
        <span className="lounge-side"><Badge open={open} /><small>{open ? <><Armchair aria-hidden />{t("lounge.seats", { count: seatsOf(guests, premium).seats })}</> : <><Users aria-hidden />{t("lounge.guests", { guests: tens(guests) })}</>}</small></span></span>
    </button>
  );
}

function Detail({ desk, city, at }: { desk: Desk; city: string; at: number }) {
  const { founding, home, state, act } = desk;
  const [wish, setWish] = useState(false);
  const [closing, setClosing] = useState(false);
  const open = loungesOf(state).includes(city);
  const has = isPremium(state, city);
  // Of a lounge that is not built yet the player chooses the kind.
  const premium = open ? has : wish;
  const large = isLarge(home, state, city);
  const guests = guestsAt(home, state, city);
  const { seats, used } = seatsOf(guests, premium);
  const brings = useMemo(() => {
    const bare: State = { ...state, lounges: without(state.lounges, city), outposts: without(state.outposts, city), premium: without(state.premium, city) };
    const place = isLarge(home, state, city) ? { lounges: [...bare.lounges, city] } : { outposts: [...bare.outposts, city] };
    const none = onceKnown(founding, home, bare);
    return { standard: onceKnown(founding, home, { ...bare, ...place }) - none, premium: onceKnown(founding, home, { ...bare, ...place, premium: [...bare.premium, city] }) - none };
  }, [founding, home, state, city]);
  const net = premium ? brings.premium : brings.standard;
  const better = brings.premium - brings.standard;
  const cost = open ? upgradeCost(home, state, city) : costOfLounge(home, state, city, premium);
  const may = opened(state, "lounge") && state.cash >= cost;
  return (
    <section className="block lounge-detail" aria-labelledby="lounge-title">
      <header><div><h2 id="lounge-title">{title(city)}</h2><p>{kindOf(open, has)}{large ? ` · ${t("lounge.large")}` : ` · ${t("lounge.small")}`}</p></div><Badge open={open} /></header>
      <img src={premium ? bar : STANDARD[at % 2]} alt="" width={980} height={370} />
      {!open && <div className="kinds two" role="group" aria-label={t("lounge.kind")}>{[false, true].map((each) => <button key={String(each)} type="button" aria-pressed={wish === each} onClick={() => setWish(each)}><b>{t(each ? "lounge.premium" : "lounge.standard")}</b><small>{sum(costOfLounge(home, state, city, each))}</small></button>)}</div>}
      <dl className="lounge-facts">
        <div><Coins aria-hidden /><dt>{t("lounge.monthly")}</dt><dd>{sum(monthlyOfLounge(home, state, city, premium))}</dd></div>
        <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("lounge.net")}</dt><dd className={tone(net)}>{gain(net)}</dd></div>
        <div><Star aria-hidden /><dt>{t("tab.name")}</dt><dd>+{fixed(pointsOfLounge(large, premium), 0)}</dd></div>
        <div><Armchair aria-hidden /><dt>{t("lounge.capacity")}</dt><dd>{t("lounge.seats", { count: seats })}</dd></div>
        <div><Users aria-hidden /><dt>{t("lounge.guestsMonth")}</dt><dd>{tens(guests)}</dd></div>
        <div className="use-row"><dt>{t("lounge.used")}</dt><dd>{Math.round(used * 100)}%</dd><span className="use" aria-hidden><i style={{ width: `${used * 100}%` }} /></span></div>
      </dl>
      <p className="hint">{open && guests < 1 ? t("lounge.noFlights") : t("lounge.netHint")}</p>
      <div className="lounge-go">
        {!open && <button type="button" className="save" disabled={!may} onClick={() => act({ do: "lounge", city, open: true, ...(wish ? { premium: true } : {}) })}><Plus aria-hidden />{t("lounge.build", { sum: sum(cost) })}</button>}
        {open && !has && <button type="button" className="save" disabled={!may} onClick={() => act({ do: "lounge", city, open: true, premium: true })}><ArrowUpFromLine aria-hidden />{t("lounge.upgrade", { sum: sum(cost) })}</button>}
        {open && !closing && <button type="button" className="plain bordered" onClick={() => setClosing(true)}>{t("lounge.close")}</button>}
      </div>
      {open && !has && <p className="hint">{t("lounge.better")} <b className={tone(better)}>{gain(better)}</b> {t("routes.aMonth")}</p>}
      {opened(state, "lounge") && state.cash < cost && !has && <p className="hint">{t("lounge.short", { sum: sum(cost - state.cash) })}</p>}
      {closing && <div className="check warning"><p>{t("lounge.sure")}</p><div className="go"><button type="button" className="plain bordered" onClick={() => setClosing(false)}>{t("lounge.keep")}</button><button type="button" className="save" onClick={() => { setClosing(false); act({ do: "lounge", city, open: false }); }}>{t("lounge.close")}</button></div></div>}
    </section>
  );
}
