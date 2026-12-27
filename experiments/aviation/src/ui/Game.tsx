import { Suspense, lazy, useEffect, useState } from "react";
import { Founding } from "./Founding.tsx";
import { Headquarters } from "./Headquarters.tsx";
import { loadAirline, loadLists, storeAirline, storeLists, type Lists } from "../storage.ts";
import { soundState } from "../airline/game.ts";
import { modelOf } from "../airline/market.ts";
import { placeOf } from "../airline/places.ts";
import { ListsDialog } from "./ListsDialog.tsx";
import type { Airline } from "../airline/airline.ts";

const App = lazy(() => import("./App.tsx").then(({ App: Designer }) => ({ default: Designer })));

/** The airline is the game; the aircraft designer is a place inside it. */
export function Game() {
  const [designer, setDesigner] = useState(location.hash === "#designer");
  const [lists, setLists] = useState(loadLists);
  const [listing, setListing] = useState(false);
  const [airline, setAirline] = useState(loadAirline);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    const go = (): void => setDesigner(location.hash === "#designer");
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  const keep = (next: Airline | null): void => {
    setAirline(next);
    setLost(!storeAirline(next));
  };
  const useLists = (next: Lists): void => {
    const models = [...new Set([...(airline?.state.fleet ?? []), ...(airline?.state.routes ?? []), ...(airline?.state.orders ?? [])].map(({ model }) => model))].map(modelOf);
    const done = storeLists(next, models);
    setLists(next);
    // Rivals who are not on the list any more leave their routes.
    if (airline) keep({ ...airline, state: soundState(placeOf(airline.choice.city)!, airline.state) ?? airline.state });
    if (!done) setLost(true);
  };
  if (designer) return <Suspense fallback={<p className="hint waiting">Opening the hangar…</p>}><App /></Suspense>;
  const open = (): void => setListing(true);
  const dialog = listing && <ListsDialog lists={lists} onUse={useLists} onClose={() => setListing(false)} />;
  return <>{airline ? <Headquarters onLists={open} airline={airline} lost={lost} onChange={(state) => keep({ ...airline, state })} onClose={() => keep(null)} /> : <Founding onFound={keep} onLists={open} />}{dialog}</>;
}
