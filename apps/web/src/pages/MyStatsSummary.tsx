import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Crown, Flame, Gamepad2, Puzzle, Trophy } from "lucide-react";
import type { MyStats, Tally } from "../api";
import { Button } from "../shared/Button";
import { CATALOG } from "../games/catalog";

// The top of the My stats page (server my-stats.ts): this month or all time —
// the games played, won, lost and drawn of every kind; the runs of wins; the
// chess and puzzle ratings; which days of the last thirteen weeks had a game;
// each game's own numbers (a row chooses that game for the list below); the
// ways of playing; and the best scores at the games for one player.

type Period = "month" | "all";

export const ACTIVITY_WEEKS = 13;

/** The reader's own day of a moment, as YYYY-MM-DD. */
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Thirteen weeks of days, Monday first, ending with this week; each day with its games. */
export function activityWeeks(recent: string[], today = new Date()): { date: Date; key: string; count: number; future: boolean }[][] {
  const counts = new Map<string, number>();
  for (const iso of recent) {
    const key = dayKey(new Date(iso));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Back to this week's Monday, then twelve weeks more.
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7 * (ACTIVITY_WEEKS - 1));
  const todayKey = dayKey(today);
  const weeks: { date: Date; key: string; count: number; future: boolean }[][] = [];
  let past = true;
  for (let week = 0; week < ACTIVITY_WEEKS; week++) {
    const days = [];
    for (let day = 0; day < 7; day++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + day);
      const key = dayKey(date);
      days.push({ date, key, count: counts.get(key) ?? 0, future: !past });
      if (key === todayKey) past = false;
    }
    weeks.push(days);
  }
  return weeks;
}

const rate = (tally: Pick<Tally, "won" | "played">) => (tally.played > 0 ? Math.round((tally.won / tally.played) * 100) : 0);

