import { useMemo, useRef, useState } from "react";
import { CalendarClock, ChartNoAxesColumnIncreasing, CloudLightning, Coins, GraduationCap, Hammer, Hourglass, Plane, Rabbit, Sparkles, Star, UserRoundCheck, UsersRound, Wrench, type LucideIcon } from "lucide-react";
import { onceKnown, sizeOf } from "@isputnik/games-engine/aviation/airline/game";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import {
  BETTER_POINTS, BETTER_SAVES, GROUNDED_SAVED, LEARN_FASTER, PART_MONTHS, SCHOOLS, SCHOOL_MONTHS, SCHOOL_POINTS, SCHOOL_SAVES, WEATHER_SAVED, partCost, partOpen, repairSaves, savedBy, schoolCost, schoolMonthly, schoolOpen, schoolPoints,
  type School, type SchoolKind, type SchoolPart
} from "@isputnik/games-engine/aviation/airline/staff";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { StagePhoto } from "./StagePhoto";
import { dateFirst, dateOf, gain, sum, tone } from "./airline-money";
import type { SchoolShot } from "./scene/school";
import { trimOf } from "./scene/trim";
import { t } from "./text";
import { whole } from "./words";

const ICONS: Record<SchoolKind, LucideIcon> = { pilots: Plane, cabin: GraduationCap, mechanics: Wrench };
const percent = (part: number): string => `${Math.round(part * 100)}%`;
const take = async (shot: string): Promise<string> => (await import("./scene/school")).schoolPicture(JSON.parse(shot) as SchoolShot);
function shotOf({ name, paint, state }: Desk, kind: SchoolKind, better: boolean): string {
  const { tail, accent, base, belly } = paint;
  // The aircraft the airline has most of stands in its hangar.
  const [most] = [...state.fleet].filter(({ owned, rented }) => owned + rented > 0).sort((one, two) => two.owned + two.rented - one.owned - one.rented);
  return JSON.stringify({ kind, better, name, paint: { tail, accent, base, belly }, design: most ? modelOf(most.model).design : TEMPLATES.narrow, trim: trimOf(state.seats, "economy", paint) } satisfies SchoolShot);
}
/** A school with only what is open in it. */
const standing = ({ kind, ready, better, guests }: School, month: number): School => ({ kind, ready, ...(better !== undefined && better <= month ? { better } : {}), ...(guests !== undefined && guests <= month ? { guests } : {}) });
const Badge = ({ had, month }: { had: School | undefined; month: number }) => had && <em className={had.ready <= month ? "badge is-open" : "badge"}>{t(had.ready <= month ? "school.badge.open" : "school.badge.building")}</em>;

/** Schools for pilots, flight attendants and mechanics: what each gives, and what can be added to it. */
export function Schools({ desk }: { desk: Desk }) {
  const { founding, home, state } = desk;
  const [picked, setPicked] = useState<SchoolKind>("pilots");
  const detail = useRef<HTMLDivElement>(null);
  const open = SCHOOLS.filter((kind) => schoolOpen(state, kind));
  const net = useMemo(() => {
    const now = state.schools.filter(({ ready }) => ready <= state.month).map((each) => standing(each, state.month));
    return now.length ? onceKnown(founding, home, { ...state, schools: now }) - onceKnown(founding, home, { ...state, schools: [] }) : 0;
  }, [founding, home, state]);
  const pick = (kind: SchoolKind): void => {
    setPicked(kind);
    if (window.matchMedia("(max-width: 1250px)").matches) detail.current?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <dl className="lounge-sum">
        <div><GraduationCap aria-hidden /><dd>{t("partner.of", { count: open.length, most: SCHOOLS.length })}</dd><dt>{t("school.sum.open")}</dt></div>
        <div><Star aria-hidden /><dd>+{whole(schoolPoints(state))}</dd><dt>{t("school.sum.name")}</dt></div>
        <div><UserRoundCheck aria-hidden /><dd>−{percent(savedBy(state, "pilots") + savedBy(state, "cabin"))}</dd><dt>{repairSaves(state) ? t("school.sum.both", { percent: percent(repairSaves(state)) }) : t("school.sum.pay")}</dt></div>
        <div><Coins aria-hidden /><dd className={tone(net)}>{gain(net)}</dd><dt>{t("school.sum.net")}</dt></div>
      </dl>
      <p className="hint">{t("school.about")}</p>
      {!opened(state, "schools") && <Locked desk={desk} step="schools" />}
      <div className="lounge-cards school-cards" role="group" aria-label={t("tab.schools")}>
        {SCHOOLS.map((kind) => {
          const had = state.schools.find((each) => each.kind === kind);
          const Icon = ICONS[kind];
          return (
            <button key={kind} type="button" className={`lounge-card${had ? "" : " is-idea"}`} aria-pressed={kind === picked} onClick={() => pick(kind)}>
              <StagePhoto shot={shotOf(desk, kind, false)} take={take} />
              <span className="lounge-words"><Icon aria-hidden /><span><b>{t(`school.${kind}.title`)}</b><small>{t(`school.${kind}.text`)}</small></span><span className="lounge-side">{had ? <Badge had={had} month={state.month} /> : <small>{sum(schoolCost(state, kind))}</small>}</span></span>
            </button>
          );
        })}
      </div>
      <div ref={detail} className="school-place"><Detail key={picked} desk={desk} kind={picked} /></div>
    </>
  );
}

