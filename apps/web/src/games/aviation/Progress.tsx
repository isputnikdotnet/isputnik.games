import { useState } from "react";
import { ArrowRight, Armchair, BadgePercent, Briefcase, Building, CalendarClock, Check, ClipboardList, Factory, GraduationCap, Handshake, HeartHandshake, Landmark, Lock, MapPin, MapPinned, Network, PlaneTakeoff, Rocket, Sparkles, Star, Store, Trophy, UserCog, Users, Utensils, type LucideIcon } from "lucide-react";
import { BRANCHES, MARKS, STEPS, has, markNow, stepOf, type Branch, type MarkKind, type Step, type StepId, type Want } from "@isputnik/games-engine/aviation/airline/progress";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { useMediaQuery } from "../../shared/useMediaQuery";
import type { Desk } from "./Headquarters";
import type { Tab } from "./Menu";
import { dateFirst } from "./airline-money";
import { amountOfMark, stepText, stepTitle } from "./progress-words";
import { t } from "./text";

const BRANCH_ICONS: Record<Branch, LucideIcon> = { name: Star, network: Network, state: Landmark, makers: Factory };
const ICONS: Record<StepId, LucideIcon> = {
  board: Utensils, best: Star, lounge: Armchair, partner: Handshake, terminal: Building, alliance: Users,
  base: MapPin, local: MapPinned, takeOver: Store, third: Network, manager: UserCog, crews: CalendarClock, schools: GraduationCap, owners: HeartHandshake,
  region: PlaneTakeoff, business: Briefcase, official: Landmark, taxes: BadgePercent,
  order: ClipboardList, company: Rocket, future: Sparkles
};
/** Where a step is used once it is open. */
export const PLACES_OF: Partial<Record<StepId, Tab>> = {
  board: "board", best: "crew", lounge: "lounges", partner: "partners", terminal: "terminals", alliance: "partners", takeOver: "airlines", schools: "schools", owners: "shares", base: "routes", third: "routes", manager: "routes",
  region: "contracts", business: "contracts", official: "contracts", order: "buy", company: "makers", future: "makers"
};
/** What a step waits for, in a few words. */
function wantWords({ kind, count }: Want): string {
  switch (kind) {
    case "name": return t("progress.wantName", { count });
    case "fleet": return t("progress.wantFleet", { count });
    case "contracts": return t("progress.wantContracts", { count });
    case "built": return t("progress.wantBuilt", { count });
    default: return t("progress.wantRoutes", { count });
  }
}
const stepsIn = (branch: Branch): Step[] => STEPS.filter((step) => step.branch === branch);

/** What the airline has reached, and what opens next. */
export function Progress({ desk, first, onTab }: { desk: Desk; first: StepId | null; onTab: (tab: Tab) => void }) {
  const { home, state } = desk;
  const [marks, setMarks] = useState(false);
  const [branch, setBranch] = useState<Branch>(first ? stepOf(first)!.branch : "name");
  const [picked, setPicked] = useState<StepId | null>(first);
  const steps = stepsIn(branch);
  const step = steps.find(({ id }) => id === picked) ?? steps.find((each) => !has(state, each.id)) ?? steps[0]!;
  return (
    <>
      <div className="progress-top">
        <div className="kinds" role="group" aria-label={t("progress.views")}>
          <button type="button" aria-pressed={!marks} onClick={() => setMarks(false)}>{t("progress.steps")}</button>
          <button type="button" aria-pressed={marks} onClick={() => setMarks(true)}>{t("progress.marks")}</button>
        </div>
      </div>
      <p className="hint">{t(marks ? "progress.marksAbout" : "progress.about")}</p>
      {marks ? <Marks home={home} state={state} /> : (
        <div className="progress">
          <div className="branches" role="group" aria-label={t("progress.branches")}>
            {BRANCHES.map((each) => {
              const Icon = BRANCH_ICONS[each];
              const all = stepsIn(each);
              return (
                <button key={each} type="button" aria-pressed={each === branch} onClick={() => { setBranch(each); setPicked(null); }}>
                  <Icon aria-hidden /><span>{t(`progress.branch.${each}`)}</span><small>{t("progress.done", { done: all.filter(({ id }) => has(state, id)).length, all: all.length })}</small>
                </button>
              );
            })}
          </div>
          <Tree state={state} steps={steps} picked={step.id} onPick={setPicked} />
          <Details key={step.id} desk={desk} step={step} onTab={onTab} onPick={setPicked} />
        </div>
      )}
    </>
  );
}

