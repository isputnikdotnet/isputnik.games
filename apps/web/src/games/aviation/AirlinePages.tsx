import { useMemo, useState, type ReactNode } from "react";
import { Check, GraduationCap, HeartHandshake, Plane, type LucideIcon } from "lucide-react";
import { BRAND_BEST, LEVELS, LOUNGE_POINTS, MOST_PARTNERS, PARTNERS, PARTNER_COST, PARTNER_MONTHLY, PARTNER_NAME, PARTNER_ROUTES, ZONES, pointsOf, styleCost, type StyleKind, type Zone } from "@isputnik/games-engine/aviation/airline/brand";
import { BOUGHT_DRAW, MOST_BOUGHT, TERMINAL_DRAW, TERMINAL_MONTHS, TERMINAL_SAVES, terminalAt, terminalCost } from "@isputnik/games-engine/aviation/airline/grand";
import { basesOf, forSale, loungeCost, loungeMonthly, onceKnown, ownersBack, partnerBar, resultOf, sizeOf, takeOver, type State } from "@isputnik/games-engine/aviation/airline/game";
import { NO_STRIKES, OWNERS_PART, OWNERS_PAY, OWNERS_YEARS, OWNER_LEVELS, SCHOOLS, SCHOOL_MONTHS, SCHOOL_POINTS, SCHOOL_SAVES, SERVED_YEARS, TAKEN_BACK, modest, noStrikes, ownedPart, ownersPoints, schoolCost, schoolMonthly, schoolOpen, type SchoolKind } from "@isputnik/games-engine/aviation/airline/staff";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import { SOUR_MONTHS } from "@isputnik/games-engine/aviation/airline/events";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { dateFirst, gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, fixed } from "./words";

// The pages under "Airline": what the airline is, and what it does for its people and its name.

/** What a month brings in the end if something were different. */
const onceWith = ({ founding, home, state }: Desk, change: Partial<State>): number => onceKnown(founding, home, { ...state, ...change });
const Points = ({ count }: { count: number }) => <b className={tone(count)}>{t("name.points", { points: `${count < 0 ? "−" : "+"}${fixed(Math.abs(count), count % 1 ? 1 : 0)}` })}</b>;
const Brings = ({ worth, now }: { worth: number; now?: boolean }) => <>{t(now ? "terminal.brings" : "name.wouldBring")} <b className={tone(worth)}>{gain(worth)}</b> {t("routes.aMonth")}</>;

/** One thing the airline does for its name, in three steps. */
function StyleCard({ desk, kind }: { desk: Desk; kind: StyleKind }) {
  const { state, act } = desk;
  const brings = useMemo(() => { const by = LEVELS.map((level) => onceWith(desk, { style: { ...desk.state.style, [kind]: level } })); return by.map((each) => each - by[0]!); }, [desk, kind]);
  const size = sizeOf(state);
  return (
    <section className="card name" aria-labelledby={`name-${kind}`}>
      <h2 id={`name-${kind}`}>{t(`name.${kind}.title`)}</h2>
      <div className="kinds" role="group" aria-labelledby={`name-${kind}`}>
        {LEVELS.map((level) => <button key={level} type="button" aria-pressed={state.style[kind] === level} disabled={level === BRAND_BEST && state.style[kind] !== level && !opened(state, "best")} onClick={() => { if (state.style[kind] !== level) act({ do: "style", kind, level }); }}>{t(`name.${kind}.${level}`)}</button>)}
      </div>
      <p className="hint">{t(`name.${kind}.about${state.style[kind] as 0 | 1 | 2}`)}</p>
      <dl className="levels">
        {LEVELS.slice(1).map((level) => <div key={level}><dt>{t(`name.${kind}.${level}`)}<small>{t("name.points", { points: `+${pointsOf(kind, level)}` })}</small></dt><dd>{t("name.costs", { sum: sum(styleCost(kind, level, size)) })}</dd><dd className={tone(brings[level]!)}>{gain(brings[level]!)}</dd></div>)}
      </dl>
      {!opened(state, "best") && state.style[kind] < BRAND_BEST && <Locked desk={desk} step="best" />}
    </section>
  );
}
const Styles = ({ desk, kinds }: { desk: Desk; kinds: readonly StyleKind[] }) => <><p className="hint">{t("name.brings")}</p><div className="works">{kinds.map((kind) => <StyleCard key={kind} desk={desk} kind={kind} />)}</div></>;

