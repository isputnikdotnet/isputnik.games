import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BellRing, Briefcase, ChartColumn, ChevronRight, CloudDownload, CircleCheck, Cpu, Gamepad2, Globe, History, Hourglass, Info, Joystick, Puzzle, UserPlus, Users, type LucideIcon } from "lucide-react";
import { answerMatch, fetchMatches, fetchMyStats, fetchStats, type FamilyStats, type MatchSummary, type MyStats } from "../api";
import { follow, href, matchHref, navigate } from "../router";
import { useOffline, useSession } from "../session";
import { useOfflineReadiness } from "../offline";
import { ago } from "../shared/ago";
import { Avatar } from "../shared/Avatar";
import { Button } from "../shared/Button";
import { MessageBox } from "../shared/MessageBox";
import { PhoneSoundToggle } from "../shared/SoundToggle";
import { useNewcomerCue } from "../shared/useGameSounds";
import { CATALOG, LOBBY_GAME_IDS, isNew, type GameMode } from "../games/catalog";
import { GamePreview } from "../games/previews";
import { InviteDialog } from "./InviteDialog";
import { Leaderboard, MyStatsCard } from "./LobbyStats";
import { MATCHES_ANCHOR } from "../shared/MobileNav";
import { scoreText } from "../shared/score";
import { Skyline } from "../shared/Skyline";

/** "alpha" / "beta" in the interface language; anything else as the server says it. */
function stageLabel(stage: string, t: (key: "lobby.stageAlpha" | "lobby.stageBeta") => string): string {
  if (stage === "alpha") return t("lobby.stageAlpha");
  if (stage === "beta") return t("lobby.stageBeta");
  return stage;
}

const MODE_ICONS: Record<GameMode, LucideIcon> = { computer: Cpu, local: Users, online: Globe, arcade: Joystick, puzzle: Puzzle, career: Briefcase };

/** How many finished matches the lobby lists. */
const RECENT = 5;