/** The steps of a branch, joined by lines: from left to right, on a phone from top to bottom. */
function Tree({ state, steps, picked, onPick }: { state: State; steps: readonly Step[]; picked: StepId; onPick: (id: StepId) => void }) {
  const down = useMediaQuery("(max-width: 900px)");
  const long = Math.max(...steps.map(({ col }) => col)) + 1;
  const wide = Math.max(...steps.map(({ row }) => row)) + 1;
  const at = ({ col, row }: Step): [number, number] => {
    const [along, across] = [((col + 0.5) / long) * 100, ((row + 0.5) / wide) * 100];
    return down ? [across, along] : [along, across];
  };
  return (
    <div className="tree" style={{ "--long": long, "--wide": wide } as React.CSSProperties}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {steps.flatMap((step) => step.needs.map((id) => {
          const [x1, y1] = at(stepOf(id)!);
          const [x2, y2] = at(step);
          return <line key={`${id} ${step.id}`} x1={x1} y1={y1} x2={x2} y2={y2} className={has(state, id) ? "is-open" : undefined} />;
        }))}
      </svg>
      {steps.map((step) => {
        const Icon = ICONS[step.id];
        const open = has(state, step.id);
        const [x, y] = at(step);
        return (
          <button key={step.id} type="button" className={`step is-${open ? "open" : "waits"}`} aria-pressed={step.id === picked} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => onPick(step.id)}>
            <span className="node"><Icon aria-hidden />{open ? <Check aria-hidden className="badge" /> : <Lock aria-hidden className="badge" />}</span>
            <b>{stepTitle(step.id)}</b><small>{open || !step.want ? t("progress.state.open") : wantWords(step.want)}</small>
          </button>
        );
      })}
    </div>
  );
}

function Details({ desk: { home, state }, step, onTab, onPick }: { desk: Desk; step: Step; onTab: (tab: Tab) => void; onPick: (id: StepId) => void }) {
  const { id, needs, want, after = 0 } = step;
  const open = has(state, id);
  const Icon = ICONS[id];
  const to = PLACES_OF[id];
  const have = want ? markNow(home, state, want.kind) : 0;
  return (
    <section className="card step-card" aria-labelledby="step-title">
      <h2 id="step-title"><Icon aria-hidden />{stepTitle(id)}</h2>
      <p className={`standing is-${open ? "open" : "waits"}`}>{t(open ? "progress.state.open" : "progress.state.waits")}</p>
      <p>{stepText(id)}</p>
      {!open && (
        <>
          <h3>{t("progress.needs")}</h3>
          <ul className="needs">
            {needs.map((each) => <Need key={each} met={has(state, each)}>{has(state, each) ? t("progress.needStep", { step: stepTitle(each) }) : <button type="button" className="link" onClick={() => onPick(each)}>{t("progress.needStep", { step: stepTitle(each) })}</button>}</Need>)}
            {after > 0 && <Need met={state.month >= after}>{t("progress.notBefore", { date: dateFirst(after) })}</Need>}
            {want && <Need met={have >= want.count} note={have < want.count ? t("progress.have", { count: have }) : undefined}>{wantWords(want)}</Need>}
          </ul>
          {want && <div className="use" aria-hidden><i style={{ width: `${Math.min(100, (have / want.count) * 100)}%` }} /></div>}
        </>
      )}
      {open && to && <button type="button" className="plain bordered" onClick={() => onTab(to)}>{t("progress.go")}<ArrowRight aria-hidden /></button>}
    </section>
  );
}

function Need({ met, note, children }: { met: boolean; note?: string; children: React.ReactNode }) {
  return <li className={met ? "is-met" : undefined}>{met ? <Check aria-hidden /> : <Lock aria-hidden />}<span>{children}{note && <small>{note}</small>}</span></li>;
}

const KINDS = [...new Set(MARKS.map(({ kind }) => kind))];
function Marks({ home, state }: { home: Place; state: State }) {
  return <div className="marks">{KINDS.map((kind) => <Ladder key={kind} kind={kind} now={markNow(home, state, kind)} reached={state.marks} />)}</div>;
}

/** Milestones of one kind, and how far the next one is. */
function Ladder({ kind, now, reached }: { kind: MarkKind; now: number; reached: readonly string[] }) {
  const marks = MARKS.filter((mark) => mark.kind === kind);
  const next = marks.find(({ id }) => !reached.includes(id));
  return (
    <section className="card" aria-labelledby={`marks-${kind}`}>
      <h3 id={`marks-${kind}`}>{t(`progress.kind.${kind}`)}</h3>
      <p className="hint">{next ? t("progress.now", { value: amountOfMark(kind, now) }) : t("progress.all")}</p>
      {next && <div className="use" aria-hidden><i style={{ width: `${Math.min(100, (now / next.count) * 100)}%` }} /></div>}
      <ul>
        {marks.map(({ id, count }) => {
          const done = reached.includes(id);
          return <li key={id} className={done ? "is-met" : undefined}>{done ? <Check aria-label={t("progress.reached")} /> : <Trophy aria-hidden />}<b>{amountOfMark(kind, count)}</b></li>;
        })}
      </ul>
    </section>
  );
}

/** Said where something is still locked: when it opens, and how far that is. */
export function Locked({ desk: { home, state, onStep }, step: id, named }: { desk: Desk; step: StepId; named?: boolean }) {
  const { needs, want, after = 0 } = stepOf(id)!;
  const first = needs.find((each) => !has(state, each));
  const early = state.month < after;
  return (
    <div className="locked">
      <Lock aria-hidden /><span>{named && <b>{t("lock.named", { step: stepTitle(id) })} </b>}{want && markNow(home, state, want.kind) < want.count ? t("lock.text", { want: wantWords(want), now: markNow(home, state, want.kind) }) : first ? t("lock.after", { step: stepTitle(first) }) : null} {early && t("lock.notBefore", { date: dateFirst(after) })} <button type="button" className="link" onClick={() => onStep(id)}>{t("lock.see")}</button></span>
    </div>
  );
}