export const Crews = ({ desk }: { desk: Desk }) => <Styles desk={desk} kinds={["uniform", "looks", "service"]} />;
export const Adverts = ({ desk }: { desk: Desk }) => <Styles desk={desk} kinds={["adverts"]} />;

const SCHOOL_ICONS: Record<SchoolKind, LucideIcon> = { pilots: Plane, cabin: GraduationCap };
export function Schools({ desk }: { desk: Desk }) {
  const { state } = desk;
  return (
    <>
      <p className="hint">{t("school.about")}</p>
      {!opened(state, "schools") && <Locked desk={desk} step="schools" />}
      <div className="works">{SCHOOLS.map((kind) => <SchoolCard key={kind} desk={desk} kind={kind} />)}</div>
    </>
  );
}
function SchoolCard({ desk, kind }: { desk: Desk; kind: SchoolKind }) {
  const { state, act } = desk;
  const [closing, setClosing] = useState(false);
  const worth = useMemo(() => { const others = desk.state.schools.filter((each) => each.kind !== kind); return onceWith(desk, { schools: [...others, { kind, ready: 0 }] }) - onceWith(desk, { schools: others }); }, [desk, kind]);
  const had = state.schools.find((each) => each.kind === kind);
  const open = schoolOpen(state, kind);
  const cost = schoolCost(state, kind);
  const Icon = SCHOOL_ICONS[kind];
  return (
    <section className="card name school" aria-labelledby={`school-${kind}`}>
      <h2 id={`school-${kind}`}><Icon aria-hidden />{t(`school.${kind}.title`)}</h2>
      <p className="hint">{t(`school.${kind}.text`)}</p>
      <ul className="gives">
        <Given>{t("school.saves", { percent: Math.round(SCHOOL_SAVES[kind] * 100) })}</Given>
        {kind === "pilots" && <Given>{t("school.weather")}</Given>}
        <Given>{t("school.name")} <Points count={SCHOOL_POINTS[kind]} /></Given>
      </ul>
      {had && !open && <p className="hint">{t("school.building", { date: dateFirst(had.ready) })}</p>}
      <p className="hint">{t("lounge.costs", { sum: sum(schoolMonthly(kind, sizeOf(state))) })} <Brings worth={worth} now={open} /></p>
      {closing ? <><p>{t("school.sure")}</p><div className="go"><button type="button" className="plain" onClick={() => setClosing(false)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "school", kind, open: false }); setClosing(false); }}>{t("school.close")}</button></div></>
        : <div className="go">{had ? <button type="button" className="plain bordered" onClick={() => setClosing(true)}>{t("school.close")}</button>
          : <button type="button" className="save" disabled={!opened(state, "schools") || state.cash < cost} onClick={() => act({ do: "school", kind, open: true })}>{t("school.build", { sum: sum(cost), count: SCHOOL_MONTHS[kind] })}</button>}</div>}
    </section>
  );
}
const Given = ({ met = true, children }: { met?: boolean; children: ReactNode }) => <li className={met ? "is-met" : undefined}><Check aria-hidden /><span>{children}</span></li>;