/** Midnight on the 1st where the reader is: where their "this month" begins. */
function localMonthStart(now = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

// The lobby, in the order a member needs it: what waits on them (an
// invitation to answer, a match where it is their move), then the games to
// start, then how the last ones went. Each game card says at a glance what is
// going on in it — your move online, a game under way on this device.
export function LobbyPage() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const offline = useOffline();
  const readiness = useOfflineReadiness();
  const myId = session.status === "ready" ? session.user.id : "";
  const myName = session.status === "ready" ? session.user.name : "";
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [inviting, setInviting] = useState<{ game?: string } | null>(null);
  const [stats, setStats] = useState<FamilyStats | null>(null);
  const [myStats, setMyStats] = useState<MyStats | null>(null);

  const load = useCallback(async () => {
    try {
      setMatches(await fetchMatches());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // Offline there is nobody to ask; the list comes back with the connection.
    if (offline) return;
    void load();
    // A member who left the tab open sees a new invitation without a reload.
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load, offline]);

  // The results change only when a match ends: they are fetched once the list
  // is in, and again when a match in it has finished since — not with every poll.
  // If they fail, the panels wait and the rest of the lobby stands.
  const finishedKey = matches ? matches.filter((m) => m.status === "finished").map((m) => m.id).join(",") : null;
  useEffect(() => {
    if (finishedKey === null) return;
    let current = true;
    fetchStats(localMonthStart()).then((next) => { if (current) setStats(next); }, () => undefined);
    fetchMyStats(localMonthStart()).then((next) => { if (current) setMyStats(next); }, () => undefined);
    return () => {
      current = false;
    };
  }, [finishedKey]);

  const answer = async (match: MatchSummary, what: "accept" | "decline") => {
    try {
      await answerMatch(match.id, what);
      if (what === "accept") navigate(matchHref(match.game, match.id));
      else await load();
    } catch {
      setFailed(true);
    }
  };

  const mySeat = (match: MatchSummary) => (match.players[0].id === myId ? 0 : 1);
  const opponentOf = (match: MatchSummary) => match.players[mySeat(match) === 0 ? 1 : 0];
  const gameName = (game: string) => (CATALOG[game] ? t(CATALOG[game].name) : game);
  const when = (iso: string) => ago(iso, i18n.language);
  const scoreOf = (match: MatchSummary) => scoreText(match, t);

  const list = matches ?? [];
  const received = list.filter((m) => m.status === "invited" && m.createdBy !== myId);
  const sent = list.filter((m) => m.status === "invited" && m.createdBy === myId);
  const mine = list.filter((m) => m.status === "playing" && m.turn === mySeat(m));
  useNewcomerCue(matches && received.map((m) => m.id), "invite");
  useNewcomerCue(matches && mine.map((m) => m.id), "yourMove");
  const theirs = list.filter((m) => m.status === "playing" && m.turn !== mySeat(m));
  const finished = list.filter((m) => m.status === "finished").slice(0, RECENT);
  const waiting = received.length + mine.length;

  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? "lobby.greeting.morning" : hour >= 12 && hour < 18 ? "lobby.greeting.afternoon" : "lobby.greeting.evening";

  const resultOf = (match: MatchSummary): { text: string; tone: "won" | "lost" | "draw" } => {
    if (match.winner === null) return { text: t("match.draw"), tone: "draw" };
    return match.winner === mySeat(match)
      ? { text: t("match.won"), tone: "won" }
      : { text: t("match.lost", { name: opponentOf(match).name }), tone: "lost" };
  };

  const link = (to: string, className: string, children: React.ReactNode) => (
    <a className={className} href={to} onClick={(event) => follow(event, to)}>{children}</a>
  );

  return (
    <section className="lobby">
      <header className="lobby-head">
        <div className="page-head">
          <h1>{t("lobby.title")}</h1>
          <p className="muted lobby-lead">
            {myName && `${t(greeting, { name: myName })} `}
            {waiting > 0 ? t("lobby.waitingCount", { count: waiting }) : t("lobby.lead")}
          </p>
        </div>
        <div className="lobby-head-actions">
          <PhoneSoundToggle />
          {/* On a phone only its icon: the label stays for screen readers. */}
          <a className="secondary-button lobby-my-stats" href={href("stats")} title={t("lobby.myStats")} onClick={(event) => follow(event, href("stats"))}>
            <ChartColumn size={16} aria-hidden="true" /> <span className="lobby-my-stats-label">{t("lobby.myStats")}</span>
          </a>
          <Button variant="primary" onClick={() => setInviting({})} disabled={offline}>
            <UserPlus size={16} aria-hidden="true" /> {t("lobby.online.invite")}
          </Button>
        </div>
      </header>

      {offline && <MessageBox tone="info" title={t("app.offlineTitle")}>{t("app.offlineBody")}</MessageBox>}

      <div className="lobby-body">
        <div className="lobby-main">
          <p className="lobby-tip">
            <Users size={20} aria-hidden="true" />
            <span>{t("lobby.tip")}</span>
            <Info className="lobby-tip-info" size={18} aria-hidden="true" />
          </p>
          {/* One card, lit while something waits: the hourglass when nothing
              does, the bell when an invitation or a move is the member's. */}
          <section className={`lobby-waiting${waiting > 0 ? " is-due" : ""}`} id={MATCHES_ANCHOR} aria-labelledby="lobby-waiting-title">
            <Skyline />
            <span className="lobby-waiting-icon" aria-hidden="true">
              {waiting > 0 ? <BellRing size={22} /> : <Hourglass size={22} />}
            </span>
            <div className="lobby-waiting-body">
              <h2 id="lobby-waiting-title" className="lobby-section-title">
                {t("lobby.waiting.title")}
                {waiting > 0 && <span className="lobby-count">{waiting}</span>}
              </h2>
              {failed && !offline && <MessageBox tone="error" title={t("lobby.online.loadFailed")} />}
              {offline && !matches && <p className="muted">{t("lobby.online.offline")}</p>}
              {matches && waiting === 0 && (!failed || offline) && (
                <p className="muted">
                  {list.length === 0 ? t("lobby.online.empty") : t("lobby.waiting.none")}
                  <span className="lobby-waiting-nudge"><Gamepad2 size={16} aria-hidden="true" /> {t("lobby.waiting.pickBelow")}</span>
                </p>
              )}
              {waiting > 0 && (
                <ul className="waiting-list">
                  {received.map((match) => (
                    <li key={match.id} className="waiting-card">
                      <Avatar id={opponentOf(match).id} name={opponentOf(match).name} />
                      {link(matchHref(match.game, match.id), "waiting-card-main", (
                        <>
                          <span className="waiting-card-kind">
                            <span className="lobby-pill is-invite">{t("lobby.pill.invitation")}</span> {gameName(match.game)}
                          </span>
                          <strong>{t("lobby.online.from", { name: opponentOf(match).name })}</strong>
                          <span className="muted">{when(match.createdAt)}</span>
                        </>
                      ))}
                      <span className="waiting-card-actions">
                        <Button variant="primary" onClick={() => void answer(match, "accept")}>{t("lobby.online.accept")}</Button>
                        <Button variant="secondary" onClick={() => void answer(match, "decline")}>{t("lobby.online.decline")}</Button>
                      </span>
                    </li>
                  ))}
                  {mine.map((match) => (
                    <li key={match.id} className="waiting-card">
                      <Avatar id={opponentOf(match).id} name={opponentOf(match).name} />
                      {link(matchHref(match.game, match.id), "waiting-card-main", (
                        <>
                          <span className="waiting-card-kind">
                            <span className="lobby-pill is-move">{t("lobby.pill.yourMove", { count: 1 })}</span> {gameName(match.game)}
                          </span>
                          <strong>{t("lobby.online.vs", { name: opponentOf(match).name })}</strong>
                          <span className="muted">{[scoreOf(match), when(match.updatedAt)].filter(Boolean).join(" · ")}</span>
                        </>
                      ))}
                      <span className="waiting-card-actions">
                        {link(matchHref(match.game, match.id), "primary-button", t("lobby.play"))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {theirs.length + sent.length > 0 && (
                <p className="lobby-theirs muted">
                  {t("lobby.waiting.theirs")}{" "}
                  {[...theirs, ...sent].map((match, index) => (
                    <span key={match.id}>
                      {index > 0 && " · "}
                      {link(matchHref(match.game, match.id), "lobby-theirs-link", match.status === "invited"
                        ? t("lobby.waiting.sent", { game: gameName(match.game), name: opponentOf(match).name })
                        : t("lobby.waiting.vs", { game: gameName(match.game), name: opponentOf(match).name }))}
                    </span>
                  ))}
                </p>
              )}
            </div>
          </section>

          <section className="lobby-games" aria-labelledby="lobby-games-title">
            <div className="lobby-games-head">
              <div>
                <h2 id="lobby-games-title" className="lobby-section-title">{t("lobby.games.title")}</h2>
                <p className="muted">{t("lobby.games.lead")}</p>
              </div>
              {/* Every finished game is kept: the way back to them, from the front page. */}
              {link(href("stats"), "text-link lobby-my-games", (
                <><History size={16} aria-hidden="true" /> {t("lobby.games.myGames")}</>
              ))}
            </div>
            <div className="lobby-grid">
              {LOBBY_GAME_IDS.map((gameId) => {
                const entry = CATALOG[gameId];
                if (!entry) return null;
                const to = href(gameId);
                const resuming = entry.inProgress();
                const myMoves = mine.filter((m) => m.game === gameId).length;
                const pills = (
                  <>
                    {myMoves > 0 && <span className="lobby-pill is-move">{t("lobby.pill.yourMove", { count: myMoves })}</span>}
                    {resuming && <span className="lobby-pill is-progress">{t("lobby.pill.inProgress")}</span>}
                  </>
                );
                return (
                  <article key={gameId} className="game-card">
                    {/* The states sit on the picture; on a phone, where the picture
                        is a thumbnail, beside the name instead (the CSS picks one). */}
                    <div className="game-card-top">
                      <div className="game-card-art">
                        <GamePreview game={gameId} />
                        <span className="game-card-pills">{pills}</span>
                        {isNew(entry) && <span className="lobby-pill is-new game-card-new">{t("lobby.pill.new")}</span>}
                      </div>
                      {entry.modes.includes("online") && (
                        <Button
                          variant="icon"
                          className="game-card-invite"
                          aria-label={t("lobby.games.invite")}
                          title={t("lobby.games.inviteHere")}
                          onClick={() => setInviting({ game: gameId })}
                          disabled={offline}
                        >
                          <Users size={16} aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                    <div className="game-card-body">
                      <div className="game-card-title">
                        <h3>{t(entry.name)}</h3>
                        <span className="game-card-pills-inline">
                          {pills}
                          {isNew(entry) && <span className="lobby-pill is-new">{t("lobby.pill.new")}</span>}
                        </span>
                      </div>
                      <p className="muted">{t(entry.summary)}</p>
                      <ul className="game-card-modes" aria-label={t("lobby.games.modes")}>
                        {entry.modes.map((mode) => {
                          const Icon = MODE_ICONS[mode];
                          return <li key={mode} className="lobby-tag"><Icon size={11} aria-hidden="true" /> {t(`lobby.modes.${mode}`)}</li>;
                        })}
                      </ul>
                      <div className="game-card-actions">
                        {link(to, "primary-button game-card-play", resuming ? t("lobby.continue") : t("lobby.play"))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {finished.length > 0 && (
            <section className="lobby-recent" aria-labelledby="lobby-recent-title">
              <h2 id="lobby-recent-title" className="lobby-section-title">{t("lobby.recent.title")}</h2>
              <ul className="recent-list">
                {finished.map((match) => {
                  const result = resultOf(match);
                  return (
                    <li key={match.id}>
                      {link(matchHref(match.game, match.id), "recent-row", (
                        <>
                          <Avatar id={opponentOf(match).id} name={opponentOf(match).name} size={34} />
                          <span className="recent-row-main">
                            <span>{t("lobby.waiting.vs", { game: gameName(match.game), name: opponentOf(match).name })}</span>
                            <span className="muted">{[when(match.finishedAt ?? match.updatedAt), scoreOf(match)].filter(Boolean).join(" · ")}</span>
                          </span>
                          <strong className={`recent-result is-${result.tone}`}>{result.text}</strong>
                          <ChevronRight className="recent-chevron" size={18} aria-hidden="true" />
                        </>
                      ))}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
        {/* The family's results beside it all; below it on a narrow screen. */}
        <aside className="lobby-side">
          <Leaderboard stats={stats} myId={myId} />
          <MyStatsCard mine={myStats} myId={myId} myName={myName} />
        </aside>
      </div>

      <footer className="lobby-foot muted">
        {readiness !== "none" && (
          <p className={`lobby-offline-ready is-${readiness}`} role="status">
            {readiness === "ready" ? <CircleCheck size={14} aria-hidden="true" /> : <CloudDownload size={14} aria-hidden="true" />}
            {readiness === "ready" ? t("lobby.offlineReady") : t("lobby.offlineStoring")}
          </p>
        )}
        {session.status === "ready" && t("lobby.version", { version: session.version })}
        {session.status === "ready" && session.stage && ` · ${stageLabel(session.stage, t)}`}
      </footer>

      {inviting && (
        <InviteDialog
          myId={myId}
          game={inviting.game}
          onClose={() => setInviting(null)}
          onSent={(match) => {
            setInviting(null);
            navigate(matchHref(match.game, match.id));
          }}
        />
      )}
    </section>
  );
}
