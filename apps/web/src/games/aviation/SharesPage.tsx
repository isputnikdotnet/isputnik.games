import { useMemo, useState } from "react";
import { Armchair, ChartNoAxesColumnIncreasing, Check, Coins, Gift, HandCoins, HeartHandshake, Megaphone, Scale, Star, UserRoundCheck, Users } from "lucide-react";
import { keepsOf } from "@isputnik/games-engine/aviation/airline/goals";
import { forecast, onceKnown, ownersBack, resultOf, worth, type State } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { SOUR_MONTHS } from "@isputnik/games-engine/aviation/airline/events";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import {
  BONUS, BONUS_SAVES, EXTRA_BACK, EXTRA_POINTS, NO_STRIKES, OWNERS_PART, OWNERS_PAY, OWNERS_YEARS, OWNER_LEVELS, SEAT_CALMS, SEAT_FROM, SERVED_YEARS, bonusOf, loyalty, monthsTo, ownedPart, ownersPoints, staffSaves, takenBack, type OwnerExtra
} from "@isputnik/games-engine/aviation/airline/staff";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { StagePhoto } from "./StagePhoto";
import { dateOf, gain, sum, tone } from "./airline-money";
import type { ShareShot, ShareView } from "./scene/shares";
import { t } from "./text";
import { fixed } from "./words";

const LEVEL_IDS = [0, ...OWNER_LEVELS] as const;
type Level = (typeof LEVEL_IDS)[number];
const VIEWS: readonly ShareView[] = ["none", "some", "lot"];
const percentOf = (part: number): string => { const percent = Math.round(part * 1000) / 10; return `${fixed(percent, percent % 1 ? 1 : 0)}%`; };
const pointsOf = (count: number): string => t("name.points", { points: `+${fixed(count, count % 1 ? 1 : 0)}` });
const onceWith = ({ founding, home, state }: Desk, owners: State["owners"]): number => onceKnown(founding, home, { ...state, owners });
const take = async (shot: string): Promise<string> => (await import("./scene/shares")).sharePicture(JSON.parse(shot) as ShareShot);
function shotOf({ name, paint, state }: Desk, view: ShareView): string {
  const { tail, accent, base, belly } = paint;
  const [most] = [...state.fleet].filter(({ owned, rented }) => owned + rented > 0).sort((one, two) => two.owned + two.rented - one.owned - one.rented);
  const words = view === "none" ? { title: t("shares.paper.pay"), below: "" } : view === "bonus" ? { title: t("shares.paper.thanks"), below: t("shares.paper.bonus") } : view === "seat" ? { title: t("shares.paper.crews"), below: "" } : { title: t("shares.paper.share"), below: t("shares.paper.for") };
  return JSON.stringify({ view, name, paint: { tail, accent, base, belly }, design: most ? modelOf(most.model).design : TEMPLATES.narrow, words } satisfies ShareShot);
}

