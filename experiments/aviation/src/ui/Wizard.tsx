import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, CheckCircle2, X } from "lucide-react";
import { engineOf } from "../engine/catalog.ts";
import { chordAt, sectionAt } from "../engine/layout.ts";
import { AIRPORTS, STYLES, WISH_LIMITS, suggest, type Airport, type Comfort, type Style, type Suggestion, type Wishes } from "../engine/suggest.ts";
import type { Design } from "../engine/types.ts";
import { tens, whole } from "./words.ts";

const START: Wishes = { passengers: 180, distance: 5000, airport: "most", comfort: "standard" };

const STYLE_WORDS: Record<Style, { name: string; about: string }> = {
  thrifty: { name: "Burns the least", about: "Shaped for the lowest fuel for each seat." },
  fast: { name: "Gets there first", about: "Swept wings and a faster cruise." },
  simple: { name: "Simple to build", about: "Metal, with plain wings and little sweep." }
};
const MISSED: Record<Suggestion["missed"][number], (wishes: Wishes, answer: Suggestion) => string> = {
  passengers: (wishes, { result }) => `Seats ${result.cabin.seats} of the ${wishes.passengers} you asked for.`,
  distance: (wishes, { result }) => `Flies ${tens(result.range ?? 0)} km of the ${tens(wishes.distance)} km.`,
  runway: (wishes, { result }) => `Needs ${tens(result.runway ?? 0)} m of runway, not ${tens(AIRPORTS[wishes.airport].runway)} m.`,
  gate: (wishes, { design }) => `Its wings span ${design.span} m, and the gates take ${AIRPORTS[wishes.airport].span} m.`,
  weight: (wishes, { result }) => `Weighs ${whole((result.takeoffWeight ?? 0) / 1000)} t at take-off, and the runway bears ${whole(AIRPORTS[wishes.airport].weight / 1000)} t.`,
  sound: () => "The design check has a warning about it."
};

const about = (airport: Airport, words: string): string => {
  const { runway, span, weight } = AIRPORTS[airport];
  return `${words} Runway ${whole(runway)} m, wings up to ${span} m, weight up to ${whole(weight / 1000)} t.`;
};

