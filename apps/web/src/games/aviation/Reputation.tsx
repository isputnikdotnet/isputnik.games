import { ArrowDown, ArrowRight, Check, Lock } from "lucide-react";
import { LOUNGE_POINTS, NAME_STEP, NEUTRAL, PARTNER_NAME, HURT, STYLES, cabinPoints, drawOf, nameAhead, pointsOf, type StyleKind } from "@isputnik/games-engine/aviation/airline/brand";
import { CONTRACT_NAME } from "@isputnik/games-engine/aviation/airline/contracts";
import { basesOf } from "@isputnik/games-engine/aviation/airline/game";
import { has, stepOf } from "@isputnik/games-engine/aviation/airline/progress";
import { latePoints } from "@isputnik/games-engine/aviation/airline/rush";
import { SCHOOLS, SCHOOL_POINTS, TAKEN_BACK, ownersPoints, schoolPoints } from "@isputnik/games-engine/aviation/airline/staff";
import type { Desk } from "./Headquarters";
import type { Tab } from "./Menu";
import { t } from "./text";
import { fixed } from "./words";

const STYLE_TABS: Record<StyleKind, Tab> = { uniform: "crew", looks: "crew", service: "crew", adverts: "adverts" };
const signed = (points: number): string => `${points < -0.05 ? "−" : "+"}${fixed(Math.abs(points), 1)}`;
const MOST_CABINS = 8;
const MOST_OWNERS = 8;

/** A picture of where a good name comes from, and what it is good for. Nothing is decided here. */
export function Reputation({ desk, onTab }: { desk: Desk; onTab: (tab: Tab) => void }) {
  const { state } = desk;
  const name = Math.round(state.regard);
  const ahead = Math.round(nameAhead(state));
  const more = Math.round((drawOf(state) - 1) * 100);
  const sources: { id: string; label: string; points: number; most: number; to: Tab }[] = [
    ...STYLES.map((kind) => ({ id: kind, label: t(`name.${kind}.title`), points: pointsOf(kind, state.style[kind]), most: pointsOf(kind, 2), to: STYLE_TABS[kind] })),
    { id: "schools", label: t("tab.schools"), points: schoolPoints(state), most: SCHOOLS.reduce((all, kind) => all + SCHOOL_POINTS[kind], 0), to: "schools" },
    { id: "shares", label: t("tab.shares"), points: ownersPoints(state), most: MOST_OWNERS, to: "shares" },
    { id: "lounges", label: t("tab.lounges"), points: LOUNGE_POINTS * state.lounges.length, most: LOUNGE_POINTS * (1 + basesOf(state).length), to: "lounges" },
    { id: "cabins", label: t("name.cabin"), points: cabinPoints(state), most: MOST_CABINS, to: "fleet" },
    ...(latePoints(state) > 0.05 ? [{ id: "late", label: t("rush.late"), points: -latePoints(state), most: 0, to: "fleet" as const }] : [])
  ];
  const best = stepOf("best")!.want!.count;
  const opens: { id: string; label: string; met: boolean; to: Tab }[] = [
    { id: "best", label: t("name.opens.best", { points: best }), met: has(state, "best"), to: "crew" },
    ...PARTNER_NAME.map((points, at) => ({ id: `partner${at}`, label: t(`name.opens.partner${at as 0 | 1 | 2}`, { points }), met: state.regard >= points, to: "partners" as const }))
  ];
  const once = [
    [CONTRACT_NAME.done, t("name.once.done")], [-CONTRACT_NAME.lost, t("name.once.lost")], [-HURT.strike, t("name.once.strike")], [-HURT.broken, t("name.once.broken")], [-TAKEN_BACK, t("name.once.back")]
  ] as const;
  return (
    <>
      <p className="hint">{t("name.help")}</p>
      <div className="fame">
        <section className="fame-from" aria-labelledby="fame-from">
          <h2 id="fame-from">{t("name.from")}</h2>
          <ul>
            <li><div className="fame-node is-start"><span>{t("name.start")}</span><b>{NEUTRAL}</b></div></li>
            {sources.map(({ id, label, points, most, to }) => (
              <li key={id}>
                <button type="button" className={`fame-node${points > 0.05 ? " is-on" : points < -0.05 ? " is-bad" : ""}`} onClick={() => onTab(to)}>
                  <span>{label}</span><b>{Math.abs(points) < 0.05 ? "0" : signed(points)}</b>{most > 0 && <small>{t("name.most", { points: most })}</small>}
                  <i className="use" aria-hidden><i style={{ width: `${Math.min(100, Math.max(0, (points / most) * 100))}%` }} /></i>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <div className="fame-arrow" aria-hidden><ArrowRight /><ArrowDown /></div>
        <section className="fame-now" aria-label={t("name.title")}>
          <div className="fame-ring" style={{ "--now": name, "--to": ahead } as React.CSSProperties} role="img" aria-label={t("name.of", { now: name })}><b>{name}</b><small>{t("name.outOf")}</small></div>
          <strong>{t(`name.is.${name < 40 ? "poor" : name < 58 ? "plain" : name < 75 ? "good" : "great"}`)}</strong>
          <p>{t(ahead > name ? "name.rising" : ahead < name ? "name.falling" : "name.stays", { to: ahead })}</p>
          {ahead !== name && <p className="hint">{t("name.pace.why", { points: fixed(NAME_STEP, 1) })}</p>}
        </section>
        <div className="fame-arrow" aria-hidden><ArrowRight /><ArrowDown /></div>
        <section className="fame-to" aria-labelledby="fame-to">
          <h2 id="fame-to">{t("name.to")}</h2>
          <ul>
            <li><div className={`fame-node${more > 0 ? " is-on" : more < 0 ? " is-bad" : ""}`}><span>{t("name.passengers")}</span><b>{more < 0 ? "−" : "+"}{Math.abs(more)}%</b></div></li>
            {opens.map(({ id, label, met, to }) => <li key={id}><button type="button" className={met ? "fame-node is-on" : "fame-node"} onClick={() => onTab(to)}><span>{label}</span>{met ? <Check aria-label={t("progress.reached")} /> : <Lock aria-label={t("progress.state.waits")} />}</button></li>)}
          </ul>
        </section>
      </div>
      <section className="block">
        <h2>{t("name.once.title")}</h2>
        <ul className="fame-once">{once.map(([points, label]) => <li key={label}><b className={points > 0 ? "up" : "down"}>{points > 0 ? "+" : "−"}{Math.abs(points)}</b><span>{label}</span></li>)}</ul>
      </section>
    </>
  );
}
