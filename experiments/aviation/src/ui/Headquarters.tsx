import { useMemo, useState } from "react";
import { Pencil, Plane } from "lucide-react";
import type { Airline } from "../airline/airline.ts";
import { found } from "../airline/founding.ts";
import type { Look, Pin } from "../scene/globe.ts";
import { BACKERS, pledgeWords } from "./airline-words.ts";
import { PaintedAircraft } from "./Hangar.tsx";
import { World } from "./World.tsx";
import { money, whole } from "./words.ts";

const NONE: Pin[] = [];
const nothing = (): void => {};

/** The first day. Aircraft and routes come next (docs/aviation-plan.md). */
export function Headquarters({ airline, lost, onClose }: { airline: Airline; lost: boolean; onClose: () => void }) {
  const { country, city, backer, cash, loan, interest, keeps, pledges } = useMemo(() => found(airline.choice)!, [airline]);
  const [closing, setClosing] = useState(false);
  const [hangar, setHangar] = useState(false);
  const pins = useMemo<Pin[]>(() => [{ ...city, chosen: true }], [city]);
  const look = useMemo<Look>(() => ({ ...country.look, lat: city.lat, lon: city.lon }), [country, city]);
  return (
    <div className="airline">
      <header className="top">
        <span className="brand"><Plane aria-hidden />Aviation Dynasty</span>
        <span className="gap" />
        <a className="plain" href="#designer"><Pencil aria-hidden />Aircraft designer</a>
      </header>
      <main className="stage">
        {hangar ? <PaintedAircraft name={airline.name} paint={airline.paint} /> : <World pins={pins} from={null} to={NONE} look={look} onPick={nothing} />}
        <div className="views" role="group" aria-label="View">
          <button type="button" aria-pressed={!hangar} onClick={() => setHangar(false)}>Map</button>
          <button type="button" aria-pressed={hangar} onClick={() => setHangar(true)}>Colours</button>
        </div>
      </main>
      <aside className="right founding">
        <div className="flagship"><i style={{ background: airline.paint.tail, borderColor: airline.paint.accent }} aria-hidden /><div><h1>{airline.name}</h1><p className="hint">{city.name}, {country.name}. Year 1, day 1.</p></div></div>
        {lost && <p className="check warning">This browser would not keep your airline. It will be gone when you close the page.</p>}
        <dl className="figures">
          <div><dt>In the bank</dt><dd>{money(cash)}</dd></div>
          <div><dt>You own</dt><dd>{keeps}%</dd></div>
          {loan > 0 && <div><dt>Bank loan</dt><dd>{money(loan)}</dd></div>}
          {loan > 0 && <div><dt>Interest each year</dt><dd>{money(interest)}</dd></div>}
          <div><dt>Home airport</dt><dd>{city.airport}</dd></div>
          <div><dt>Longest runway</dt><dd>{whole(city.runway)} m</dd></div>
        </dl>
        <h2>Your promises</h2>
        {pledges.length ? <ul className="promises">{pledges.map((pledge) => <li key={`${pledge.kind}${pledge.count}`}><b>Year {pledge.year}</b>{pledgeWords(pledge)}</li>)}</ul> : <p className="hint">None. The airline is all yours.</p>}
        {pledges.length > 0 && <p className="hint">{BACKERS[backer.kind].name}. {BACKERS[backer.kind].broken}</p>}
        <p className="check">This is as far as the game goes today. Buying your first aircraft and opening routes come next.</p>
        <footer>
          {closing
            ? <div className="go"><span>Close {airline.name} for good?</span><button type="button" className="plain" onClick={() => setClosing(false)}>Keep it</button><button type="button" className="danger" onClick={onClose}>Close the airline</button></div>
            : <button type="button" className="plain" onClick={() => setClosing(true)}>Start another airline</button>}
        </footer>
      </aside>
    </div>
  );
}
