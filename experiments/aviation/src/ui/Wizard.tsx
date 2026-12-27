import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, CheckCircle2, Rocket, X } from "lucide-react";
import { LIMITS, MAKERS, engineOf } from "../engine/catalog.ts";
import { costOf, type Cost } from "../engine/cost.ts";
import { chordAt, sectionAt } from "../engine/layout.ts";
import { AIRPORTS, WISH_LIMITS, suggest, type Airport, type Comfort, type Kind, type Source, type Style, type Suggestion, type Wishes } from "../engine/suggest.ts";
import type { Design, Tech } from "../engine/types.ts";
import { FUTURE, TECH, money, tens, whole } from "./words.ts";

const START: Wishes = { passengers: 180, kind: "any", distance: 5000, airport: "most", comfort: "standard" };

const TECHNIQUES = ["proven", "modern", "bold"] as const;
/** Everyone who is asked for an engine, in the order they are shown. */
const SOURCES: Source[] = [...MAKERS.map((maker) => ({ maker })), ...TECHNIQUES.map((own) => ({ own }))];
const MAKER_WORDS: Record<(typeof MAKERS)[number], string> = {
  Halden: "The best known for small and middle-sized jets.",
  Vantor: "Big engines for big aircraft.",
  Northgate: "Older designs: cheap to buy, thirstier.",
  Corvane: "Open fans. Nobody has flown passengers with them yet."
};

const MISSED: Record<Suggestion["missed"][number], (wishes: Wishes, answer: Suggestion) => string> = {
  passengers: (wishes, { result }) => `Seats ${result.cabin.seats} of the ${wishes.passengers} you asked for.`,
  distance: (wishes, { result }) => `Flies ${tens(result.range ?? 0)} km of the ${tens(wishes.distance)} km.`,
  runway: (wishes, { result }) => `Needs ${tens(result.runway ?? 0)} m of runway, not ${tens(AIRPORTS[wishes.airport].runway)} m.`,
  gate: (wishes, { result }) => `Its wings span ${result.layout.gateSpan.toFixed(1)} m at the gate, and the gates take ${AIRPORTS[wishes.airport].span} m.`,
  weight: (wishes, { result }) => `Weighs ${whole((result.takeoffWeight ?? 0) / 1000)} t at take-off, and the runway bears ${whole(AIRPORTS[wishes.airport].weight / 1000)} t.`,
  sound: () => "The design check has a warning about it."
};

const about = (airport: Airport): string => {
  const { runway, span, weight } = AIRPORTS[airport];
  return `Runways of ${whole(runway)} m, wings up to ${span} m at the gate, weight up to ${whole(weight / 1000)} t.`;
};

