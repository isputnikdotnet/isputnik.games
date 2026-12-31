import { useState } from "react";
import { ArrowRight, Armchair, BadgePercent, Briefcase, Building, Check, ClipboardList, Factory, FlaskConical, GraduationCap, Handshake, Landmark, Lock, MapPin, MapPinned, Network, Plane, PlaneTakeoff, Rocket, Sparkles, Star, Store, Trophy, UserCog, Users, Utensils, type LucideIcon } from "lucide-react";
import { BRANCHES, CREWS_SAVE, MARKS, MEDIUM_SEATS, SMALL_SEATS, STEPS, costOfStep, has, markNow, stepBar, stepOf, type Branch, type MarkKind, type Step, type StepId } from "@isputnik/games-engine/aviation/airline/progress";
import { COMPANY } from "@isputnik/games-engine/aviation/airline/makers";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { useMediaQuery } from "../../shared/useMediaQuery";
import type { Desk } from "./Headquarters";
import type { Tab } from "./Menu";
import { dateOf, sum } from "./airline-money";
import { amountOfMark, stepTitle } from "./progress-words";
import { t } from "./text";

const BRANCH_ICONS: Record<Branch, LucideIcon> = { name: Star, network: Network, state: Landmark, makers: Factory };
const ICONS: Record<StepId, LucideIcon> = {
  board: Utensils, best: Star, lounge: Armchair, partner: Handshake, terminal: Building, alliance: Users,
  base: MapPin, local: MapPinned, takeOver: Store, manager: UserCog, crews: GraduationCap,
  region: PlaneTakeoff, business: Briefcase, official: Landmark, taxes: BadgePercent,
  order: ClipboardList, company: Rocket, small: Plane, medium: Plane, large: Plane, future: Sparkles
};
/** Where a step is used once it is open. */
const PLACES_OF: Partial<Record<StepId, Tab>> = {
  board: "board", best: "name", lounge: "name", partner: "name", terminal: "name", alliance: "name", takeOver: "name", base: "routes", manager: "routes",
  region: "contracts", business: "contracts", official: "contracts", order: "buy", company: "makers", small: "makers", medium: "makers", large: "makers", future: "makers"
};
type Standing = "open" | "ready" | "working" | "waits";
const standing = (state: State, step: Step): Standing =>
  has(state, step.id) ? "open" : state.research?.step === step.id ? "working" : stepBar(state, step) === null ? "ready" : "waits";
const stepsIn = (branch: Branch): Step[] => STEPS.filter((step) => step.branch === branch);

