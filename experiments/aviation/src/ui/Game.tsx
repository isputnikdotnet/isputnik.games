import { Suspense, lazy, useEffect, useState } from "react";
import { Founding } from "./Founding.tsx";
import { Headquarters } from "./Headquarters.tsx";
import { loadAirline, storeAirline } from "../storage.ts";
import type { Airline } from "../airline/airline.ts";

const App = lazy(() => import("./App.tsx").then(({ App: Designer }) => ({ default: Designer })));

/** The airline is the game; the aircraft designer is a place inside it. */
export function Game() {
  const [designer, setDesigner] = useState(location.hash === "#designer");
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
  if (designer) return <Suspense fallback={<p className="hint waiting">Opening the hangar…</p>}><App /></Suspense>;
  return airline ? <Headquarters airline={airline} lost={lost} onChange={(state) => keep({ ...airline, state })} onClose={() => keep(null)} /> : <Founding onFound={keep} />;
}