const Work = ({ from, until, month, words }: { from: number; until: number; month: number; words: string }) => (
  <div className="terminal-work"><span><Hourglass aria-hidden />{words}</span><b>{dateOf(until)}</b><span className="use" role="progressbar" aria-label={words} aria-valuemin={0} aria-valuemax={until - from} aria-valuenow={month - from}><i style={{ width: percent((month - from) / (until - from)) }} /></span></div>
);

function Detail({ desk, kind }: { desk: Desk; kind: SchoolKind }) {
  const { founding, home, state, act } = desk;
  const [closing, setClosing] = useState(false);
  const { month } = state;
  const had = state.schools.find((each) => each.kind === kind);
  const open = schoolOpen(state, kind);
  const may = opened(state, "schools");
  const better = partOpen(state, kind, "better");
  const brings = useMemo(() => {
    const others = state.schools.filter((each) => each.kind !== kind);
    const now = state.schools.find((each) => each.kind === kind);
    const as = (school: Partial<School> | null): number => onceKnown(founding, home, { ...state, schools: school ? [...others, { kind, ready: 0, ...school }] : others });
    const { better: more, guests } = now ? standing(now, state.month) : {};
    const kept = { ...(more === undefined ? {} : { better: more }), ...(guests === undefined ? {} : { guests }) };
    return { school: as(kept) - as(null), better: as({ ...kept, better: 0 }) - as({ ...kept, better: undefined }), guests: as({ ...kept, guests: 0 }) - as({ ...kept, guests: undefined }) };
  }, [founding, home, state, kind]);
  const cost = schoolCost(state, kind);
  const short = (price: number) => may && state.cash < price && <small className="down">{t("lounge.short", { sum: sum(price - state.cash) })}</small>;
  const years = (price: number, more: number): string => (more > 0.01 ? t("office.uses.years", { count: Math.max(1, Math.round(price / more / 12)) }) : t("school.never"));
  const saves = SCHOOL_SAVES[kind] + (better ? BETTER_SAVES[kind] : 0);
  const points = SCHOOL_POINTS[kind] + (better ? BETTER_POINTS[kind] : 0);
  /** A line of what can be added. */
  const addition = (part: SchoolPart, Icon: LucideIcon, title: string, gives: string, more: number) => {
    const price = partCost(state, kind, part);
    const until = had?.[part];
    return (
      <li>
        <Icon aria-hidden />
        <div><b>{title}</b><small>{gives}</small><small>{until === undefined ? `${t("school.would", { sum: gain(more) })} ${years(price, more)}` : until <= month ? t("school.brings", { sum: gain(more) }) : t("school.partBuilding", { date: dateFirst(until) })}</small>{open && until === undefined && short(price)}</div>
        {until === undefined ? <button type="button" className="plain bordered" disabled={!may || !open || state.cash < price} onClick={() => act({ do: "schoolAdd", kind, add: part })}>{t("school.add", { sum: sum(price), count: PART_MONTHS[part] })}</button> : <em className={until <= month ? "badge is-open" : "badge"}>{t(until <= month ? "school.badge.open" : "school.badge.building")}</em>}
      </li>
    );
  };
  return (
    <div className="terminal-page">
      <div className="school-left">
        <div className={`terminal-view school-view${better ? "" : " is-idea"}`}>
          <StagePhoto shot={shotOf(desk, kind, true)} take={take} />
          <p className="terminal-plan">{t(better ? "school.seen" : "school.plan", { what: t(`school.${kind}.better`) })}</p>
          {had && !open && <Work from={had.ready - SCHOOL_MONTHS[kind]} until={had.ready} month={month} words={t("school.opens")} />}
          {had?.better !== undefined && had.better > month && <Work from={had.better - PART_MONTHS.better} until={had.better} month={month} words={t(`school.${kind}.better`)} />}
        </div>
        <ul className="terminal-more">
          {addition("better", Sparkles, t(`school.${kind}.better`), t(`school.${kind}.betterText`, { percent: percent(BETTER_SAVES[kind]), points: BETTER_POINTS[kind], learn: percent(LEARN_FASTER.better) }), brings.better)}
          {addition("guests", UsersRound, t("school.guests"), t("school.guestsText"), brings.guests)}
        </ul>
        {!open && <p className="hint">{t("school.first")}</p>}
      </div>
      <section className="block lounge-detail school-detail" aria-labelledby="school-title">
        <header><div><h2 id="school-title">{t(`school.${kind}.title`)}</h2><p>{t(`school.${kind}.text`)}</p></div><Badge had={had} month={month} /></header>
        <dl className="lounge-facts">
          {!had && <div><CalendarClock aria-hidden /><dt>{t("school.takes")}</dt><dd>{t("school.months", { count: SCHOOL_MONTHS[kind] })}</dd></div>}
          <div><UserRoundCheck aria-hidden /><dt>{t(kind === "mechanics" ? "school.repairs" : "school.pay")}</dt><dd>−{percent(saves)}</dd></div>
          {kind === "pilots" && <div><Rabbit aria-hidden /><dt>{t("school.learn")}</dt><dd>+{percent(LEARN_FASTER.school + (better ? LEARN_FASTER.better : 0))}</dd></div>}
          {kind !== "cabin" && <div><CloudLightning aria-hidden /><dt>{t(kind === "pilots" ? "school.weather" : "school.grounded")}</dt><dd>−{percent(kind === "pilots" ? WEATHER_SAVED : GROUNDED_SAVED)}</dd></div>}
          <div><Star aria-hidden /><dt>{t("school.regard")}</dt><dd>+{whole(points)}</dd></div>
          <div><Coins aria-hidden /><dt>{t("school.keep")}</dt><dd>{sum(-schoolMonthly(kind, sizeOf(state), better))}</dd></div>
          <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t(open ? "school.net" : "school.netWould")}</dt><dd className={tone(brings.school)}>{gain(brings.school)}</dd></div>
        </dl>
        {!had && <><p className="hint">{years(cost, brings.school)}</p><div className="lounge-go"><button type="button" className="save" disabled={!may || state.cash < cost} onClick={() => act({ do: "school", kind, open: true })}><Hammer aria-hidden />{t("school.build", { sum: sum(cost) })}</button></div>{short(cost)}</>}
        {had && (closing ? <><p>{t("school.sure")}</p><div className="go"><button type="button" className="plain" onClick={() => setClosing(false)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "school", kind, open: false }); setClosing(false); }}>{t("school.close")}</button></div></>
          : <div className="go"><button type="button" className="plain bordered" onClick={() => setClosing(true)}>{t("school.close")}</button></div>)}
      </section>
    </div>
  );
}
