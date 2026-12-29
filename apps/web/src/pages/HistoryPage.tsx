import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { GAMES } from "@isputnik/games-engine";
import { fetchHistory, fetchMyStats, type HistoryItem, type MyStats } from "../api";
import { MyStatsSummary } from "./MyStatsSummary";
import { CATALOG } from "../games/catalog";
import { computerAt } from "../games/chess/levelText";
import { Choice } from "../shared/Choice";
import { MessageBox } from "../shared/MessageBox";
import { follow, href } from "../router";

const LEVEL_LABEL = { easy: "chess.setup.levelEasy", normal: "chess.setup.levelNormal", hard: "chess.setup.levelHard" } as const;
const REASONS = new Set(["resigned", "timeout", "agreed", "checkmate"]);

/** Where a game is stepped through: chess has its own review (with the
 *  coach); the other games' online matches open the shared one. */
export function historyItemHref(item: Pick<HistoryItem, "source" | "id" | "game">): string {
  if (item.source === "record") return href(`${item.game}/review/${item.id}`);
  return href(`${item.game}/review/m/${item.id}`);
}

// My stats: the member's numbers (MyStatsSummary), then their game history:
// every finished game of the member's, of every board game, newest first — online matches, chess on one device, and the other games
// against the computer (their result only: those moves were never kept). A
// game with its moves opens to be stepped through.
export function HistoryPage({ game: initial }: { game: string | null }) {
  const { t, i18n } = useTranslation();
  const [game, setGame] = useState<string | null>(() => new URLSearchParams(window.location.search).get("game") ?? initial);
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<MyStats | null>(null);
  const listRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    const now = new Date();
    // The numbers wait quietly if they fail: the list below says what went wrong.
    fetchMyStats(new Date(now.getFullYear(), now.getMonth(), 1).toISOString()).then((next) => live && setStats(next), () => undefined);
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    setItems(null);
    setError(null);
    fetchHistory(game ?? undefined).then(
      (list) => live && setItems(list),
      (failure: unknown) => live && setError(failure instanceof Error ? failure.message : String(failure))
    );
    return () => {
      live = false;
    };
  }, [game]);

  const games = GAMES.map((entry) => entry.id).filter((id) => CATALOG[id]);
  const gameName = (id: string) => (CATALOG[id] ? t(CATALOG[id].name) : id);

  const outcome = (item: HistoryItem): { text: string; tone: "won" | "lost" | "drawn" | "neutral" } => {
    if (item.result === "won") return { text: t("history.won"), tone: "won" };
    if (item.result === "lost") return { text: t("history.lost"), tone: "lost" };
    if (item.result === "drawn") return { text: t("history.drawn"), tone: "drawn" };
    // Two at one screen: the member played both sides; say which side won.
    return { text: t("history.sideWon", { side: t(item.winner === 0 ? "chess.players.white" : "chess.players.black") }), tone: "neutral" };
  };
  const against = (item: HistoryItem) => {
    if (item.mode === "online") return t(item.opponentGuest ? "history.vsGuest" : "history.vs", { name: item.opponent ?? "?" });
    if (item.mode === "local") return t("history.local");
    if (item.strength !== null) return t("history.vs", { name: computerAt(item.strength, t) });
    return t("history.vs", { name: item.level ? t("history.computer", { level: t(LEVEL_LABEL[item.level]) }) : t("chess.players.computer") });
  };
  const when = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: "numeric", month: "short", year: "numeric" });
  const details = (item: HistoryItem) => {
    const parts = [when(item.finishedAt)];
    if (item.moveCount !== null) {
      // Chess counts a move as one by each side.
      parts.push(t("history.moves", { count: item.game === "chess" ? Math.ceil(item.moveCount / 2) : item.moveCount }));
    }
    if (item.reason && REASONS.has(item.reason)) parts.push(t(`history.reason.${item.reason as "resigned" | "timeout" | "agreed" | "checkmate"}`));
    if (item.ratingChange !== null) parts.push(t("history.rating", { change: item.ratingChange > 0 ? `+${item.ratingChange}` : String(item.ratingChange) }));
    if (!item.replayable) parts.push(t("history.notKept"));
    return parts.join(" · ");
  };

  const choose = (next: string | null) => {
    setGame(next);
    const url = next ? `${href("stats")}?game=${encodeURIComponent(next)}` : href("stats");
    window.history.replaceState(null, "", url);
  };

  return (
    <section className="chess-page my-games history-page">
      <header className="page-head page-head-row">
        <a className="text-link" href={href()} onClick={(event) => follow(event, href())}>
          <ArrowLeft size={16} aria-hidden="true" /> {t("app.allGames")}
        </a>
        <h1>{t("myStats.title")}</h1>
      </header>
      {stats && (
        <MyStatsSummary
          stats={stats}
          onGame={(next) => {
            choose(next);
            listRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
          }}
        />
      )}
      <h2 ref={listRef} className="lobby-section-title my-stats-history-title">{t("history.title")}</h2>
      <Choice
        label={t("history.filter")}
        value={game}
        options={[{ value: null, label: t("history.all") }, ...games.map((id) => ({ value: id, label: gameName(id) }))]}
        onChange={choose}
      />
      {error && <MessageBox tone="error" title={t("history.error")}>{error}</MessageBox>}
      {!items && !error && <p className="muted">{t("history.loading")}</p>}
      {items && items.length === 0 && <p className="muted">{game ? t("history.emptyGame", { game: gameName(game) }) : t("history.empty")}</p>}
      {items && items.length > 0 && (
        <ul className="recent-list my-games-list">
          {items.map((item) => {
            const result = outcome(item);
            const body = (
              <>
                <span className={`my-games-result is-${result.tone}`}>{result.text}</span>
                <span className="recent-row-main">
                  <span>{gameName(item.game)} · {against(item)}</span>
                  <span className="muted">{details(item)}</span>
                </span>
              </>
            );
            if (!item.replayable) {
              return <li key={`${item.source}-${item.id}`}><div className="recent-row my-games-row is-static">{body}</div></li>;
            }
            const to = historyItemHref(item);
            return (
              <li key={`${item.source}-${item.id}`}>
                <a className="recent-row my-games-row" href={to} onClick={(event) => follow(event, to)}>
                  {body}
                  <ChevronRight size={18} aria-hidden="true" className="muted" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