const LEVEL_IDS = [0, ...OWNER_LEVELS] as const;
const percentOf = (part: number): string => { const percent = Math.round(part * 1000) / 10; return fixed(percent, percent % 1 ? 1 : 0); };
/** A part of the company for its crews. */
export function Shares({ desk }: { desk: Desk }) {
  const { home, state, act } = desk;
  const [asking, setAsking] = useState<0 | 1 | null>(null);
  const level = state.owners?.level ?? 0;
  const part = ownedPart(state);
  const pay = useMemo(() => state.routes.reduce((all, route) => all + resultOf(home, state, route).crew, 0) / 1e6, [home, state]);
  const brings = useMemo(() => { const none = onceWith(desk, { owners: null }); return LEVEL_IDS.map((each) => (each ? onceWith(desk, { owners: { level: each, part: 0 } }) - none : 0)); }, [desk]);
  const locked = !opened(state, "owners");
  const choose = (next: 0 | 1 | 2): void => {
    if (next === level) return;
    // Taking shares back costs money: that is asked first.
    if (next < level && (next === 0 || ownersBack(state, home.country, next) > 0)) setAsking(next as 0 | 1); else { act({ do: "owners", level: next }); setAsking(null); }
  };
  const back = asking === null ? 0 : ownersBack(state, home.country, asking);
  const most = level ? OWNERS_PART[level] : 0;
  const now = ownersPoints(state);
  return (
    <>
      <p className="hint">{t("shares.about", { count: SERVED_YEARS })}</p>
      {locked && !level && <Locked desk={desk} step="owners" />}
      <div className="options three share-levels" role="group" aria-label={t("tab.shares")}>
        {LEVEL_IDS.map((each) => (
          <button key={each} type="button" aria-pressed={level === each} disabled={locked && each > level} onClick={() => choose(each)}>
            <b>{t(`shares.level.${each}`)}</b>
            {each ? <><span>{t("shares.upTo", { percent: percentOf(OWNERS_PART[each]), count: OWNERS_YEARS })}</span><span>{t("shares.pays", { sum: sum(pay * OWNERS_PAY[each]) })}</span><span>{t("shares.brings")} <b className={tone(brings[each]!)}>{gain(brings[each]!)}</b> {t("routes.aMonth")}</span><span>{t(OWNERS_PART[each] >= NO_STRIKES ? "shares.endsStrikes" : "shares.someStrikes")}</span></> : <span>{t("shares.noneText")}</span>}
          </button>
        ))}
      </div>
      {asking !== null && (
        <section className="check warning" role="alert">
          <p><b>{t(asking ? "shares.lessAsk" : "shares.stopAsk")}</b></p>
          <p className="hint">{t("shares.buyBack", { sum: sum(back) })} {asking === 0 && t("shares.stopText", { count: SOUR_MONTHS, points: TAKEN_BACK })}</p>
          <div className="go"><button type="button" className="plain" onClick={() => setAsking(null)}>{t("ask.no")}</button><button type="button" className="save" disabled={back > state.cash} onClick={() => { act({ do: "owners", level: asking }); setAsking(null); }}>{t(asking ? "shares.less" : "shares.stop")}</button></div>
        </section>
      )}
      <section className="card name school" aria-labelledby="shares-now">
        <h2 id="shares-now"><HeartHandshake aria-hidden />{t("shares.now", { percent: percentOf(part) })}</h2>
        {level > 0 && part < most && <><div className="use" aria-hidden><i style={{ width: `${(part / most) * 100}%` }} /></div><p className="hint">{t("shares.growing", { percent: percentOf(most) })}</p></>}
        <ul className="gives">
          <Given met={part > 0}>{t("shares.better")} {now > 0 && <Points count={Math.round(now * 10) / 10} />}</Given>
          <Given met={modest(state)}>{t("shares.modest", { percent: percentOf(OWNERS_PART[1]) })}</Given>
          <Given met={noStrikes(state)}>{t("shares.noStrikes", { percent: percentOf(NO_STRIKES) })}</Given>
        </ul>
        <p className="hint">{t("shares.yours")}</p>
      </section>
    </>
  );
}