/** What the airline has reached, and what it can open with it. */
export function Progress({ desk, first, onTab }: { desk: Desk; first: StepId | null; onTab: (tab: Tab) => void }) {
  const { home, state } = desk;
  const [marks, setMarks] = useState(false);
  const [branch, setBranch] = useState<Branch>(first ? stepOf(first)!.branch : "name");
  const [picked, setPicked] = useState<StepId | null>(first);
  const steps = stepsIn(branch);
  const step = steps.find(({ id }) => id === picked) ?? steps.find((each) => standing(state, each) === "ready") ?? steps.find((each) => !has(state, each.id)) ?? steps[0]!;
  return (
    <>
      <div className="progress-top">
        <div className="kinds" role="group" aria-label={t("progress.views")}>
          <button type="button" aria-pressed={!marks} onClick={() => setMarks(false)}>{t("progress.steps")}</button>
          <button type="button" aria-pressed={marks} onClick={() => setMarks(true)}>{t("progress.marks")}</button>
        </div>
        <p className="points"><Trophy aria-hidden /><b>{t("progress.left", { count: state.points })}</b></p>
      </div>
      <p className="hint">{t("progress.about")} {!marks && <button type="button" className="link" onClick={() => setMarks(true)}>{t("progress.how")}</button>}</p>
      {marks ? <Marks home={home} state={state} /> : (
        <div className="progress">
          <div className="branches" role="group" aria-label={t("progress.branches")}>
            {BRANCHES.map((each) => {
              const Icon = BRANCH_ICONS[each];
              const all = stepsIn(each);
              const ready = all.some((one) => standing(state, one) === "ready");
              return (
                <button key={each} type="button" aria-pressed={each === branch} onClick={() => { setBranch(each); setPicked(null); }}>
                  <Icon aria-hidden /><span>{t(`progress.branch.${each}`)}</span><small>{t("progress.done", { done: all.filter(({ id }) => has(state, id)).length, all: all.length })}</small>
                  {ready && each !== branch && <i role="img" aria-label={t("progress.state.ready")} />}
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
        const now = standing(state, step);
        const [x, y] = at(step);
        return (
          <button key={step.id} type="button" className={`step is-${now}`} aria-pressed={step.id === picked} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => onPick(step.id)}>
            <span className="node"><Icon aria-hidden />{now === "open" ? <Check aria-hidden className="badge" /> : now === "working" ? <FlaskConical aria-hidden className="badge" /> : now === "waits" ? <Lock aria-hidden className="badge" /> : null}</span>
            <b>{stepTitle(step.id)}</b><small>{now === "open" ? t("progress.state.open") : t("progress.points", { count: step.points })}</small>
          </button>
        );
      })}
    </div>
  );
}

function Details({ desk: { state, act }, step, onTab, onPick }: { desk: Desk; step: Step; onTab: (tab: Tab) => void; onPick: (id: StepId) => void }) {
  const now = standing(state, step);
  const { id, points, needs, wants, months } = step;
  const Icon = ICONS[id];
  const cost = costOfStep(state, step);
  const to = PLACES_OF[id];
  const have = wants && (wants.kind === "name" ? Math.floor(state.regard) : wants.kind === "routes" ? state.routes.length : state.finished);
  const busy = !!months && !!state.research && now === "waits";
  return (
    <section className="card step-card" aria-labelledby="step-title">
      <h2 id="step-title"><Icon aria-hidden />{stepTitle(id)}</h2>
      <p className={`standing is-${now}`}>{now === "working" ? t("progress.state.working", { date: dateOf(state.research!.until) }) : t(`progress.state.${now}`)}</p>
      <p>{t(`progress.step.${id}.text`, { company: COMPANY, percent: Math.round(CREWS_SAVE * 100), seats: id === "small" ? SMALL_SEATS : MEDIUM_SEATS })}</p>
      {(now === "waits" || now === "ready") && (
        <>
          <h3>{t("progress.needs")}</h3>
          <ul className="needs">
            {needs.map((each) => <Need key={each} met={has(state, each)}>{has(state, each) ? t("progress.needStep", { step: stepTitle(each) }) : <button type="button" className="link" onClick={() => onPick(each)}>{t("progress.needStep", { step: stepTitle(each) })}</button>}</Need>)}
            {wants && <Need met={have! >= wants.count} note={have! < wants.count ? t("progress.have", { count: have! }) : undefined}>{t(wants.kind === "name" ? "progress.wantName" : wants.kind === "routes" ? "progress.wantRoutes" : "progress.wantContracts", { count: wants.count })}</Need>}
            <Need met={state.points >= points} note={state.points < points ? t("progress.have", { count: state.points }) : undefined}>{t("progress.points", { count: points })}</Need>
            {cost > 0 && <Need met={state.cash >= cost}>{t("progress.cost", { sum: sum(cost) })}</Need>}
            {months && <Need met={!busy} note={busy ? t("progress.one") : undefined}>{t("progress.time", { count: months })}</Need>}
          </ul>
          <button type="button" className="save wide" disabled={now !== "ready"} onClick={() => act({ do: "progress", step: id })}>{cost > 0 ? t("progress.start", { count: points, sum: sum(cost) }) : t("progress.do", { count: points })}</button>
        </>
      )}
      {now === "open" && to && <button type="button" className="plain bordered" onClick={() => onTab(to)}>{t("progress.go")}<ArrowRight aria-hidden /></button>}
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
        {marks.map(({ id, count, points }) => {
          const done = reached.includes(id);
          return <li key={id} className={done ? "is-met" : undefined}>{done ? <Check aria-label={t("progress.reached")} /> : <Trophy aria-hidden />}<b>{amountOfMark(kind, count)}</b><small>{t("progress.points", { count: points })}</small></li>;
        })}
      </ul>
    </section>
  );
}

/** Said where something is still locked, with the way to open it. */
export function Locked({ step, onSee }: { step: StepId; onSee: (step: StepId) => void }) {
  return <p className="locked"><Lock aria-hidden /><span>{t("lock.text", { step: stepTitle(step) })} <button type="button" className="link" onClick={() => onSee(step)}>{t("lock.see")}</button></span></p>;
}
