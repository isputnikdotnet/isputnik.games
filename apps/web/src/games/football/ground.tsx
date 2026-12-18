import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, type GroundProject, type GroundView } from "./api";
import { useLoad } from "./FootballPage";
import { money } from "./parts";
import { useRefusal } from "./refusals";
import { GroundPicture } from "./Stadium";

// The ground (docs/football-plan.md › Stadiums): what the club has built, the
// crowds it draws, and building it up one side, roof or level at a time.

type Project = GroundView["projects"][number];
const SIDES = [0, 1, 2, 3] as const;

function useProjectName() {
  const { t } = useTranslation();
  return (project: GroundProject, item?: Project) => {
    switch (project.kind) {
      case "stand":
        return t("football.ground.projects.stand", { side: t(`football.ground.sides.${project.side}`), size: t(`football.ground.sizes.${(item?.size ?? 1) as 0 | 1 | 2 | 3 | 4}`) });
      case "roof":
        return t("football.ground.projects.roof", { side: t(`football.ground.sides.${project.side}`) });
      case "floodlights":
        return t("football.ground.projects.floodlights");
      case "training":
        return t("football.ground.projects.training", { level: item?.level ?? 0 });
      case "academy":
        return t("football.ground.projects.academy", { level: item?.level ?? 0 });
    }
  };
}