export function Lounges({ desk }: { desk: Desk }) {
  const { home, state, act } = desk;
  const cities = useMemo(() => { const { lounges } = desk.state; return [desk.home.id, ...basesOf(desk.state)].map((city) => { const others = lounges.filter((each) => each !== city); return { city, worth: onceWith(desk, { lounges: [...others, city] }) - onceWith(desk, { lounges: others }) }; }); }, [desk]);
  return (
    <>
      <p className="hint">{t("lounge.about")} {t("lounge.points", { points: LOUNGE_POINTS })}</p>
      {!opened(state, "lounge") && <Locked desk={desk} step="lounge" />}
      <div className="works">
        {cities.map(({ city, worth }) => {
          const open = state.lounges.includes(city);
          return (
            <section key={city} className="card name">
              <h2>{t(open ? "lounge.open" : "lounge.at", { city: cityName(city) })}</h2>
              <p className="hint">{t("lounge.costs", { sum: sum(loungeMonthly(state, city)) })} <Brings worth={worth} /></p>
              <div className="go">{open
                ? <button type="button" className="plain bordered" onClick={() => act({ do: "lounge", city, open: false })}>{t("lounge.close")}</button>
                : <button type="button" className="save" disabled={!opened(state, "lounge") || state.cash < loungeCost(state, city)} onClick={() => act({ do: "lounge", city, open: true })}>{t("lounge.build", { sum: sum(loungeCost(state, city)) })}</button>}</div>
            </section>
          );
        })}
      </div>
      {cities.length === 1 && <MoreCities home={home.id} />}
    </>
  );
}
/** More cities come with a base. */
const MoreCities = ({ home }: { home: string }) => <p className="hint">{t("lounge.more", { city: cityName(home) })}</p>;

export function Terminals({ desk }: { desk: Desk }) {
  const { home, state, act } = desk;
  const cities = useMemo(() => { const { terminals } = desk.state; return [desk.home.id, ...basesOf(desk.state)].map((city) => { const others = terminals.filter((each) => each.city !== city); return { city, worth: onceWith(desk, { terminals: [...others, { city, ready: 0, paid: 0 }] }) - onceWith(desk, { terminals: others }) }; }); }, [desk]);
  return (
    <>
      <p className="hint">{t("terminal.about", { percent: Math.round(TERMINAL_DRAW * 100), saves: Math.round(TERMINAL_SAVES * 100), count: TERMINAL_MONTHS })}</p>
      {!opened(state, "terminal") && <Locked desk={desk} step="terminal" />}
      <div className="works">
        {cities.map(({ city, worth }) => {
          const had = state.terminals.find((each) => each.city === city);
          const open = terminalAt(state, city);
          return (
            <section key={city} className="card name">
              <h2>{t(open ? "terminal.yours" : "terminal.at", { city: cityName(city) })}</h2>
              {had && !open && <p className="hint">{t("terminal.building", { city: cityName(city), date: dateFirst(had.ready) })}</p>}
              <p className="hint"><Brings worth={worth} now={open} /></p>
              {!had && <div className="go"><button type="button" className="save" disabled={!opened(state, "terminal") || state.cash < terminalCost(state)} onClick={() => act({ do: "terminal", city })}>{t("terminal.build", { sum: sum(terminalCost(state)) })}</button></div>}
            </section>
          );
        })}
      </div>
      {cities.length === 1 && <MoreCities home={home.id} />}
    </>
  );
}