/** A few questions, then three aircraft that would do the job. */
export function Wizard({ onClose, onPick }: { onClose: () => void; onPick: (design: Design) => void }) {
  const [step, setStep] = useState(0);
  const [wishes, setWishes] = useState(START);
  const [answers, setAnswers] = useState<Suggestion[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const change = (patch: Partial<Wishes>): void => setWishes((now) => ({ ...now, ...patch }));

  useEffect(() => { heading.current?.focus(); }, [step]);
  // One aircraft at a time, letting the screen draw between them.
  useEffect(() => {
    if (step !== 4) return;
    let timer = 0;
    const next = (index: number): void => {
      timer = window.setTimeout(() => {
        const answer = suggest(wishes, STYLES[index]!);
        setAnswers((now) => [...now, answer]);
        if (index + 1 < STYLES.length) next(index + 1);
      }, 30);
    };
    next(0);
    return () => clearTimeout(timer);
  }, [step, wishes]);
  const go = (to: number): void => {
    if (to === 4) setAnswers([]);
    setStep(to);
  };

  const questions: { title: string; body: ReactNode }[] = [
    {
      title: "How many passengers?",
      body: <Amount name="Passengers" value={wishes.passengers} limits={WISH_LIMITS.passengers} step={5} unit="passengers" onChange={(passengers) => change({ passengers })}
        presets={[[50, "Small towns"], [100, "Regional"], [180, "Holiday jet"], [300, "Long-haul"], [500, "Giant"]]} />
    },
    {
      title: "How far should it fly?",
      body: <Amount name="Distance" value={wishes.distance} limits={WISH_LIMITS.distance} step={100} unit="km without stopping" onChange={(distance) => change({ distance })}
        presets={[[1000, "Short hop"], [3000, "Across Europe"], [6500, "Across the Atlantic"], [10000, "Between continents"], [15000, "Nearly anywhere"]]} />
    },
    {
      title: "What airports will it use?",
      body: <Cards value={wishes.airport} onChange={(airport) => change({ airport: airport as Airport })} options={[
        ["small", "Small airports", about("small", "Only light aircraft fit.")],
        ["most", "Most airports", about("most", "Good for most cities.")],
        ["large", "Large airports only", about("large", "Room for giants.")]
      ]} />
    },
    {
      title: "What should the cabin be like?",
      body: <Cards value={wishes.comfort} onChange={(comfort) => change({ comfort: comfort as Comfort })} options={[
        ["dense", "Packed", "Economy only, rows close together. The cheapest seat."],
        ["standard", "Ordinary", "A few business seats and normal economy."],
        ["roomy", "Roomy", "More business seats, wider seats and more legroom."]
      ]} />
    }
  ];
  const question = questions[step];
  const longest = Math.max(1, ...answers.map(({ design }) => Math.max(design.length, design.span)));
  const met = answers.some((answer) => answer.missed.length === 0);
  const airports = { small: "small airports", most: "most airports", large: "large airports" }[wishes.airport];
  const comfort = { dense: "packed", standard: "ordinary", roomy: "roomy" }[wishes.comfort];

  return (
    <div className="veil" onClick={(event) => { if (event.target === event.currentTarget && step === 0) onClose(); }}>
      <div className={question ? "library wizard" : "library wizard wide"} role="dialog" aria-modal="true" aria-labelledby="wizard-title">
        <header>
          <h2 id="wizard-title" ref={heading} tabIndex={-1}>{question ? question.title : "Aircraft for the job"}</h2>
          <button type="button" className="plain square" aria-label="Close" onClick={onClose}><X aria-hidden /></button>
        </header>
        {question ? (
          <form onSubmit={(event) => { event.preventDefault(); go(step + 1); }}>
            <div className="question">{question.body}</div>
            <footer>
              <span>{step + 1} of 4</span>
              {step > 0 && <button type="button" className="plain" onClick={() => go(step - 1)}><ArrowLeft aria-hidden />Back</button>}
              <button type="submit" className="save">{step === 3 ? "Suggest aircraft" : "Next"}<ArrowRight aria-hidden /></button>
            </footer>
          </form>
        ) : (
          <>
            <p className="asked">{whole(wishes.passengers)} passengers, {whole(wishes.distance)} km, {airports}, {comfort} cabin.</p>
            {answers.length === STYLES.length && !met && <p className="short"><CircleAlert aria-hidden />Nothing can do all of that. These come nearest: try fewer passengers, a shorter flight or larger airports.</p>}
            <div className="answers" aria-busy={answers.length < STYLES.length}>
              {STYLES.map((style, index) => {
                const answer = answers[index];
                const words = STYLE_WORDS[style];
                return (
                  <article key={style}>
                    <h3>{words.name}</h3>
                    <p>{words.about}</p>
                    {answer ? <Answer answer={answer} wishes={wishes} longest={longest} onPick={() => onPick(answer.design)} /> : <p className="working">Working it out…</p>}
                  </article>
                );
              })}
            </div>
            <footer>
              <span>Open one, then change anything you like.</span>
              <button type="button" className="plain" onClick={() => go(3)}><ArrowLeft aria-hidden />Back</button>
              <button type="button" className="plain" onClick={() => go(0)}>Start again</button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

function Answer({ answer, wishes, longest, onPick }: { answer: Suggestion; wishes: Wishes; longest: number; onPick: () => void }) {
  const { design, result, missed } = answer;
  const engine = engineOf(design.engine);
  const across = result.cabin.rows.at(-1)?.blocks.join("-") ?? "";
  return (
    <>
      <Outline answer={answer} longest={longest} />
      <dl>
        <div><dt>Seats</dt><dd>{result.cabin.seats}</dd></div>
        <div><dt>Range</dt><dd>{result.range === null ? "—" : `${tens(result.range)} km`}</dd></div>
        <div><dt>Runway</dt><dd>{result.runway === null ? "—" : `${tens(result.runway)} m`}</dd></div>
        <div><dt>Fuel per seat</dt><dd>{result.fuelPerSeat === null ? "—" : `${result.fuelPerSeat.toFixed(2)} L/100 km`}</dd></div>
        <div><dt>Cruise</dt><dd>{whole(result.cruiseSpeed)} km/h</dd></div>
        <div><dt>Empty weight</dt><dd>{result.emptyWeight === null ? "—" : `${whole(result.emptyWeight / 1000)} t`}</dd></div>
      </dl>
      <p>{design.engines === 2 ? "Two" : "Four"} {engine.name} engines {design.place === "tail" ? "on the tail" : "under the wing"}, seats {across} across.</p>
      {missed.length === 0
        ? <p className="met"><CheckCircle2 aria-hidden />Does all you asked</p>
        : <ul className="missed">{missed.map((what) => <li key={what}>{MISSED[what](wishes, answer)}</li>)}</ul>}
      <button type="button" className="save" onClick={onPick}>Build this one</button>
    </>
  );
}

/** From above, all three to one scale. */
function Outline({ answer: { design, result }, longest }: { answer: Suggestion; longest: number }) {
  const { layout } = result;
  const body = Array.from({ length: 61 }, (_, index) => (design.length * index) / 60);
  const side = (sign: number): string[] => body.map((x) => `${x.toFixed(2)},${(sign * sectionAt(design, layout, x).half).toFixed(2)}`);
  const half = design.span / 2;
  const surface = (x: number, slope: number, reach: number, root: number, tip: number): string =>
    [[x + slope * reach, -reach], [x, 0], [x + slope * reach, reach], [x + slope * reach + tip, reach], [x + root, 0], [x + slope * reach + tip, -reach]].map((at) => at.join()).join(" ");
  const stabRoot = (2 * layout.stabArea) / (layout.stabSpan * 1.38);
  const size = longest * 1.06;
  return (
    <svg className="outline" viewBox={`${design.length / 2 - size / 2} ${-size / 2} ${size} ${size}`} role="img" aria-label={`${design.length} m long, ${design.span} m of span`}>
      {layout.engines.map((at, index) => <rect key={index} x={at.x} y={at.z - layout.nacelleRadius} width={layout.nacelleLength} height={layout.nacelleRadius * 2} rx={layout.nacelleRadius * 0.5} />)}
      <polygon points={surface(layout.wingX, layout.leadingSlope, half, layout.rootChord, chordAt(layout, 1))} />
      <polygon points={surface(design.length - layout.tailLength * 0.05 - stabRoot, 0.68, layout.stabSpan / 2, stabRoot, stabRoot * 0.38)} style={{ fill: design.livery.accent }} />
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

function Cards({ value, options, onChange }: { value: string; options: [string, string, string][]; onChange: (value: string) => void }) {
  return <div className="cards">{options.map(([id, name, about]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}><b>{name}</b><span>{about}</span></button>)}</div>;
}
