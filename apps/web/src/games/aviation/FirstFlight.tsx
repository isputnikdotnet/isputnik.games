import { useEffect, useMemo, useRef, useState } from "react";
import { PlaneTakeoff, RotateCcw } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { PARTNERS } from "@isputnik/games-engine/aviation/airline/brand";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import { buildsNow, firstOrders, mayTake, placesOf, type Line } from "@isputnik/games-engine/aviation/airline/makers";
import { fitsOf } from "@isputnik/games-engine/aviation/airline/manager";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import { TakeOff } from "./scene/takeoff";
import { t } from "./text";

/** A new aircraft of the airline's own takes off for the first time, and the first airlines order it. */
export function FirstFlight({ airline, state, line, home, onClose }: { airline: Airline; state: State; line: Line; home: Place; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const film = useRef<TakeOff | null>(null);
  const [flown, setFlown] = useState(false);
  const [broken, setBroken] = useState(false);
  const { name, paint } = airline;
  const { design } = line;
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => {
    try {
      const made = new TakeOff(host.current!, () => setFlown(true));
      film.current = made;
      const shown = { ...design, livery: { ...paint, title: name.toUpperCase() } };
      made.show(shown, evaluate(shown));
      made.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      return () => { film.current = null; made.dispose(); };
    } catch (error) {
      console.error(error);
      setBroken(true);
      setFlown(true);
    }
  }, [name, paint, design]);
  const orders = firstOrders(state, line, home.country);
  const all = orders.reduce((sum, { count }) => sum + count, 0);
  const better = useMemo(() => fitsOf(home, state, line.model).fits.length, [home, state, line.model]);
  const built = Math.floor((buildsNow(state) * 12) / placesOf(line.model));
  return (
    <dialog ref={dialog} className="first-flight" aria-labelledby="flight-title" onClose={onClose}>
      <div className="film" ref={host}>{broken && <p className="broken">{t("noGraphics")}</p>}</div>
      <div className="flight-words">
        <p><PlaneTakeoff aria-hidden />{t("flight.first")}</p>
        <h2 id="flight-title">{modelOf(line.model).name}</h2>
      </div>
      <section className={flown ? "flight-orders is-shown" : "flight-orders"} aria-live="polite">
        {flown && (
          <>
            {all > 0 && <h3>{t("flight.orders", { count: all })}</h3>}
            {all > 0 && <ul>{orders.map(({ zone, count }) => <li key={zone}><span>{PARTNERS[zone]}</span><b>{count}</b></li>)}</ul>}
            {all > built && <p>{t("flight.wait", { count: built })}</p>}
            <p>{t("flight.yours", { count: mayTake(state, line.model) })}</p>
            {better > 0 && <p>{t("flight.routes", { count: better })}</p>}
          </>
        )}
        <div className="go">
          {flown && !broken && <button type="button" className="plain bordered" onClick={() => { setFlown(false); film.current?.play(false); }}><RotateCcw aria-hidden />{t("flight.again")}</button>}
          <button type="button" className={flown ? "save" : "plain bordered"} autoFocus onClick={() => dialog.current?.close()}>{t(flown ? "flight.goOn" : "flight.skip")}</button>
        </div>
      </section>
    </dialog>
  );
}