export function Partners({ desk }: { desk: Desk }) {
  const { state, act } = desk;
  const partners = useMemo(() => {
    const { partners: had } = desk.state;
    return ZONES.map((zone) => { const others = had.filter((each) => each !== zone); return { zone, more: onceWith(desk, { partners: [...others, zone] }) - onceWith(desk, { partners: others }) }; })
      .sort((one, two) => Number(had.includes(two.zone)) - Number(had.includes(one.zone)) || two.more - one.more);
  }, [desk]);
  const bar = partnerBar(state);
  const joining = !opened(state, "partner") ? "partner" : state.partners.length && !opened(state, "alliance") ? "alliance" : null;
  const wants = PARTNER_NAME[Math.min(state.partners.length, MOST_PARTNERS - 1)]!;
  return (
    <>
      <p className="hint">{t("partner.about", { sum: sum(PARTNER_MONTHLY) })}</p>
      {joining && <Locked desk={desk} step={joining} />}
      {bar === null && !joining && <p className="hint up">{t("partner.ready")}</p>}
      {bar && bar !== "enough" && <p className="hint">{bar === "unknown" ? t("partner.unknown", { name: wants }) : bar === "fewRoutes" ? t("partner.fewRoutes", { count: PARTNER_ROUTES }) : t("why.noMoney")}</p>}
      {bar === "enough" && <p className="hint">{t("partner.enough", { count: MOST_PARTNERS })}</p>}
      <ul className="promises partners narrow">
        {partners.map(({ zone, more: worth }) => <PartnerRow key={zone} zone={zone} worth={worth} joined={state.partners.includes(zone)} barred={bar !== null || joining !== null} onChange={(join) => act({ do: "partner", zone, join })} />)}
      </ul>
    </>
  );
}
function PartnerRow({ zone, worth, joined, barred, onChange }: { zone: Zone; worth: number; joined: boolean; barred: boolean; onChange: (join: boolean) => void }) {
  return (
    <li>
      <span><b>{PARTNERS[zone]}</b><small>{t(`partner.zone.${zone}`)}. <i className={tone(worth)}>{gain(worth)}</i> {t("routes.aMonth")}</small></span>
      {joined ? <button type="button" className="plain bordered" onClick={() => onChange(false)}>{t("partner.end")}</button>
        : <button type="button" className="plain bordered" disabled={barred} onClick={() => onChange(true)}>{t("partner.join", { sum: sum(PARTNER_COST) })}</button>}
    </li>
  );
}

/** Rivals that can be bought. */
export function OtherAirlines({ desk }: { desk: Desk }) {
  const { founding, home, state, act } = desk;
  const [buying, setBuying] = useState<string | null>(null);
  const airlines = useMemo(() => forSale(founding, home, state).map((each) => ({ ...each, bar: takeOver(founding, home, { ...state, cash: Infinity }, each.rival.name).refused })), [founding, home, state]);
  return (
    <>
      <p className="hint">{t("takeOver.about", { count: MOST_BOUGHT })}</p>
      {!opened(state, "takeOver") && <Locked desk={desk} step="takeOver" />}
      {state.bought.length > 0 && <p className="hint up">{t("takeOver.yours", { names: state.bought.map(({ name: each }) => each).join(", ") })}{state.bought.length >= MOST_BOUGHT && ` ${t("takeOver.enough")}`}</p>}
      <div className="works">
        {state.bought.length < MOST_BOUGHT && airlines.map(({ rival, strong, cost, bar: no, brings: worth }) => (
          <section key={rival.name} className="card name">
            <h2>{rival.name}</h2>
            <p className="hint">{t(`takeOver.${strong ? "strong" : rival.kind}`, { percent: Math.round(BOUGHT_DRAW[rival.kind] * 100) })} <Brings worth={worth} /></p>
            {no ? <p className="hint">{t("takeOver.last")}</p>
              : buying === rival.name
                ? <><p>{t("takeOver.ask", { rival: rival.name, sum: sum(cost) })}</p><div className="go"><button type="button" className="plain" onClick={() => setBuying(null)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "takeOver", rival: rival.name }); setBuying(null); }}>{t("takeOver.yes")}</button></div></>
                : <div className="go"><button type="button" className="save" disabled={!opened(state, "takeOver") || state.cash < cost} onClick={() => setBuying(rival.name)}>{t("takeOver.buy", { sum: sum(cost) })}</button></div>}
          </section>
        ))}
      </div>
    </>
  );
}
