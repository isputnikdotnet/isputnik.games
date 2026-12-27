import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import type { PlayerView } from "./api";
import { levelText, PlayerPhoto } from "./parts";

export const ratingTone = (value: number) => value >= 15 ? "elite" : value >= 10 ? "good" : value >= 6 ? "fair" : "low";

export function ConditionMeter({ value }: { value: number }) {
  return <span className={`fb-condition ${value >= 80 ? "is-good" : value >= 60 ? "is-fair" : "is-low"}`}>
    <span className="fb-condition-track" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>
    <strong>{value}</strong>
  </span>;
}

const AXES: Football.Attribute[] = ["pace", "shooting", "passing", "dribbling", "tackling", "strength"];
const KEEPING_AXES: Football.Attribute[] = ["goalkeeping", "positioning", "composure", "passing", "strength", "pace"];

/** Range envelopes use only the disclosed scouting bounds, never hidden ratings. */
export function SkillRadar({ player }: { player: PlayerView }) {
  const { t } = useTranslation();
  const axes = player.position === "GK" ? KEEPING_AXES : AXES;
  const point = (i: number, value: number, radius = 77) => {
    const angle = (i * Math.PI) / 3 - Math.PI / 2;
    return [150 + Math.cos(angle) * radius * value / 20, 116 + Math.sin(angle) * radius * value / 20];
  };
  const polygon = (values: number[]) => values.map((v, i) => point(i, v).join(",")).join(" ");
  return <div className="fb-skill-profile">
    <h3>{t("football.player.skillProfile")}</h3>
    <svg viewBox="0 0 300 236" role="img" aria-label={t("football.player.skillProfile")}>
      <title>{axes.map((attr) => `${t(`football.attrs.${attr}`)}: ${player.ranges ? player.ranges[attr].join("–") : player.attrs[attr]}`).join(", ")}</title>
      {[5, 10, 15, 20].map((value) => <polygon key={value} points={polygon(axes.map(() => value))} className="fb-radar-grid" />)}
      {axes.map((attr, i) => <line key={attr} x1="150" y1="116" x2={point(i, 20)[0]} y2={point(i, 20)[1]} className="fb-radar-grid" />)}
      <polygon className={`fb-radar-area${player.ranges ? " is-estimate" : ""}`} points={polygon(axes.map((attr) => player.ranges ? player.ranges[attr][1] : player.attrs[attr]))} />
      {player.ranges && <polygon className="fb-radar-lower" points={polygon(axes.map((attr) => player.ranges![attr][0]))} />}
      {axes.map((attr, i) => {
        const [x, y] = point(i, 20, 100);
        return <text key={attr} x={x} y={y} textAnchor={i === 0 || i === 3 ? "middle" : i < 3 ? "start" : "end"}>
          {t(`football.attrs.${attr}`)}
          <tspan x={x} dy="15" className="fb-radar-number">{player.ranges ? player.ranges[attr].join("–") : player.attrs[attr]}</tspan>
        </text>;
      })}
    </svg>
    <small>{t(player.ranges ? "football.player.estimatedProfile" : "football.player.attributeScale")}</small>
  </div>;
}

export function PlayerStats({ worldId, player }: { worldId: string; player: PlayerView }) {
  const { t } = useTranslation();
  return <>
    <div className="fb-player-overview">
      <div className="fb-player-card">
        <span className="fb-player-card-position">{t(`football.positions.${player.position}`)}{player.number !== null && <span>#{player.number}</span>}</span>
        <PlayerPhoto worldId={worldId} player={player} size={110} />
        <span className="fb-player-card-name">{player.first}<strong>{player.last}</strong></span>
        <div className="fb-player-level"><strong>{levelText(player)}</strong><span>{t("football.squad.level")}</span></div>
        <div className="fb-player-potential"><span>{t("football.player.potential")}</span><strong>{player.potential.map((n) => n.toFixed(1)).join("–")}</strong></div>
      </div>
      <SkillRadar player={player} />
    </div>
    <div className="fb-player-season">
      {[
        [t("football.squad.apps"), player.stats.apps],
        [t("football.squad.goals"), player.stats.goals],
        [t("football.player.assists"), player.stats.assists],
        [t("football.squad.rating"), player.stats.rating?.toFixed(1) ?? "–"]
      ].map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
    </div>
    <div className="fb-player-readiness">
      <div><span>{t("football.squad.fitness")}</span><ConditionMeter value={player.fitness} /></div>
      <div><span>{t("football.squad.morale")}</span><ConditionMeter value={player.morale} /></div>
    </div>
    {(player.injury > 0 || player.suspension > 0) && <p className="fb-player-unavailable">
      {player.injury > 0 && <span>{t("football.squad.injured", { count: player.injury })}</span>}
      {player.suspension > 0 && <span>{t("football.squad.suspended", { count: player.suspension })}</span>}
    </p>}
  </>;
}