export function GroundSection({ worldId, version, onChanged }: { worldId: string; version: number; onChanged: () => void }) {
  const { t, i18n } = useTranslation();
  const refusal = useRefusal();
  const projectName = useProjectName();
  const [changed, setChanged] = useState(0);
  const { data, error } = useLoad(() => footballApi.ground(worldId), [worldId, version, changed]);
  const [building, setBuilding] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) return <MessageBox tone="error" title={t("football.ground.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const name = i18n.language.startsWith("ru") ? data.name.ru : data.name.en;
  const count = (n: number) => n.toLocaleString(i18n.language);
  const works = data.works;
  const worksName = works
    ? works.kind === "stand" ? projectName({ kind: "stand", side: works.side }, { project: { kind: "stand", side: works.side }, cost: works.cost, dates: 0, size: works.size, added: 0 })
      : works.kind === "roof" ? projectName({ kind: "roof", side: works.side })
      : works.kind === "training" ? projectName({ kind: "training" }, { project: { kind: "training" }, cost: works.cost, dates: 0, level: works.level, added: 0 })
      : projectName({ kind: "floodlights" })
    : null;

  return (
    <div className="fb-grid">
      {notice && <div className="fb-wide"><MessageBox tone="success" title={notice} /></div>}

      <article className="fb-card fb-wide fb-ground-hero">
        <GroundPicture stage={data.stage} photo={data.photo} />
        <div className="fb-ground-caption">
          <span className="fb-eyebrow">{t(`football.ground.stages.${data.stage}`)}</span>
          <h2>{name}</h2>
          <p>{t("football.ground.capacityLine", { count: data.capacity, seats: count(data.capacity) })}</p>
        </div>
      </article>

      <article className="fb-card">
        <h2>{t("football.ground.crowds")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.ground.capacity")}</dt>
          <dd>{count(data.capacity)}{data.inUse < data.capacity && <span className="muted"> · {t("football.ground.inUse", { seats: count(data.inUse) })}</span>}</dd>
          <dt>{t("football.ground.average")}</dt>
          <dd>{data.averageCrowd === null ? "–" : count(data.averageCrowd)}</dd>
          <dt>{t("football.ground.limit")}</dt>
          <dd>{count(data.crowdLimit)}</dd>
          <dt>{t("football.ground.upkeep")}</dt>
          <dd>{money(data.upkeep)}</dd>
          <dt>{t("football.ground.trainingGround")}</dt>
          <dd>{t("football.ground.level", { level: data.trainingGround, max: data.trainingMax })}</dd>
          <dt>{t("football.ground.academy")}</dt>
          <dd>{t("football.ground.level", { level: data.academy, max: data.academyMax })}</dd>
        </dl>
        <p className="muted">{data.crowdLimit < data.capacity ? t("football.ground.limitHintFull") : t("football.ground.limitHint")}</p>
      </article>

      <article className="fb-card">
        <h2>{t("football.ground.plan")}</h2>
        <GroundPlan stands={data.stands} floodlights={data.floodlights} building={works && (works.kind === "stand" || works.kind === "roof") ? works.side : null} />
        <ul className="fb-stand-list">
          {SIDES.map((side) => (
            <li key={side}>
              <span>{t(`football.ground.sides.${side}`)}</span>
              <span className="muted">
                {t(`football.ground.sizes.${data.stands[side].size}`)}
                {data.stands[side].size > 0 && !data.stands[side].roof ? ` · ${t("football.ground.open")}` : ""}
              </span>
              <strong>{count(data.stands[side].seats)}</strong>
            </li>
          ))}
        </ul>
        <p className="muted">{data.floodlights ? t("football.ground.lights") : t("football.ground.noLights")}</p>
      </article>

      <article className="fb-card fb-wide">
        <h2>{t("football.ground.building")}</h2>
        {works ? (
          <MessageBox tone="info" title={t("football.ground.underWay", { what: worksName })}>
            {t("football.ground.datesLeft", { count: works.left })}
            {works.kind === "stand" ? ` ${t("football.ground.halfSide")}` : ""}
          </MessageBox>
        ) : (
          <p className="muted">{t("football.ground.buildLead", { cash: money(data.cash) })}</p>
        )}
        {failure && <MessageBox tone="error" title={t("football.ground.buildFailed")}>{failure}</MessageBox>}
        <div className="fb-table-wrap">
          <table className="fb-table">
            <thead>
              <tr>
                <th>{t("football.ground.project")}</th>
                <th className="num">{t("football.ground.adds")}</th>
                <th className="num">{t("football.ground.cost")}</th>
                <th className="num">{t("football.ground.takes")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.projects.map((item) => (
                <tr key={`${item.project.kind}-${"side" in item.project ? item.project.side : ""}`}>
                  <td>{projectName(item.project, item)}</td>
                  <td className="num">{item.added > 0 ? `+${count(item.added)}` : "–"}</td>
                  <td className={`num${item.cost > data.cash ? " is-bad" : ""}`}>{money(item.cost)}</td>
                  <td className="num">{t("football.ground.dates", { count: item.dates })}</td>
                  <td className="fb-row-actions">
                    <Button variant="secondary" className="fb-row-button" disabled={busy || works !== null || item.cost > data.cash} onClick={() => setBuilding(item)}>
                      {t("football.ground.build")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {building && (
        <Dialog
          title={t("football.ground.buildTitle", { what: projectName(building.project, building) })}
          confirmLabel={busy ? t("football.ground.building_") : t("football.ground.buildConfirm", { cost: money(building.cost) })}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={() => setBuilding(null)}
          onConfirm={async () => {
            setBusy(true);
            setFailure(null);
            setNotice(null);
            try {
              await footballApi.build(worldId, building.project);
              setNotice(t("football.ground.started", { what: projectName(building.project, building) }));
              setChanged((n) => n + 1);
              onChanged();
            } catch (err) {
              setFailure(refusal((err as Error).message));
            } finally {
              setBusy(false);
              setBuilding(null);
            }
          }}
        >
          <p>{t("football.ground.buildBody", { cost: money(building.cost), count: building.dates })}</p>
          {building.project.kind === "stand" && <p className="muted">{t("football.ground.halfSide")}</p>}
        </Dialog>
      )}
    </div>
  );
}

/** The ground from above: the pitch, and each side as deep as its stand. */
function GroundPlan({ stands, floodlights, building }: { stands: GroundView["stands"]; floodlights: boolean; building: number | null }) {
  const { t } = useTranslation();
  const depth = (size: number) => [0, 6, 10, 16, 22][size];
  const fill = (side: number) => (stands[side].roof ? "var(--fb-stand-roof)" : "var(--fb-stand-open)");
  const cls = (side: number) => `fb-plan-stand${building === side ? " is-building" : ""}`;
  // Pitch 120 × 78 inside a 200 × 150 box.
  const x0 = 40, y0 = 36, w = 120, h = 78;
  return (
    <svg className="fb-plan" viewBox="0 0 200 150" role="img" aria-label={t("football.ground.plan")}>
      <rect x={x0} y={y0} width={w} height={h} rx="2" className="fb-plan-pitch" />
      <path d={`M${x0 + w / 2} ${y0}v${h}`} className="fb-plan-line" />
      <circle cx={x0 + w / 2} cy={y0 + h / 2} r="9" className="fb-plan-line" />
      {stands[0].size > 0 && <rect className={cls(0)} fill={fill(0)} x={x0 + 8} y={y0 + h + 3} width={w - 16} height={depth(stands[0].size)} rx="2" />}
      {stands[1].size > 0 && <rect className={cls(1)} fill={fill(1)} x={x0 + 8} y={y0 - 3 - depth(stands[1].size)} width={w - 16} height={depth(stands[1].size)} rx="2" />}
      {stands[2].size > 0 && <rect className={cls(2)} fill={fill(2)} x={x0 - 3 - depth(stands[2].size)} y={y0 + 6} width={depth(stands[2].size)} height={h - 12} rx="2" />}
      {stands[3].size > 0 && <rect className={cls(3)} fill={fill(3)} x={x0 + w + 3} y={y0 + 6} width={depth(stands[3].size)} height={h - 12} rx="2" />}
      {floodlights && [[x0 - 6, y0 - 6], [x0 + w + 6, y0 - 6], [x0 - 6, y0 + h + 6], [x0 + w + 6, y0 + h + 6]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" className="fb-plan-light" />)}
    </svg>
  );
}