/** A few questions, then what each engine maker can offer for the job. */
export function Wizard({ onClose, onPick }: { onClose: () => void; onPick: (design: Design) => void }) {
  const [step, setStep] = useState(0);
  const [wishes, setWishes] = useState(START);
  const [style, setStyle] = useState<Style>("thrifty");
  const [fleet, setFleet] = useState(500);
  const [tech, setTech] = useState<Tech>("modern");
  const [answers, setAnswers] = useState<(Suggestion | null)[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const change = (patch: Partial<Wishes>): void => setWishes((now) => ({ ...now, ...patch }));

  useEffect(() => { heading.current?.focus(); }, [step]);
  // One engine at a time, letting the screen draw between them.
  useEffect(() => {
    if (step !== 3) return;
    let timer = 0;
    const next = (index: number): void => {
      timer = window.setTimeout(() => {
        const answer = suggest(wishes, style, SOURCES[index]!);
        setAnswers((now) => [...now, answer]);
        if (index + 1 < SOURCES.length) next(index + 1);
      }, 20);
    };
    next(0);
    return () => clearTimeout(timer);
  }, [step, wishes, style]);
  const go = (to: number): void => {
    if (to === 3) setAnswers([]);
    setStep(to);
  };

  const questions: { title: string; body: ReactNode }[] = [
    {
      title: "How many passengers?",
      body: <Amount name="Passengers" value={wishes.passengers} limits={WISH_LIMITS.passengers} step={5} unit="passengers" onChange={(passengers) => change({ passengers })}
        presets={[[50, "Small towns"], [100, "Regional"], [180, "Holiday jet"], [300, "Long-haul"], [500, "Giant"]]} />
    },
    {
      title: "What type of aircraft?",
      body: <Cards value={wishes.kind} onChange={(kind) => change({ kind: kind as Kind })} options={[
        ["any", "Choose for me", "An ordinary airliner with one aisle or two, whichever suits."],
        ["single", "One aisle", "Slim and light. For up to about 240 passengers."],
        ["twin", "Two aisles", "Wide and roomy. For many passengers or long flights."],
        ["strut", "Strut-braced wing", FUTURE.strut.about, true],
        ["tail", "Engines set into the tail", FUTURE.buried.about, true],
        ["blended", "Blended wing", FUTURE.blended.about, true]
      ]} />
    },
    {
      title: "How far should it fly?",
      body: <>
        <Amount name="Distance" value={wishes.distance} limits={WISH_LIMITS.distance} step={100} unit="km without stopping" onChange={(distance) => change({ distance })}
          presets={[[1000, "Short hop"], [3000, "Across Europe"], [6500, "Across the Atlantic"], [10000, "Between continents"], [15000, "Nearly anywhere"]]} />
        <div className="more">
          <label className="field"><span>Airports</span>
            <select value={wishes.airport} onChange={(event) => change({ airport: event.target.value as Airport })}>
              <option value="small">Small airports too</option><option value="most">Most airports</option><option value="large">Large airports only</option>
            </select>
          </label>
          <label className="field"><span>Cabin</span>
            <select value={wishes.comfort} onChange={(event) => change({ comfort: event.target.value as Comfort })}>
              <option value="dense">Packed</option><option value="standard">Ordinary</option><option value="roomy">Roomy</option>
            </select>
          </label>
          <label className="field"><span>What matters most</span>
            <select value={style} onChange={(event) => setStyle(event.target.value as Style)}>
              <option value="thrifty">Little fuel</option><option value="fast">Speed</option><option value="simple">Simple to build</option>
            </select>
          </label>
        </div>
        <p className="hint">{about(wishes.airport)}</p>
      </>
    }
  ];
  const question = questions[step];
  const longest = Math.max(1, ...answers.map((answer) => (answer ? Math.max(answer.design.length, answer.design.span) : 0)));
  const airports = { small: "small airports too", most: "most airports", large: "large airports" }[wishes.airport];
  const comfort = { dense: "packed", standard: "ordinary", roomy: "roomy" }[wishes.comfort];
  const done = answers.length === SOURCES.length;
  // The makers' cards, and one for the own engine at the boldness chosen.
  const shown = SOURCES.flatMap((source, index) => ("own" in source && source.own !== tech ? [] : [{ source, answer: answers[index] }]))
    .map(({ source, answer }) => {
      const design = answer ? { ...answer.design, fleet } : null;
      return { source, answer, design, cost: answer && design ? costOf(design, answer.result) : null };
    });
  const good = shown.filter(({ answer }) => answer && answer.missed.length === 0);
  const least = (value: (item: (typeof shown)[number]) => number): (typeof shown)[number] | undefined =>
    done && good.length > 1 ? good.reduce((best, item) => (value(item) < value(best) ? item : best)) : undefined;
  const badges: [string, (typeof shown)[number] | undefined][] = [
    ["Cheapest to fly", least(({ cost }) => cost?.perSeat ?? Infinity)],
    ["Lowest price", least(({ cost }) => cost?.price ?? Infinity)],
    ["Least fuel", least(({ answer }) => answer?.result.fuelPerSeat ?? Infinity)]
  ];

  return (
    <div className="veil" onClick={(event) => { if (event.target === event.currentTarget && step === 0) onClose(); }}>
      <div className={question ? "library wizard" : "library wizard wide"} role="dialog" aria-modal="true" aria-labelledby="wizard-title">
        <header>
          <h2 id="wizard-title" ref={heading} tabIndex={-1}>{question ? question.title : "Choose the engine"}</h2>
          <button type="button" className="plain square" aria-label="Close" onClick={onClose}><X aria-hidden /></button>
        </header>
        {question ? (
          <form onSubmit={(event) => { event.preventDefault(); go(step + 1); }}>
            <div className="question">{question.body}</div>
            <footer>
              <span>{step + 1} of 4</span>
              {step > 0 && <button type="button" className="plain" onClick={() => go(step - 1)}><ArrowLeft aria-hidden />Back</button>}
              <button type="submit" className="save">{step === 2 ? "Ask for engines" : "Next"}<ArrowRight aria-hidden /></button>
            </footer>
          </form>
        ) : (
          <>
            <p className="asked">{whole(wishes.passengers)} passengers, {whole(wishes.distance)} km, {airports}, {comfort} cabin. Each offer is an aircraft drawn round that engine.</p>
            {done && good.length === 0 && <p className="short"><CircleAlert aria-hidden />Nothing can do all of that. These come nearest: try fewer passengers, a shorter flight, larger airports or another type.</p>}
            <label className="fleet"><span>How many will you build?</span>
              <input type="range" className="range" min={LIMITS.fleet[0]} max={LIMITS.fleet[1]} step={50} value={fleet} style={{ "--at": `${((fleet - LIMITS.fleet[0]) / (LIMITS.fleet[1] - LIMITS.fleet[0])) * 100}%` } as React.CSSProperties} onChange={(event) => setFleet(Number(event.target.value))} />
              <b>{whole(fleet)}</b>
            </label>
            <div className="answers" aria-busy={!done}>
              {shown.map((item) => {
                const { source, answer, design, cost } = item;
                const own = "own" in source;
                return (
                  <article key={own ? "own" : source.maker} className={own ? "own" : undefined}>
                    <h3>{own ? "Develop your own" : source.maker}</h3>
                    <p>{own ? TECH[tech].about : MAKER_WORDS[source.maker as keyof typeof MAKER_WORDS]}</p>
                    {own && <div className="pick" role="group" aria-label="How far it reaches">{TECHNIQUES.map((id) => <button key={id} type="button" aria-pressed={tech === id} onClick={() => setTech(id)}>{TECH[id].name}</button>)}</div>}
                    {answer && design
                      ? <Answer answer={answer} design={design} cost={cost} wishes={wishes} longest={longest} badges={badges.flatMap(([name, best]) => (best === item ? [name] : []))} onPick={() => onPick(design)} />
                      : <p className="working">{answer === null ? "Nothing for this type. Open fans need a strut-braced or a blended wing." : "Working it out…"}</p>}
                  </article>
                );
              })}
            </div>
            <footer>
              <span>Open one, then change anything you like.</span>
              <button type="button" className="plain" onClick={() => go(2)}><ArrowLeft aria-hidden />Back</button>
              <button type="button" className="plain" onClick={() => go(0)}>Start again</button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

function Answer({ answer, design, cost, wishes, longest, badges, onPick }: {
  answer: Suggestion; design: Design; cost: Cost | null; wishes: Wishes; longest: number; badges: string[]; onPick: () => void;
}) {
  const { result, missed } = answer;
  const engine = engineOf(design);
  return (
    <>
      <p className="badges">{badges.map((name) => <span key={name}>{name}</span>)}</p>
      <Outline answer={answer} longest={longest} />
      <p className="engine">{design.engines === 2 ? "Two" : "Four"} × {engine.name}, {whole(engine.thrust)} kN</p>
      <dl>
        <div><dt>Seats</dt><dd>{result.cabin.seats}</dd></div>
        <div><dt>Range</dt><dd>{result.range === null ? "—" : `${tens(result.range)} km`}</dd></div>
        <div><dt>Fuel per seat</dt><dd>{result.fuelPerSeat === null ? "—" : `${result.fuelPerSeat.toFixed(2)} L/100 km`}</dd></div>
        <div><dt>Runway</dt><dd>{result.runway === null ? "—" : `${tens(result.runway)} m`}</dd></div>
        {cost && <>
          <div><dt>Development</dt><dd>{money(cost.airframe + cost.engine)}</dd></div>
          <div><dt>Price to break even</dt><dd>{money(cost.price)}</dd></div>
          <div><dt>Flying a seat 100 km</dt><dd>${cost.perSeat.toFixed(2)}</dd></div>
        </>}
      </dl>
      {missed.length === 0
        ? <p className="met"><CheckCircle2 aria-hidden />Does all you asked</p>
        : <ul className="missed">{missed.map((what) => <li key={what}>{MISSED[what](wishes, answer)}</li>)}</ul>}
      <button type="button" className="save" onClick={onPick}>Build this one</button>
    </>
  );
}

/** From above, all to one scale. */
function Outline({ answer: { design, result }, longest }: { answer: Suggestion; longest: number }) {
  const { layout } = result;
  const body = Array.from({ length: 61 }, (_, index) => (design.length * index) / 60);
  const side = (sign: number): string[] => body.map((x) => `${x.toFixed(2)},${(sign * sectionAt(design, layout, x).half).toFixed(2)}`);
  const half = design.span / 2;
  const surface = (x: number, slope: number, reach: number, root: number, tip: number): string =>
    [[x + slope * reach, -reach], [x, 0], [x + slope * reach, reach], [x + slope * reach + tip, reach], [x + root, 0], [x + slope * reach + tip, -reach]].map((at) => at.join()).join(" ");
  const stabRoot = layout.stabSpan ? (2 * layout.stabArea) / (layout.stabSpan * 1.38) : 0;
  const size = longest * 1.06;
  return (
    <svg className="outline" viewBox={`${design.length / 2 - size / 2} ${-size / 2} ${size} ${size}`} role="img" aria-label={`${design.length} m long, ${design.span} m of span`}>
      {layout.engines.map((at, index) => <rect key={index} x={at.x} y={at.z - layout.nacelleRadius} width={layout.nacelleLength} height={layout.nacelleRadius * 2} rx={layout.nacelleRadius * 0.5} />)}
      <polygon points={surface(layout.wingX, layout.leadingSlope, half, layout.rootChord, chordAt(layout, 1))} />
      {layout.stabSpan > 0 && <polygon points={surface(design.length - layout.tailLength * 0.05 - stabRoot, 0.68, layout.stabSpan / 2, stabRoot, stabRoot * 0.38)} style={{ fill: design.livery.accent }} />}
      <polygon points={[...side(-1), ...side(1).reverse()].join(" ")} />
    </svg>
  );
}

function Amount({ name, value, limits: [low, high], step, unit, presets, onChange }: {
  name: string; value: number; limits: readonly [number, number]; step: number; unit: string; presets: [number, string][]; onChange: (value: number) => void;
}) {
  return (
    <>
      <p className="amount"><b>{whole(value)}</b> {unit}</p>
      <input type="range" className="range" aria-label={name} min={low} max={high} step={step} value={value} style={{ "--at": `${((value - low) / (high - low)) * 100}%` } as React.CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
      <div className="presets">{presets.map(([amount, words]) => <button key={amount} type="button" aria-pressed={value === amount} onClick={() => onChange(amount)}><b>{whole(amount)}</b>{words}</button>)}</div>
    </>
  );
}

function Cards({ value, options, onChange }: { value: string; options: [id: string, name: string, about: string, future?: boolean][]; onChange: (value: string) => void }) {
  return (
    <div className="cards two">{options.map(([id, name, about, future]) => (
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}><b>{name}{future && <i><Rocket aria-hidden />Future</i>}</b><span>{about}</span></button>
    ))}</div>
  );
}