/** A part of the company for its crews: how much, what it brings, and what else they can have. */
export function Shares({ desk }: { desk: Desk }) {
  const { home, state, act } = desk;
  const [asking, setAsking] = useState<0 | 1 | null>(null);
  const level: Level = state.owners?.level ?? 0;
  const part = ownedPart(state);
  const pay = useMemo(() => state.routes.reduce((all, route) => all + resultOf(home, state, route).crew, 0) / 1e6, [home, state]);
  const brings = useMemo(() => { const none = onceWith(desk, null); return LEVEL_IDS.map((each) => (each ? onceWith(desk, { ...desk.state.owners, level: each, part: 0 }) - none : 0)); }, [desk]);
  const locked = !opened(state, "owners");
  const choose = (next: Level): void => {
    if (next === level) return setAsking(null);
    // Taking shares back costs money: that is asked first.
    if (next < level && (next === 0 || ownersBack(state, home.country, next) > 0)) setAsking(next as 0 | 1); else { act({ do: "owners", level: next }); setAsking(null); }
  };
  const back = asking === null ? 0 : ownersBack(state, home.country, asking);
  const points = ownersPoints(state);
  return (
    <>
      <dl className="lounge-sum">
        <div><HeartHandshake aria-hidden /><dd>{percentOf(part)}</dd><dt>{t("shares.sum.part")}</dt></div>
        <div><Coins aria-hidden /><dd>{sum(Math.max(0, worth(state, home.country)) * part)}</dd><dt>{t("shares.sum.worth")}</dt></div>
        <div><Star aria-hidden /><dd>+{fixed(Math.round(points * 10) / 10, points % 1 ? 1 : 0)}</dd><dt>{t("shares.sum.name")}</dt></div>
        <div><ChartNoAxesColumnIncreasing aria-hidden /><dd className={tone(brings[level]!)}>{gain(brings[level]!)}</dd><dt>{t("shares.sum.net")}</dt></div>
      </dl>
      <p className="hint">{t("shares.about", { count: SERVED_YEARS })}</p>
      {locked && !level && <Locked desk={desk} step="owners" />}
      <div className="lounge-cards school-cards share-cards" role="group" aria-label={t("tab.shares")}>
        {LEVEL_IDS.map((each) => (
          <button key={each} type="button" className="lounge-card" aria-pressed={level === each} disabled={locked && each > level} onClick={() => choose(each)}>
            <StagePhoto shot={shotOf(desk, VIEWS[each]!)} take={take} />
            <span className="lounge-words"><span><b>{t(`shares.level.${each}`)}</b><small>{each ? t("shares.upTo", { percent: percentOf(OWNERS_PART[each]), count: OWNERS_YEARS }) : t("shares.noneText")}</small>{each > 0 && <small>{t(OWNERS_PART[each as 1 | 2] >= NO_STRIKES ? "shares.endsStrikes" : "shares.someStrikes")}</small>}</span>
              {each > 0 && <span className="lounge-side"><small>{t("name.costs", { sum: sum(pay * OWNERS_PAY[each as 1 | 2]) })}</small><small><span className={tone(brings[each]!)}>{gain(brings[each]!)}</span> {t("routes.aMonth")}</small></span>}</span>
          </button>
        ))}
      </div>
      <p className="hint">{t("shares.onceAll")}</p>
      {asking !== null && (
        <section className="check warning" role="alert">
          <p><b>{t(asking ? "shares.lessAsk" : "shares.stopAsk")}</b></p>
          <p className="hint">{t("shares.buyBack", { sum: sum(back) })} {asking === 0 && t("shares.stopText", { count: SOUR_MONTHS, points: takenBack(state) })}</p>
          <div className="go"><button type="button" className="plain" onClick={() => setAsking(null)}>{t("ask.no")}</button><button type="button" className="save" disabled={back > state.cash} onClick={() => { act({ do: "owners", level: asking }); setAsking(null); }}>{t(asking ? "shares.less" : "shares.stop")}</button></div>
        </section>
      )}
      <div className="terminal-page school-place">
        <div className="school-left"><Way state={state} /><div className="share-extras"><Extra desk={desk} extra="bonus" /><Extra desk={desk} extra="seat" /></div></div>
        <Owners desk={desk} pay={pay} />
      </div>
    </>
  );
}

/** How far the crews are on the way to all they get, and what changes along it. */
function Way({ state }: { state: State }) {
  const part = ownedPart(state);
  const most = OWNERS_PART[state.owners?.level ?? 2];
  const steps = [{ id: "modest", at: OWNERS_PART[1] }, { id: "noStrikes", at: NO_STRIKES }, { id: "all", at: OWNERS_PART[2] }] as const;
  return (
    <section className="block share-way" aria-labelledby="share-way">
      <h2 id="share-way">{t("shares.way.title")}</h2>
      <p className="hint">{t(!state.owners ? "shares.way.none" : part >= most - 1e-9 ? "shares.way.there" : "shares.way.growing", { percent: percentOf(part), most: percentOf(most) })}</p>
      <div className="share-line" aria-hidden><i style={{ width: `${(part / OWNERS_PART[2]) * 100}%` }} />{steps.map(({ id, at }) => <span key={id} className={part >= at - 1e-9 ? "is-met" : undefined} style={{ left: `${(at / OWNERS_PART[2]) * 100}%` }} />)}</div>
      <ol>
        {steps.map(({ id, at }) => {
          const months = monthsTo(state, at);
          const met = months === 0;
          return <li key={id} className={met ? "is-met" : undefined}><b>{percentOf(at)}</b><span>{t(`shares.way.${id}`)}</span><small>{met ? <><Check aria-hidden />{t("shares.way.now")}</> : months !== null ? dateOf(state.month + months) : state.owners ? t("shares.way.more") : null}</small></li>;
        })}
      </ol>
    </section>
  );
}

