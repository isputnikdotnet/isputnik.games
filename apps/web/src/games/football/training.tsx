import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { follow, footballHref } from "../../router";
import { footballApi, type CoachView } from "./api";
import { useLoad } from "./FootballPage";
import { money } from "./parts";
import { useRefusal } from "./refusals";

// Training (docs/football-plan.md › Training): the club's coaches, what their
// best in each skill comes to, the training's focus and intensity, and the
// coaches free to hire.

const SKILLS: Football.CoachSkill[] = ["development", "fitness", "discipline", "motivation"];
const FOCUSES: Football.TrainingFocus[] = ["balanced", "fitness", "attack", "defence", "technique"];

/** An effect as a change from average: "+12%", "−8%", or "average". */
function useChange() {
  const { t } = useTranslation();
  return (factor: number, lowerIsBetter = false) => {
    const percent = Math.round((factor - 1) * 100);
    if (percent === 0) return { text: t("football.training.average"), good: null as boolean | null };
    return { text: `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`, good: lowerIsBetter ? percent < 0 : percent > 0 };
  };
}

export function TrainingSection({ worldId, version, onChanged }: { worldId: string; version: number; onChanged: () => void }) {
  const { t } = useTranslation();
  const refusal = useRefusal();
  const effect = useChange();
  const [changed, setChanged] = useState(0);
  const { data, error } = useLoad(() => footballApi.training(worldId), [worldId, version, changed]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dismissing, setDismissing] = useState<CoachView | null>(null);

  if (error) return <MessageBox tone="error" title={t("football.training.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;

  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await work();
      setNotice(done);
      setChanged((n) => n + 1);
      onChanged();
    } catch (err) {
      setFailure(refusal((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const train = (next: Partial<Football.Training>) => act(() => footballApi.setTraining(worldId, { ...data.training, ...next }), t("football.training.saved"));
  const full = data.staff.length >= data.staffMax;
  const effects: { key: "growth" | "recovery" | "injuries" | "bench"; lowerIsBetter?: boolean }[] = [
    { key: "growth" }, { key: "recovery" }, { key: "injuries", lowerIsBetter: true }, { key: "bench", lowerIsBetter: true }
  ];

  const skillCells = (coach: CoachView) =>
    SKILLS.map((skill) => (
      <td key={skill} className={`num${coach[skill] >= 15 ? " strong" : ""}`}>{coach[skill]}</td>
    ));

  return (
    <div className="fb-grid">
      {failure && <div className="fb-wide"><MessageBox tone="error" title={t("football.training.refused")}>{failure}</MessageBox></div>}
      {notice && <div className="fb-wide"><MessageBox tone="success" title={notice} /></div>}

      <article className="fb-card">
        <h2>{t("football.training.regime")}</h2>
        <p className="muted">{t("football.training.regimeLead")}</p>
        <Choice<Football.TrainingFocus>
          label={t("football.training.focus")}
          value={data.training.focus}
          options={FOCUSES.map((focus) => ({ value: focus, label: t(`football.training.focuses.${focus}`) }))}
          onChange={(focus) => void train({ focus })}
        />
        <p className="muted fb-hint">{t(`football.training.focusHint.${data.training.focus}`)}</p>
        <Choice<"0" | "1" | "2">
          label={t("football.training.intensity")}
          value={String(data.training.intensity) as "0" | "1" | "2"}
          options={[0, 1, 2].map((n) => ({ value: String(n) as "0" | "1" | "2", label: t(`football.training.intensities.${n as 0 | 1 | 2}`) }))}
          onChange={(value) => void train({ intensity: Number(value) as 0 | 1 | 2 })}
        />
        <p className="muted fb-hint">{t(`football.training.intensityHint.${data.training.intensity}`)}</p>
      </article>

      <article className="fb-card">
        <h2>{t("football.training.effects")}</h2>
        <p className="muted">{t("football.training.effectsLead")}</p>
        <dl className="fb-facts">
          {effects.map(({ key, lowerIsBetter }) => {
            const shown = effect(data.effects[key], lowerIsBetter);
            return (
              <Fragment key={key}>
                <dt>{t(`football.training.effect.${key}`)}</dt>
                <dd className={shown.good === null ? "" : shown.good ? "is-good" : "is-bad"}>{shown.text}</dd>
              </Fragment>
            );
          })}
          <dt>{t("football.training.effect.mood")}</dt>
          <dd className={data.effects.mood > 50 ? "is-good" : data.effects.mood < 50 ? "is-bad" : ""}>{data.effects.mood}</dd>
        </dl>
        <p className="muted">
          {t("football.training.facilities", { level: data.trainingGround.level, max: data.trainingGround.max, count: data.trainingGround.bonus })}{" "}
          {data.trainingGround.level < data.trainingGround.max && (
            <a className="text-link" href={footballHref(worldId, "ground")} onClick={(event) => follow(event, footballHref(worldId, "ground"))}>{t("football.training.buildUp")}</a>
          )}
        </p>
      </article>

      <article className="fb-card fb-wide">
        <h2>{t("football.academy.title")}</h2>
        <p className="muted">
          {t("football.academy.lead", { level: data.academy.level, max: data.academy.max, count: data.academy.intake })}{" "}
          {data.academy.level < data.academy.max && (
            <a className="text-link" href={footballHref(worldId, "ground")} onClick={(event) => follow(event, footballHref(worldId, "ground"))}>{t("football.academy.buildUp")}</a>
          )}
        </p>
        {data.academy.prospects.length === 0 ? (
          <p className="muted">{t("football.academy.none")}</p>
        ) : (
          <>
            <p className="muted">{t("football.academy.choose", { squad: data.academy.squad, max: data.academy.squadMax })}</p>
            <div className="fb-table-wrap">
              <table className="fb-table">
                <thead>
                  <tr>
                    <th>{t("football.academy.prospect")}</th>
                    <th>{t("football.academy.position")}</th>
                    <th className="num">{t("football.training.age")}</th>
                    <th className="num">{t("football.academy.level")}</th>
                    <th className="num">{t("football.academy.potential")}</th>
                    <th className="num">{t("football.training.wage")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.academy.prospects.map((p) => (
                    <tr key={p.id}>
                      <td>{p.first} {p.last}</td>
                      <td>{p.position}</td>
                      <td className="num">{p.age}</td>
                      <td className="num">{p.level.toFixed(1)}</td>
                      <td className="num">{p.potential[0].toFixed(1)}–{p.potential[1].toFixed(1)}</td>
                      <td className="num">{money(p.wage)}</td>
                      <td className="fb-row-actions">
                        <Button variant="secondary" className="fb-row-button" disabled={busy || data.academy.squad >= data.academy.squadMax} onClick={() => void act(() => footballApi.signProspect(worldId, p.id), t("football.academy.signed", { player: p.last }))}>
                          {t("football.academy.sign")}
                        </Button>
                        <Button variant="text" className="fb-row-button" disabled={busy} onClick={() => void act(() => footballApi.releaseProspect(worldId, p.id), t("football.academy.released", { player: p.last }))}>
                          {t("football.academy.release")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </article>

      <article className="fb-card fb-wide">
        <h2>{t("football.training.staff")}</h2>
        <p className="muted">{t("football.training.staffLead", { count: data.staffMax, wages: money(data.wages), budget: money(data.wageBudget) })}</p>
        {data.staff.length === 0 ? (
          <p className="muted">{t("football.training.noStaff")}</p>
        ) : (
          <div className="fb-table-wrap">
            <table className="fb-table">
              <thead>
                <tr>
                  <th>{t("football.training.coach")}</th>
                  <th className="num">{t("football.training.age")}</th>
                  {SKILLS.map((skill) => <th key={skill} className="num">{t(`football.training.skills.${skill}`)}</th>)}
                  <th className="num">{t("football.training.wage")}</th>
                  <th>{t("football.training.until")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr className="fb-best">
                  <td>{t("football.training.best")}</td>
                  <td />
                  {SKILLS.map((skill) => <td key={skill} className="num strong">{data.coaching[skill]}</td>)}
                  <td colSpan={3} />
                </tr>
                {data.staff.map((coach) => (
                  <tr key={coach.id}>
                    <td>{coach.first} {coach.last}</td>
                    <td className="num">{coach.age}</td>
                    {skillCells(coach)}
                    <td className="num">{money(coach.wage)}</td>
                    <td className={coach.canRenew ? "is-bad" : ""}>{coach.canRenew ? t("football.transfers.ending") : t("football.transfers.until", { season: coach.until })}</td>
                    <td className="fb-row-actions">
                      {coach.canRenew && (
                        <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => void act(() => footballApi.renewCoach(worldId, coach.id), t("football.training.renewed", { coach: coach.last }))}>
                          {t("football.training.renew")}
                        </Button>
                      )}
                      <Button variant="text" className="fb-row-button" disabled={busy} onClick={() => setDismissing(coach)}>{t("football.training.dismiss")}</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <article className="fb-card fb-wide">
        <h2>{t("football.training.free")}</h2>
        <p className="muted">{full ? t("football.training.freeFull", { count: data.staffMax }) : t("football.training.freeLead")}</p>
        <div className="fb-table-wrap">
          <table className="fb-table">
            <thead>
              <tr>
                <th>{t("football.training.coach")}</th>
                <th className="num">{t("football.training.age")}</th>
                {SKILLS.map((skill) => <th key={skill} className="num">{t(`football.training.skills.${skill}`)}</th>)}
                <th className="num">{t("football.training.wage")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.free.map((coach) => (
                <tr key={coach.id}>
                  <td>{coach.first} {coach.last}</td>
                  <td className="num">{coach.age}</td>
                  {skillCells(coach)}
                  <td className="num">{money(coach.wage)}</td>
                  <td className="fb-row-actions">
                    <Button variant="secondary" className="fb-row-button" disabled={busy || full} onClick={() => void act(() => footballApi.hireCoach(worldId, coach.id), t("football.training.hired", { coach: coach.last }))}>
                      {t("football.training.hire")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {dismissing && (
        <Dialog
          danger
          title={t("football.training.dismissTitle", { coach: `${dismissing.first} ${dismissing.last}` })}
          confirmLabel={busy ? t("football.training.dismissing") : t("football.training.dismissConfirm")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={() => setDismissing(null)}
          onConfirm={async () => {
            await act(() => footballApi.dismissCoach(worldId, dismissing.id), t("football.training.dismissed", { coach: dismissing.last }));
            setDismissing(null);
          }}
        >
          <p>{dismissing.dismissCost > 0 ? t("football.training.dismissBody", { cost: money(dismissing.dismissCost) }) : t("football.training.dismissFree")}</p>
        </Dialog>
      )}
    </div>
  );
}
