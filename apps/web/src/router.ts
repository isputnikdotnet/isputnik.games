import { useEffect, useState } from "react";

export const BASE = "/games";

export type Route =
  | { name: "lobby" }
  | { name: "game"; gameId: string }
  | { name: "match"; gameId: string; matchId: string }
  | { name: "puzzles" }
  | { name: "history"; game: string | null }
  | { name: "review"; source: "record" | "match"; id: string }
  | { name: "matchReview"; gameId: string; matchId: string }
  | { name: "recordReview"; gameId: string; recordId: string }
  | { name: "football"; world: string | null; section: FootballSection; fixture: number | null }
  | { name: "aviation"; designer: boolean }
  | { name: "notFound" };

/** Football Dynasty's pages inside a world (docs/football-plan.md › Interface). */
export const FOOTBALL_SECTIONS = ["club", "squad", "tactics", "training", "transfers", "fixtures", "competitions", "finances", "ground", "board"] as const;
export type FootballSection = (typeof FOOTBALL_SECTIONS)[number] | "match" | "library";

const ID = /^[A-Za-z0-9_-]+$/;

/** Game ids that were renamed: an old address (a bookmark, a card on the home
 *  app from before its upgrade) opens the game under its new id. */
const RENAMED_GAMES: Record<string, string> = { seabattle: "starbattle" };

export function parseRoute(pathname: string): Route {
  let rest = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname;
  rest = rest.replace(/^\/+|\/+$/g, "");
  if (rest === "") return { name: "lobby" };
  const parts = rest.split("/");
  // /games/stats — My stats: the member's numbers, then every finished game of theirs;
  // /games/history, its older address, opens the same page.
  if (rest === "stats" || rest === "history") return { name: "history", game: null };
  // /games/football — the member's worlds; /games/football/library the family's
  // rosters; /games/football/w/<id>[/<section>] a world's pages;
  // /games/football/w/<id>/match/<fixture> one match.
  if (parts[0] === "football") {
    if (parts.length === 1) return { name: "football", world: null, section: "club", fixture: null };
    if (parts.length === 2 && parts[1] === "library") return { name: "football", world: null, section: "library", fixture: null };
    if (parts[1] !== "w" || !parts[2] || !ID.test(parts[2])) return { name: "notFound" };
    if (parts.length === 3) return { name: "football", world: parts[2], section: "club", fixture: null };
    if (parts.length === 4 && (FOOTBALL_SECTIONS as readonly string[]).includes(parts[3])) {
      return { name: "football", world: parts[2], section: parts[3] as FootballSection, fixture: null };
    }
    if (parts.length === 5 && parts[3] === "match" && /^\d+$/.test(parts[4])) {
      return { name: "football", world: parts[2], section: "match", fixture: Number(parts[4]) };
    }
    return { name: "notFound" };
  }
  // /games/aviation — the member's airline; /games/aviation/designer where they draw aircraft.
  if (rest === "aviation" || rest === "aviation/designer") return { name: "aviation", designer: parts.length === 2 };
  if (parts[0] === "aviation") return { name: "notFound" };
  const gameId = RENAMED_GAMES[parts[0]] ?? parts[0];
  if (!/^[a-z][a-z0-9-]*$/.test(gameId)) return { name: "notFound" };
  if (parts.length === 1) return { name: "game", gameId };
  // /games/chess/puzzles — chess puzzles.
  if (parts.length === 2 && gameId === "chess" && parts[1] === "puzzles") return { name: "puzzles" };
  // /games/chess/games — chess's own My games, now History showing chess;
  // /games/chess/review/<id> a game kept from one device,
  // /games/chess/review/m/<match id> an online one, to step through.
  if (parts.length === 2 && gameId === "chess" && parts[1] === "games") return { name: "history", game: "chess" };
  if (parts.length === 3 && gameId === "chess" && parts[1] === "review" && ID.test(parts[2])) return { name: "review", source: "record", id: parts[2] };
  if (parts.length === 4 && gameId === "chess" && parts[1] === "review" && parts[2] === "m" && ID.test(parts[3])) return { name: "review", source: "match", id: parts[3] };
  // /games/<game>/review/m/<match id> — a finished online match of another game, to step through.
  if (parts.length === 4 && parts[1] === "review" && parts[2] === "m" && ID.test(parts[3])) return { name: "matchReview", gameId, matchId: parts[3] };
  // /games/<game>/review/<id> — one played on the member's device.
  if (parts.length === 3 && parts[1] === "review" && ID.test(parts[2])) return { name: "recordReview", gameId, recordId: parts[2] };
  // /games/<game>/m/<match id> — an online match.
  if (parts.length === 3 && parts[1] === "m" && ID.test(parts[2])) return { name: "match", gameId, matchId: parts[2] };
  return { name: "notFound" };
}

/** An in-app address: href("dots") → "/games/dots". */
export function href(path = ""): string {
  return path ? `${BASE}/${path}` : `${BASE}/`;
}

/** A Football Dynasty address: the worlds, a world's section, or one match. */
export function footballHref(world?: string, section: FootballSection = "club", fixture?: number): string {
  if (!world) return href(section === "library" ? "football/library" : "football");
  if (section === "match" && fixture !== undefined) return href(`football/w/${world}/match/${fixture}`);
  return href(section === "club" ? `football/w/${world}` : `football/w/${world}/${section}`);
}

export const aviationHref = (designer = false): string => href(designer ? "aviation/designer" : "aviation");

export function matchHref(gameId: string, matchId: string): string {
  return href(`${gameId}/m/${matchId}`);
}

const listeners = new Set<() => void>();

export function navigate(to: string): void {
  if (window.location.pathname === to) return;
  window.history.pushState(null, "", to);
  listeners.forEach((listener) => listener());
}

/** Click handler for an in-app link: SPA navigation unless the click asks for a
 *  new tab (modifier keys, middle button). */
export function follow(event: React.MouseEvent<HTMLAnchorElement>, to: string): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(to);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.pathname));
    listeners.add(update);
    window.addEventListener("popstate", update);
    return () => {
      listeners.delete(update);
      window.removeEventListener("popstate", update);
    };
  }, []);
  return route;
}
