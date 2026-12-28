import { Suspense, lazy } from "react";
import { useTranslation } from "react-i18next";
import { getArcadeGame, getGame, getSoloGame } from "@isputnik/games-engine";
import { SessionProvider, useSession } from "./session";
import { follow, href, useRoute } from "./router";
import { Shell } from "./shared/Shell";
import { MessageBox } from "./shared/MessageBox";
import { LobbyPage } from "./pages/LobbyPage";
import { GuestLobby } from "./pages/GuestLobby";
import { DotsPage } from "./games/dots/DotsPage";
import { DotsMatchPage } from "./games/dots/DotsMatchPage";
import { StarBattlePage } from "./games/starbattle/StarBattlePage";
import { StarBattleMatchPage } from "./games/starbattle/StarBattleMatchPage";
import { ChessPage } from "./games/chess/ChessPage";
import { ChessPuzzlePage } from "./games/chess/PuzzlePage";
import { ChessReviewPage } from "./games/chess/ReviewPage";
import { HistoryPage } from "./pages/HistoryPage";
import { MatchReviewPage } from "./games/MatchReviewPage";
import { ChessMatchPage } from "./games/chess/ChessMatchPage";
import { DominoesPage } from "./games/dominoes/DominoesPage";
import { DominoesMatchPage } from "./games/dominoes/DominoesMatchPage";
import { SputnikPage } from "./games/sputnik/SputnikPage";
import { TorpedoPage } from "./games/torpedo/TorpedoPage";
import { CrossmathPage } from "./games/crossmath/CrossmathPage";
import { FootballPage } from "./games/football/FootballPage";

import { CheckersPage } from "./games/checkers/CheckersPage";
import { CheckersMatchPage } from "./games/checkers/CheckersMatchPage";

// Its 3D scenes, pictures and texts are large, so they load when it is opened.
const AviationPage = lazy(() => import("./games/aviation/AviationPage"));

function Routes() {
  const route = useRoute();
  const session = useSession();
  const { t } = useTranslation();

  if (session.status === "loading") {
    return <p className="app-status muted">{t("app.loading")}</p>;
  }
  if (session.status === "signed-out") {
    return <MessageBox tone="warning" title={t("app.signedOutTitle")}>{t("app.signedOutBody")}</MessageBox>;
  }
  if (session.status === "unavailable") {
    return <MessageBox tone="error" title={t("app.unavailableTitle")}>{t("app.unavailableBody")}</MessageBox>;
  }

  // With no server, what lives on it says so instead of failing: an online
  // match, the puzzles it deals, the games it keeps for review.
  if (session.offline && (route.name === "match" || route.name === "puzzles" || route.name === "history" || route.name === "review" || route.name === "matchReview" || route.name === "recordReview" || route.name === "football" || route.name === "aviation")) {
    return (
      <section className="offline-page">
        <MessageBox tone="info" title={t("app.offlineNeedsTitle")}>{t("app.offlineNeedsBody")}</MessageBox>
        <p>
          <a className="text-link" href={href()} onClick={(event) => follow(event, href())}>{t("app.allGames")}</a>
        </p>
      </section>
    );
  }

  // A guest's lobby is the one match their link is for; there is nothing else to pick.
  if (route.name === "lobby") return session.user.role === "guest" ? <GuestLobby /> : <LobbyPage />;
  // One page per game, and one per game's online match; the registry says which
  // games exist, this says how each one is played on screen. A new game adds
  // its branches here.
  if (route.name === "game" && getGame(route.gameId)) {
    if (route.gameId === "dots") return <DotsPage />;
    if (route.gameId === "starbattle") return <StarBattlePage />;
    if (route.gameId === "chess") return <ChessPage />;
    if (route.gameId === "checkers") return <CheckersPage />;
    if (route.gameId === "dominoes") return <DominoesPage />;
  }
  // Games for one player have their own registry: they have no matches.
  if (route.name === "game" && getArcadeGame(route.gameId)) {
    if (route.gameId === "sputnik") return <SputnikPage />;
    if (route.gameId === "torpedo") return <TorpedoPage />;
  }
  // Puzzles for one player: no matches and no clock of record.
  if (route.name === "game" && getSoloGame(route.gameId)) {
    if (route.gameId === "crossmath") return <CrossmathPage />;
  }
  // Football Dynasty lives on the server: a career is the member's, not the device's.
  if (route.name === "football") {
    if (session.user.role === "guest") return <MessageBox tone="info" title={t("football.guestTitle")}>{t("football.guestBody")}</MessageBox>;
    return <FootballPage world={route.world} section={route.section} fixture={route.fixture} />;
  }
  // Aviation Dynasty is kept on the server too.
  if (route.name === "aviation") {
    if (session.user.role === "guest") return <MessageBox tone="info" title={t("aviation.guestTitle")}>{t("aviation.guestBody")}</MessageBox>;
    return <Suspense fallback={<p className="app-status muted">{t("app.loading")}</p>}><AviationPage designer={route.designer} /></Suspense>;
  }
  if (route.name === "puzzles") return <ChessPuzzlePage />;
  if (route.name === "history") return <HistoryPage game={route.game} />;
  if (route.name === "review") return <ChessReviewPage source={route.source} id={route.id} />;
  if (route.name === "matchReview" && getGame(route.gameId)) {
    if (route.gameId === "chess") return <ChessReviewPage source="match" id={route.matchId} />;
    return <MatchReviewPage gameId={route.gameId} source="match" id={route.matchId} />;
  }
  if (route.name === "recordReview" && getGame(route.gameId)) return <MatchReviewPage gameId={route.gameId} source="record" id={route.recordId} />;
  if (route.name === "match" && getGame(route.gameId)) {
    if (route.gameId === "dots") return <DotsMatchPage matchId={route.matchId} />;
    if (route.gameId === "starbattle") return <StarBattleMatchPage matchId={route.matchId} />;
    if (route.gameId === "chess") return <ChessMatchPage matchId={route.matchId} />;
    if (route.gameId === "checkers") return <CheckersMatchPage matchId={route.matchId} />;
    if (route.gameId === "dominoes") return <DominoesMatchPage matchId={route.matchId} />;
  }
  return <MessageBox tone="info" title={t("app.notFound")} />;
}

export function App() {
  return (
    <SessionProvider>
      <Shell>
        <Routes />
      </Shell>
    </SessionProvider>
  );
}
