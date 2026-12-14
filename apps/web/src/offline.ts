import { useEffect, useState } from "react";
import type { MeResponse } from "./api";

// Playing with no connection. Two things let the app start without the server:
// the service worker (sw/worker.js) keeps the page and its code on the device,
// and this keeps who was last signed in, so the lobby opens as them. Guests are
// never remembered: a guest has one online match and nothing to play alone.

const REMEMBERED = "isputnik-games.me";

export function rememberMe(me: MeResponse): void {
  try {
    if (me.user.role === "guest") localStorage.removeItem(REMEMBERED);
    else localStorage.setItem(REMEMBERED, JSON.stringify(me));
  } catch {
    /* private mode */
  }
}

export function recallMe(): MeResponse | null {
  try {
    const me = JSON.parse(localStorage.getItem(REMEMBERED) ?? "null") as MeResponse | null;
    return me && typeof me.user?.id === "string" && typeof me.user.name === "string" ? me : null;
  } catch {
    return null;
  }
}

export function forgetMe(): void {
  try {
    localStorage.removeItem(REMEMBERED);
  } catch {
    /* private mode */
  }
}

/** Stores the games on the device. Built app only: the dev server's modules
 *  are not files a worker could keep. */
export function registerOfflineWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}

/** Whether the games are stored on this device for playing with no connection:
 *  `ready` once the worker has kept this build, `storing` while it is keeping
 *  it, `none` where there is no worker (the dev server, an old browser). The
 *  home app reads the same cache to offer the games on its offline screen. */
export type OfflineReadiness = "ready" | "storing" | "none";

const CACHE_PREFIX = "isputnik-games-";

async function readiness(): Promise<OfflineReadiness> {
  if (!("serviceWorker" in navigator) || !("caches" in window)) return "none";
  const registration = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
  if (!registration) return "none";
  if (registration.installing) return "storing";
  if (!registration.active) return "none";
  const names = await caches.keys();
  return names.some((name) => name.startsWith(CACHE_PREFIX)) ? "ready" : "storing";
}

export function useOfflineReadiness(): OfflineReadiness {
  const [state, setState] = useState<OfflineReadiness>("none");
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let live = true;
    const check = () => void readiness().then((next) => { if (live) setState(next); }, () => undefined);
    check();
    // A worker installing for the first time, or for a new release, tells us
    // when it is done; until then the line says the games are being stored.
    let registration: ServiceWorkerRegistration | undefined;
    const onUpdate = () => {
      check();
      registration?.installing?.addEventListener("statechange", check);
    };
    void navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL).then((found) => {
      if (!live || !found) return;
      registration = found;
      found.addEventListener("updatefound", onUpdate);
      found.installing?.addEventListener("statechange", check);
    });
    navigator.serviceWorker.addEventListener("controllerchange", check);
    // The worker registers on window load, after the lobby first draws, and on a
    // first visit is still storing the games then: `ready` settles once it is active.
    const later = window.setTimeout(check, 1500);
    void navigator.serviceWorker.ready.then(check, () => undefined);
    return () => {
      live = false;
      window.clearTimeout(later);
      registration?.removeEventListener("updatefound", onUpdate);
      navigator.serviceWorker.removeEventListener("controllerchange", check);
    };
  }, []);
  return state;
}
