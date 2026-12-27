import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ClipboardList, Send, Star, X } from "lucide-react";
import { BRIEFS, forBrief, mark, starsOf, type Brief, type Goal, type Limit, type Mark } from "../engine/briefs.ts";
import { TEMPLATES } from "../engine/catalog.ts";
import { evaluate } from "../engine/performance.ts";
import type { Design, Livery } from "../engine/types.ts";
import type { Answers } from "../storage.ts";
import { money, tens, whole } from "./words.ts";

/** The airlines are invented, like everything with a name in the game. */
const AIRLINES: Record<string, { name: string; asks: string; paint: Omit<Livery, "title"> }> = {
  islands: { name: "Skerry Air", asks: "We hop between islands with short runways and tight gates. Give us something small that sips its fuel.", paint: { base: "#f4f7f8", accent: "#f2c14e", tail: "#1f6f8b", belly: "#cfdde2" } },
  beach: { name: "Sunpetal Holidays", asks: "Everyone wants the beach and nobody wants to pay for it. Make the cheapest seat in the sky.", paint: { base: "#fffaf0", accent: "#ff7a59", tail: "#f2a71b", belly: "#f0dfc2" } },
  metal: { name: "Ironbark Air", asks: "Our workshop is a shed and a hammer. Plain metal, an engine we can buy spares for, and a low price.", paint: { base: "#e9ebe6", accent: "#c8553d", tail: "#5b4636", belly: "#c9c7bd" } },
  shuttle: { name: "Twin Rivers Shuttle", asks: "Two big cities, an hour apart, full all day. Move the crowd for as little as you can.", paint: { base: "#f5f6fa", accent: "#4aa3df", tail: "#c2213a", belly: "#d5dae4" } },
  north: { name: "Fjordway", asks: "Our cities are far apart and few people live in them. We need a small aircraft that goes a very long way.", paint: { base: "#f3f7fb", accent: "#7be0d1", tail: "#1b3a6b", belly: "#c9d6e3" } },
  ocean: { name: "Bluewater Pacific", asks: "Fourteen thousand kilometres of water. Proper beds in front, and not a drop of fuel wasted.", paint: { base: "#f2f6fa", accent: "#48b8e6", tail: "#0d3b66", belly: "#c2d1df" } },
  express: { name: "Quicksilver", asks: "Our passengers have meetings. Fast comes first; then make it cheap to fly.", paint: { base: "#eef0f3", accent: "#e63946", tail: "#2b2d42", belly: "#c5c9d2" } },
  crowd: { name: "Everybody Air", asks: "As many seats as you can fit for our money. Our gates and our budget are what they are.", paint: { base: "#fdfbf5", accent: "#8ac926", tail: "#6a4c93", belly: "#dcd6e6" } },
  green: { name: "Greenfinch", asks: "We want tomorrow's aircraft today. Any idea is welcome if it burns less than anything flying.", paint: { base: "#f6f9f4", accent: "#a7d129", tail: "#1e6f45", belly: "#cddccb" } },
  giant: { name: "Grand Meridian", asks: "Half a thousand people, half the world, in comfort. Nobody has built it. Will you?", paint: { base: "#f7f5f0", accent: "#d4af37", tail: "#3a1d5c", belly: "#d9d2e3" } }
};
const LEVELS = { 1: "Easy", 2: "Harder", 3: "Hard" } as const;
const GOALS: Record<Goal, { name: string; ask: string; show: (value: number) => string }> = {
  fuel: { name: "Fuel per seat", ask: "Least fuel for each seat wins", show: (value) => `${value.toFixed(2)} L/100 km` },
  seatCost: { name: "Flying a seat 100 km", ask: "The cheapest seat to fly wins", show: (value) => `$${value.toFixed(2)}` },
  price: { name: "Price to break even", ask: "The lowest price wins", show: (value) => money(value) },
  seats: { name: "Seats", ask: "The most seats win", show: (value) => whole(value) }
};

