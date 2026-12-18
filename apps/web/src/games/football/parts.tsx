// Small pieces every Football Dynasty page uses: a club's crest drawn from its
// numbers, its name in the reader's language, money, and a table of a tier.
import { createContext, useContext, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import { footballApi, type ClubRef } from "./api";
import { PlayerFace, faceFor } from "./face";

/** The club's name in the interface language. */
export function useClubName() {
  const { i18n } = useTranslation();
  const ru = i18n.language.startsWith("ru");
  return (name: { en: string; ru: string }) => (ru ? name.ru : name.en);
}

/** Money as the game shows it: £1.2M, £340k, £900. */
/** A level as the member sees it: exact, or a scout-less guess as a range. */
export function levelText(row: { level: number; levelRange: [number, number] | null }): string {
  return row.levelRange ? `${row.levelRange[0].toFixed(1)}–${row.levelRange[1].toFixed(1)}` : row.level.toFixed(1);
}

export function money(amount: number): string {
  const sign = amount < 0 ? "−" : "";
  const value = Math.abs(amount);
  if (value >= 1_000_000) return `${sign}£${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 10_000) return `${sign}£${Math.round(value / 1000)}k`;
  return `${sign}£${Math.round(value).toLocaleString("en-GB")}`;
}

// Five shield outlines on a 40 × 48 box.
const SHAPES = [
  "M4 4h32v20c0 12-8 18-16 22C12 42 4 36 4 24z",
  "M20 2l16 6v16c0 12-8 18-16 22C12 42 4 36 4 24V8z",
  "M4 6c8 2 24 2 32 0v22c0 8-8 14-16 18C12 42 4 36 4 28z",
  "M20 2a18 18 0 0 1 0 44a18 18 0 0 1 0-44z",
  "M6 4h28l2 6-2 18c-2 8-8 14-14 18C14 42 8 36 6 28L4 10z"
];

// Plain emblems: a star, a ball, a tower, a wheel, a bird, a ship's wheel, a crown, a lion's head is a trademark risk, so no lions.
const EMBLEMS = [
  "M20 13l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z",
  "M20 14a8 8 0 1 0 .01 0zm0 3l3 2.2-1.1 3.6h-3.8L17 19.2z",
  "M15 30V18h2v-3h2v3h2v-3h2v3h2v12z",
  "M20 13a9 9 0 1 0 .01 0zm0 3a6 6 0 1 1-.01 0zm-1 5h2v2h-2z",
  "M12 24c4-6 10-8 16-6-3 1-5 3-6 6 4 0 6 2 6 4-5-2-11-2-16-4z",
  "M14 16h12l-2 12h-8z",
  "M12 28l2-10 4 5 2-7 2 7 4-5 2 10z"
];

/** The world whose roster pictures (logos, ground photos) the pages show;
 *  null outside a world, where crests are drawn. */
export const PictureWorld = createContext<string | null>(null);

/** A picture a world's roster named, or null outside a world. */
export function usePictureUrl(name: string | null | undefined): string | null {
  const worldId = useContext(PictureWorld);
  return worldId && name ? footballApi.pictureUrl(worldId, name) : null;
}

export function Crest({ crest, size = 28, title }: { crest: Football.Crest; size?: number; title?: string }) {
  const logo = usePictureUrl(crest.logo);
  const [failed, setFailed] = useState(false);
  if (logo && !failed) {
    return <img className="fb-crest fb-logo" src={logo} width={size} height={(size * 48) / 40} alt={title ?? ""} aria-hidden={title ? undefined : true} loading="lazy" onError={() => setFailed(true)} />;
  }
  return <DrawnCrest crest={crest} size={size} title={title} />;
}

export function DrawnCrest({ crest, size, title }: { crest: Football.Crest; size: number; title?: string }) {
  const id = useId().replace(/:/g, "");
  const shape = SHAPES[crest.shape % SHAPES.length];
  const emblem = EMBLEMS[crest.emblem % EMBLEMS.length];
  return (
    <svg className="fb-crest" width={size} height={(size * 48) / 40} viewBox="0 0 40 48" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <clipPath id={`c${id}`}>
          <path d={shape} />
        </clipPath>
      </defs>
      <g clipPath={`url(#c${id})`}>
        <rect width="40" height="48" fill={crest.primary} />
        {crest.pattern === 1 && [8, 18, 28].map((x) => <rect key={x} x={x} width="5" height="48" fill={crest.secondary} />)}
        {crest.pattern === 2 && <rect x="20" width="20" height="48" fill={crest.secondary} />}
        {crest.pattern === 3 && <rect y="8" width="40" height="6" fill={crest.secondary} />}
      </g>
      <path d={shape} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="1.5" />
      <path d={emblem} fill={crest.pattern === 0 ? crest.secondary : "#fff"} stroke="rgba(0,0,0,.35)" strokeWidth=".6" />
    </svg>
  );
}

export function ClubLabel({ club, short = false, size = 20 }: { club: ClubRef | undefined; short?: boolean; size?: number }) {
  const name = useClubName();
  if (!club) return null;
  return (
    <span className="fb-club-label">
      <Crest crest={club.crest} size={size} />
      <span>{short ? club.short : name(club.name)}</span>
    </span>
  );
}

export const clubMap = (clubs: ClubRef[]) => new Map(clubs.map((c) => [c.id, c]));

/** A tier's league table; the member's club stands out, the promotion and
 *  relegation places are marked. */
export function LeagueTable({ rows, clubs, mine, tier, compact = false }: { rows: Football.TableRow[]; clubs: Map<number, ClubRef>; mine: number | null; tier: number; compact?: boolean }) {
  const { t } = useTranslation();
  const up = tier === 1 ? 0 : tier === 4 ? 3 : 2;
  const playoff = tier === 1 ? [0, 0] : tier === 4 ? [4, 7] : [3, 6];
  const down = tier === 4 ? 0 : tier === 3 ? 4 : 3;
  return (
    <table className={`fb-table${compact ? " is-compact" : ""}`}>
      <thead>
        <tr>
          <th className="num">#</th>
          <th>{t("football.table.club")}</th>
          <th className="num">{t("football.table.played")}</th>
          {!compact && <th className="num">{t("football.table.won")}</th>}
          {!compact && <th className="num">{t("football.table.drawn")}</th>}
          {!compact && <th className="num">{t("football.table.lost")}</th>}
          <th className="num">{t("football.table.diff")}</th>
          <th className="num">{t("football.table.points")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const place = index + 1;
          const zone = place <= up ? "is-up" : place >= playoff[0] && place <= playoff[1] && playoff[0] ? "is-playoff" : place > rows.length - down ? "is-down" : "";
          return (
            <tr key={row.club} className={[zone, row.club === mine ? "is-mine" : ""].filter(Boolean).join(" ")}>
              <td className="num">{place}</td>
              <td><ClubLabel club={clubs.get(row.club)} size={16} /></td>
              <td className="num">{row.played}</td>
              {!compact && <td className="num">{row.won}</td>}
              {!compact && <td className="num">{row.drawn}</td>}
              {!compact && <td className="num">{row.lost}</td>}
              <td className="num">{row.goalsFor - row.goalsAgainst > 0 ? "+" : ""}{row.goalsFor - row.goalsAgainst}</td>
              <td className="num strong">{row.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The tier's name, as the plan names the four divisions. */
/** What a match is part of: a division's name, the playoffs, or a cup and its round. */
export function useCompetitionName() {
  const { t } = useTranslation();
  const tierName = useTierName();
  return (fixture: { competition: string; tier: number; round?: string; leg?: number }): string => {
    if (fixture.competition === "league") return tierName(fixture.tier);
    if (fixture.competition === "playoff") return `${tierName(fixture.tier)} · ${t("football.fixtures.playoff")}`;
    const round = t(`football.cups.rounds.${fixture.round as "r1"}`);
    const leg = fixture.leg ? ` · ${t("football.cups.leg", { leg: fixture.leg })}` : "";
    return `${t(`football.cups.${fixture.competition as Football.Cup}`)} · ${round}${leg}`;
  };
}

/** A nationality's name (FIFA's three-letter code); an unknown code as it is. */
export function useNationName() {
  const { t } = useTranslation();
  return (code: string) => t(`football.nations.${code as "ENG"}`, { defaultValue: code });
}

export function useTierName() {
  const { t } = useTranslation();
  return (tier: number) => t(`football.tiers.${tier as 1 | 2 | 3 | 4}`);
}

/** A player's picture: the photo an imported roster gave him, or else his
 *  drawn face (face.tsx), also when the photo was never uploaded. */
export function PlayerPhoto({ worldId, player, size }: { worldId: string; player: { id: number; age: number; photo: string | null }; size: number }) {
  const [failed, setFailed] = useState(false);
  if (!player.photo || failed) return <PlayerFace look={faceFor(worldId, player.id, player.age)} size={size} />;
  return <img className="fb-photo" src={footballApi.pictureUrl(worldId, player.photo)} width={size} height={size} alt="" loading="lazy" onError={() => setFailed(true)} />;
}
