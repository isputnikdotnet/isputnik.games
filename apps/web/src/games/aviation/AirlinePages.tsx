import { useMemo, useState, type ReactNode } from "react";
import { Check, HeartHandshake } from "lucide-react";
import { onceKnown, ownersBack, resultOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { NO_STRIKES, OWNERS_PART, OWNERS_PAY, OWNERS_YEARS, OWNER_LEVELS, SERVED_YEARS, TAKEN_BACK, modest, noStrikes, ownedPart, ownersPoints } from "@isputnik/games-engine/aviation/airline/staff";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import { SOUR_MONTHS } from "@isputnik/games-engine/aviation/airline/events";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { fixed } from "./words";

// The pages under "Airline": what the airline is, and what it does for its people and its name.

/** What a month brings in the end if something were different. */
const onceWith = ({ founding, home, state }: Desk, change: Partial<State>): number => onceKnown(founding, home, { ...state, ...change });
const Points = ({ count }: { count: number }) => <b className={tone(count)}>{t("name.points", { points: `${count < 0 ? "−" : "+"}${fixed(Math.abs(count), count % 1 ? 1 : 0)}` })}</b>;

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

/** More cities come with a base. */