function limitWords(limit: Limit): { ask: string; show: (value: number) => string } {
  switch (limit.kind) {
    case "seats": return { ask: `${limit.least} seats or more`, show: whole };
    case "business": return { ask: `${limit.least} business seats or more`, show: whole };
    case "pitch": return { ask: `Economy rows ${limit.least} in apart or more`, show: (value) => `${value} in` };
    case "seatWidth": return { ask: `Economy seats ${limit.least} in wide or more`, show: (value) => `${value} in` };
    case "speed": return { ask: `Cruises at ${whole(limit.least)} km/h or faster`, show: (value) => `${whole(value)} km/h` };
    case "runway": return { ask: `Runway of ${whole(limit.most)} m or less`, show: (value) => `${whole(value)} m` };
    case "gate": return { ask: `${limit.most} m wide at the gate or less`, show: (value) => `${value.toFixed(1)} m` };
    case "price": return { ask: `Costs ${money(limit.most)} or less`, show: money };
    case "fuel": return { ask: `Burns ${limit.most} L a seat or less`, show: (value) => `${value.toFixed(2)} L` };
    case "metal": return { ask: "Metal, not composite", show: String };
    case "known": return { ask: "No future technology", show: String };
    case "bought": return { ask: "An engine on sale, not your own", show: String };
  }
}

export const airlineOf = (brief: Brief): string => AIRLINES[brief.id]!.name;

/** The aircraft a brief sets out from, in the airline's colours. */
export function startOf(brief: Brief): Design {
  const { name, paint } = AIRLINES[brief.id]!;
  return forBrief(brief, { ...TEMPLATES[brief.start], name: `For ${name}`, livery: { ...paint, title: name.toUpperCase() } });
}

/** A kept answer is marked anew each time, so a changed formula can't leave a
 *  score standing that the aircraft no longer earns. */
export function markOf(brief: Brief, design: Design): Mark {
  const ready = forBrief(brief, design);
  return mark(brief, ready, evaluate(ready));
}

function Stars({ count }: { count: number }) {
  return <span className="stars" role="img" aria-label={`${count} of 3 stars`}>{[1, 2, 3].map((each) => <Star key={each} aria-hidden className={each <= count ? "on" : undefined} />)}</span>;
}