export function MyStatsSummary({ stats, onGame }: { stats: MyStats; onGame: (game: string) => void }) {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<Period>("month");
  const shown = stats[period];
  const total = shown.total;
  const weeks = activityWeeks(stats.recent);
  const activeDays = weeks.flat().filter((day) => day.count > 0).length;
  const most = Math.max(1, ...weeks.flat().map((day) => day.count));
  const level = (count: number) => (count === 0 ? 0 : Math.min(4, Math.ceil((count / most) * 4)));
  const shortDate = (date: Date) => date.toLocaleDateString(i18n.language, { day: "numeric", month: "short" });
  const dayDate = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: "numeric", month: "short", year: "numeric" });
  const games = shown.byGame.filter((row) => CATALOG[row.game]);
  const modes = (["online", "computer", "local"] as const).filter((mode) => shown.byMode[mode].played > 0);
  const chess = stats.chessRating;

  return (
    <div className="my-stats">
      <div className="chip-row" role="group" aria-label={t("lobby.board.period")}>
        <Button variant="chip" selected={period === "month"} onClick={() => setPeriod("month")}>{t("lobby.board.month")}</Button>
        <Button variant="chip" selected={period === "all"} onClick={() => setPeriod("all")}>{t("lobby.board.all")}</Button>
      </div>

      <dl className="my-stats-tiles">
        <div>
          <dt><Gamepad2 size={16} aria-hidden="true" className="is-played" /> {t("myStats.played")}</dt>
          <dd>{total.played}</dd>
          <span className="muted">{t("myStats.lostDrawn", { lost: total.lost, drawn: total.drawn })}</span>
        </div>
        <div>
          <dt><Trophy size={16} aria-hidden="true" className="is-won" /> {t("myStats.won")}</dt>
          <dd>{total.won}</dd>
          <span className="muted">{t("myStats.winRate", { rate: rate(total) })}</span>
        </div>
        <div>
          <dt><Flame size={16} aria-hidden="true" className="is-streak" /> {t("myStats.streak")}</dt>
          <dd>{stats.streak}</dd>
          <span className="muted">{t("myStats.bestStreak", { count: stats.bestStreak })}</span>
        </div>
        <div>
          <dt><Crown size={16} aria-hidden="true" className="is-won" /> {t("myStats.chessRating")}</dt>
          <dd>{chess.games > 0 ? chess.rating : "—"}</dd>
          <span className="muted">
            {chess.games > 0
              ? t("myStats.ratedGames", { count: chess.games })
              : t("myStats.notRated")}
          </span>
        </div>
        <div>
          <dt><Puzzle size={16} aria-hidden="true" className="is-played" /> {t("myStats.puzzleRating")}</dt>
          <dd>{stats.puzzles.played > 0 ? stats.puzzles.rating : "—"}</dd>
          <span className="muted">{t("myStats.puzzlesSolved", { solved: stats.puzzles.solved, played: stats.puzzles.played })}</span>
        </div>
      </dl>

      <section className="my-stats-card" aria-labelledby="my-stats-activity">
        <h2 id="my-stats-activity" className="lobby-section-title">{t("myStats.activity")}</h2>
        <p className="muted">{t("myStats.activityLead", { count: stats.recent.length, days: activeDays })}</p>
        <div className="activity-grid" role="img" aria-label={t("myStats.activityLead", { count: stats.recent.length, days: activeDays })}>
          {weeks.map((week) => (
            <div key={week[0].key} className="activity-week">
              {week.map((day) => (
                <span
                  key={day.key}
                  className={`activity-day is-${day.future ? "future" : level(day.count)}`}
                  title={day.future ? undefined : `${shortDate(day.date)}: ${t("myStats.dayGames", { count: day.count })}`}
                />
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="my-stats-card" aria-labelledby="my-stats-games">
        <h2 id="my-stats-games" className="lobby-section-title">{t("myStats.byGame")}</h2>
        {games.length === 0 ? (
          <p className="muted">{period === "month" ? t("myStats.emptyMonth") : t("myStats.emptyAll")}</p>
        ) : (
          <table className="my-stats-table">
            <thead>
              <tr>
                <th scope="col">{t("myStats.game")}</th>
                <th scope="col" className="is-number">{t("myStats.played")}</th>
                <th scope="col" className="is-number">{t("myStats.won")}</th>
                <th scope="col" className="is-number">{t("myStats.lost")}</th>
                <th scope="col" className="is-number">{t("myStats.drawn")}</th>
                <th scope="col">{t("myStats.winRateHead")}</th>
                <th scope="col" className="my-stats-last">{t("myStats.lastPlayed")}</th>
              </tr>
            </thead>
            <tbody>
              {games.map((row) => (
                <tr key={row.game}>
                  <th scope="row">
                    <Button variant="text" onClick={() => onGame(row.game)} title={t("myStats.showGames")}>{t(CATALOG[row.game].name)}</Button>
                  </th>
                  <td className="is-number">{row.played}</td>
                  <td className="is-number">{row.won}</td>
                  <td className="is-number">{row.lost}</td>
                  <td className="is-number">{row.drawn}</td>
                  <td>
                    <span className="my-stats-rate">
                      <span className="month-game-bar" aria-hidden="true"><span style={{ width: `${rate(row)}%` }} /></span>
                      <span className="muted">{rate(row)}%</span>
                    </span>
                  </td>
                  <td className="muted my-stats-last">{dayDate(row.lastPlayed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {modes.length > 0 && (
          <ul className="my-stats-modes">
            {modes.map((mode) => (
              <li key={mode}>
                <strong>{t(`myStats.mode.${mode}`)}</strong>
                <span className="muted">
                  {mode === "local"
                    ? t("myStats.playedOnly", { count: shown.byMode[mode].played })
                    : t("myStats.modeLine", { won: shown.byMode[mode].won, played: shown.byMode[mode].played })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stats.arcade.length > 0 && (
        <section className="my-stats-card" aria-labelledby="my-stats-arcade">
          <h2 id="my-stats-arcade" className="lobby-section-title">{t("myStats.arcade")}</h2>
          <ul className="my-stats-modes">
            {stats.arcade.map((row) => (
              <li key={`${row.game}-${row.variant}`}>
                <strong>{CATALOG[row.game] ? t(CATALOG[row.game].name) : row.game}{row.variant === "A" || row.variant === "B" ? ` · ${row.variant}` : ""}</strong>
                <span className="muted">{t("myStats.arcadeLine", { best: row.best, count: row.played })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