const EXTRA_ICONS = { bonus: Gift, seat: Armchair } as const;
function Extra({ desk, extra }: { desk: Desk; extra: OwnerExtra }) {
  const { founding, home, state, act } = desk;
  const [ending, setEnding] = useState(false);
  const { owners } = state;
  const on = Boolean(owners?.[extra]);
  const may = owners !== null && (extra === "bonus" || owners.part >= SEAT_FROM - 1e-9);
  const { brings, costs } = useMemo(() => {
    const now = state.owners ?? { level: 1 as const, part: 0 };
    const { [extra]: _, ...rest } = now;
    const without: State = { ...state, owners: rest };
    const month = forecast(founding, home, { ...state, owners: { ...now, bonus: true } });
    // The profit before tax and the bonus itself.
    const before = (month.profit + month.tax) / (1 - (month.profit + month.tax > 0 ? BONUS : 0));
    return { brings: onceKnown(founding, home, { ...state, owners: { ...now, [extra]: true } }) - onceKnown(founding, home, without), costs: bonusOf({ owners: { ...now, bonus: true } }, before) };
  }, [founding, home, state, extra]);
  const Icon = EXTRA_ICONS[extra];
  return (
    <article className={`lounge-card share-extra${on ? "" : " is-idea"}`}>
      <StagePhoto shot={shotOf(desk, extra)} take={take} />
      <div className="lounge-words">
        <Icon aria-hidden />
        <div>
          <b>{t(`shares.${extra}.title`, { percent: percentOf(BONUS) })}</b>
          <small>{t(`shares.${extra}.text`, { saves: percentOf(BONUS_SAVES), months: Math.round(SOUR_MONTHS * SEAT_CALMS), usual: SOUR_MONTHS })}</small>
          <ul>
            {extra === "bonus" && <li><Coins aria-hidden />{t("shares.bonus.costs", { sum: sum(costs) })}</li>}
            <li><Star aria-hidden />{pointsOf(EXTRA_POINTS[extra])}</li>
            <li><ChartNoAxesColumnIncreasing aria-hidden /><span><span className={tone(brings)}>{gain(brings)}</span> {t("routes.aMonth")}</span></li>
          </ul>
          {ending ? <><small>{t("shares.endAsk", { points: EXTRA_BACK[extra] })}</small><span className="go"><button type="button" className="plain" onClick={() => setEnding(false)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "ownersExtra", extra, on: false }); setEnding(false); }}>{t("shares.end")}</button></span></>
            : on ? <span className="go"><em className="badge is-open">{t("shares.on")}</em><button type="button" className="plain bordered" onClick={() => setEnding(true)}>{t("shares.end")}</button></span>
              : <><span className="go"><button type="button" className="save" disabled={!may} onClick={() => act({ do: "ownersExtra", extra, on: true })}>{t(`shares.${extra}.give`)}</button></span>{!may && <small>{t(owners ? "shares.seat.from" : "shares.first", { percent: percentOf(SEAT_FROM) })}</small>}</>}
        </div>
      </div>
    </article>
  );
}

/** Who the company belongs to, and what the shares do today. */
function Owners({ desk, pay }: { desk: Desk; pay: number }) {
  const { founding, home, state } = desk;
  const value = Math.max(0, worth(state, home.country));
  const crews = ownedPart(state);
  const yours = (keepsOf(founding, state) / 100) * (1 - crews);
  const parts = [{ id: "you", part: yours }, { id: "crews", part: crews }, { id: "backers", part: Math.max(0, 1 - yours - crews) }] as const;
  const saves = staffSaves(state) - staffSaves({ ...state, owners: null });
  return (
    <section className="block lounge-detail school-detail share-owners" aria-labelledby="share-owners">
      <header><div><h2 id="share-owners">{t("shares.whose.title")}</h2><p>{t("shares.whose.worth", { sum: sum(value) })}</p></div></header>
      <div className="share-parts" aria-hidden>{parts.filter(({ part }) => part > 0).map(({ id, part }) => <i key={id} className={`is-${id}`} style={{ flexGrow: part }} />)}</div>
      <ul className="share-list">{parts.filter(({ id, part }) => part > 0.0005 || id === "crews").map(({ id, part }) => <li key={id} className={`is-${id}`}><i aria-hidden /><span>{t(`shares.whose.${id}`)}</span><b>{percentOf(part)}</b><small>{sum(value * part)}</small></li>)}</ul>
      <h3>{t("shares.today")}</h3>
      <dl className="lounge-facts">
        <div><HandCoins aria-hidden /><dt>{t("shares.costsNow")}</dt><dd>{sum(state.owners ? -pay * OWNERS_PAY[state.owners.level] : 0)}</dd></div>
        <div><UserRoundCheck aria-hidden /><dt>{t("school.pay")}</dt><dd>{saves > 0.0005 ? `−${percentOf(saves)}` : "0%"}</dd></div>
        <div><Users aria-hidden /><dt>{t("shares.raises")}</dt><dd>{t(loyalty(state) >= 0.5 - 1e-9 ? "shares.smaller" : "shares.usual")}</dd></div>
        <div><Megaphone aria-hidden /><dt>{t("shares.strikes")}</dt><dd>{t(crews >= NO_STRIKES - 1e-9 ? "shares.never" : "shares.may")}</dd></div>
      </dl>
      <p className="hint"><Scale aria-hidden /> {t("shares.yours")}</p>
    </section>
  );
}