export function BriefList({ answers, active, onTake, onClose }: { answers: Answers; active: string | null; onTake: (brief: Brief, design: Design) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<Brief | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [chosen]);
  const kept = chosen && answers[chosen.id];
  const total = BRIEFS.reduce((sum, brief) => {
    const design = answers[brief.id];
    const score = design ? markOf(brief, design).score : null;
    return sum + (score === null ? 0 : starsOf(score));
  }, 0);
  return (
    <div className="veil" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="library briefs" role="dialog" aria-modal="true" aria-labelledby="briefs-title">
        <header>
          <h2 id="briefs-title" ref={heading} tabIndex={-1}>{chosen ? airlineOf(chosen) : "Airline briefs"}</h2>
          <button type="button" className="plain square" aria-label="Close" onClick={onClose}><X aria-hidden /></button>
        </header>
        {chosen ? (
          <>
            <blockquote>{AIRLINES[chosen.id]!.asks}</blockquote>
            <ul className="asks">
              <li>Flies {whole(chosen.distance)} km with every seat taken</li>
              {chosen.limits.map((limit) => <li key={limit.kind}>{limitWords(limit).ask}</li>)}
              <li>They order {whole(chosen.fleet)} aircraft</li>
            </ul>
            <p className="wins"><Star aria-hidden />{GOALS[chosen.goal].ask}.</p>
            <footer>
              <button type="button" className="plain" onClick={() => setChosen(null)}><ArrowLeft aria-hidden />All briefs</button>
              <span />
              {kept && <button type="button" className="plain" onClick={() => onTake(chosen, startOf(chosen))}>Start afresh</button>}
              <button type="button" className="save" onClick={() => onTake(chosen, kept ?? startOf(chosen))}>{kept ? "Improve my best" : "Take this brief"}</button>
            </footer>
          </>
        ) : (
          <>
            <p className="asked">Airlines say what they need, you design it. Meet every limit, then do as well as you can on the one thing they care about most. {total} of {BRIEFS.length * 3} stars so far.</p>
            <div className="brief-cards">
              {BRIEFS.map((brief) => {
                const design = answers[brief.id];
                const score = design ? markOf(brief, design).score : null;
                return (
                  <button key={brief.id} type="button" aria-current={active === brief.id} onClick={() => setChosen(brief)}>
                    <i style={{ background: AIRLINES[brief.id]!.paint.tail, borderColor: AIRLINES[brief.id]!.paint.accent }} aria-hidden />
                    <b>{airlineOf(brief)}</b>
                    <small>{LEVELS[brief.level]}, {whole(brief.distance)} km. {GOALS[brief.goal].ask}.</small>
                    {score !== null ? <span><Stars count={starsOf(score)} />{score} points</span>
                      : design ? <span>No longer meets the brief</span>
                      : <span>{active === brief.id ? "Working on it" : "Not tried yet"}</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Beside the figures while a brief is being worked on: what is met, what isn't
 *  and what it would score now. */
export function BriefPanel({ brief, marked, range, best, onHandIn, onLeave }: { brief: Brief; marked: Mark; range: number | null; best: number | null; onHandIn: () => void; onLeave: () => void }) {
  const goal = GOALS[brief.goal];
  const rows: { key: string; ask: string; met: boolean; has: string | null }[] = [
    { key: "range", ask: `Flies ${whole(brief.distance)} km`, met: marked.flies, has: range === null ? "—" : `${tens(range)} km` },
    ...marked.limits.map(({ limit, met, value }) => {
      const words = limitWords(limit);
      return { key: limit.kind, ask: words.ask, met, has: value === null ? null : words.show(value) };
    }),
    { key: "sound", ask: "No problems in the design check", met: marked.sound, has: null }
  ];
  const left = rows.filter(({ met }) => !met).length;
  return (
    <section className="brief" id="brief" aria-label={`Brief from ${airlineOf(brief)}`}>
      <h2><ClipboardList aria-hidden />{airlineOf(brief)}</h2>
      <ul>
        {rows.map(({ key, ask, met, has }) => (
          <li key={key} className={met ? "met" : "unmet"}>
            {met ? <Check aria-label="Met" /> : <X aria-label="Not met" />}<span>{ask}</span>{has && !met && <b>{has}</b>}
          </li>
        ))}
      </ul>
      <p className="goal"><span>{goal.ask}</span><b>{marked.value === null ? "—" : goal.show(marked.value)}</b></p>
      <p className="score" role="status">
        {marked.score === null ? <span>{left} {left === 1 ? "thing" : "things"} left to meet</span> : <><Stars count={starsOf(marked.score)} /><b>{marked.score} points</b></>}
      </p>
      {best !== null && <p className="hint">Your best: {best} points.</p>}
      <button type="button" className="save" disabled={marked.score === null} onClick={onHandIn}><Send aria-hidden />Hand it in</button>
      <button type="button" className="plain" onClick={onLeave}>Leave the brief</button>
    </section>
  );
}

export function HandedIn({ brief, score, before, onStay, onList }: { brief: Brief; score: number; before: number | null; onStay: () => void; onList: () => void }) {
  const stars = starsOf(score);
  const words = { 1: "It does the job, and we'll take it. Another maker may do it better, though.", 2: "A good aircraft. There is still a little to find in it.", 3: "Just what we dreamed of. Where do we sign?" }[stars];
  return (
    <div className="veil">
      <div className="library handed" role="dialog" aria-modal="true" aria-labelledby="handed-title">
        <h2 id="handed-title">{airlineOf(brief)}</h2>
        <Stars count={stars} />
        <p className="points"><b>{score}</b> points</p>
        <p>{words}</p>
        <p className="hint">{before === null ? "Your first answer to this brief." : score > before ? `Better than your ${before} before.` : `Your best stays at ${before}.`} 100 points match the best aircraft we know of.</p>
        <footer>
          <button type="button" className="plain" onClick={onList}>All briefs</button>
          <button type="button" className="save" autoFocus onClick={onStay}>Keep improving</button>
        </footer>
      </div>
    </div>
  );
}
