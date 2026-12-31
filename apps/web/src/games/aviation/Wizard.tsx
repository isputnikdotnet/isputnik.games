import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, CheckCircle2, Rocket, X } from "lucide-react";
import { LIMITS, MAKERS, engineOf, makersIn } from "@isputnik/games-engine/aviation/design/catalog";
import { futureThere } from "@isputnik/games-engine/aviation/design/craft";
import { costOf, type Cost } from "@isputnik/games-engine/aviation/design/cost";
import { chordAt, sectionAt } from "@isputnik/games-engine/aviation/design/layout";
import { AIRPORTS, WISH_LIMITS, suggest, type Airport, type Comfort, type Kind, type Source, type Style, type Suggestion, type Wishes } from "@isputnik/games-engine/aviation/design/suggest";
import type { Design, Tech } from "@isputnik/games-engine/aviation/design/types";
import { money, tens, whole, fixed, engineName, unit, cents, plain } from "./words";
import { t } from "./text";

const START: Wishes = { passengers: 180, kind: "any", distance: 5000, airport: "most", comfort: "standard" };

const TECHNIQUES = ["proven", "modern", "bold"] as const;
/** Everyone who is asked for an engine that year, in the order they are shown. */
const sourcesIn = (year: number): Source[] => [...makersIn(year).map((maker) => ({ maker })), ...TECHNIQUES.map((own) => ({ own }))];

/** One of the game's own makers, whom it can say something about. */
const isMaker = (maker: string): maker is (typeof MAKERS)[number] => (MAKERS as readonly string[]).includes(maker);

const MISSED: Record<Suggestion["missed"][number], (wishes: Wishes, answer: Suggestion) => string> = {
  passengers: (wishes, { result }) => t("missed.passengers", { seats: result.cabin.seats, asked: wishes.passengers }),
  distance: (wishes, { result }) => t("missed.distance", { range: tens(result.range ?? 0), asked: tens(wishes.distance) }),
  runway: (wishes, { result }) => t("missed.runway", { runway: tens(result.runway ?? 0), asked: tens(AIRPORTS[wishes.airport].runway) }),
  gate: (wishes, { result }) => t("missed.gate", { span: fixed(result.layout.gateSpan, 1), asked: AIRPORTS[wishes.airport].span }),
  weight: (wishes, { result }) => t("missed.weight", { weight: whole((result.takeoffWeight ?? 0) / 1000), asked: whole(AIRPORTS[wishes.airport].weight / 1000) }),
  sound: () => t("missed.sound")
};

const about = (airport: Airport): string => {
  const { runway, span, weight } = AIRPORTS[airport];
  return t("wizard.airportAbout", { runway: whole(runway), span, weight: whole(weight / 1000) });
};

/** A few questions, then what each engine maker can offer for the job. */
export function Wizard({ year, onClose, onPick }: { year: number; onClose: () => void; onPick: (design: Design) => void }) {
  const [step, setStep] = useState(0);
  const [wishes, setWishes] = useState(START);
  const [style, setStyle] = useState<Style>("thrifty");
  const [fleet, setFleet] = useState(500);
  const [tech, setTech] = useState<Tech>("modern");
  const [answers, setAnswers] = useState<(Suggestion | null)[]>([]);
  const sources = useMemo(() => sourcesIn(year), [year]);
  const heading = useRef<HTMLHeadingElement>(null);
  const change = (patch: Partial<Wishes>): void => setWishes((now) => ({ ...now, ...patch }));

  useEffect(() => { heading.current?.focus(); }, [step]);
  // One engine at a time, letting the screen draw between them.
  useEffect(() => {
    if (step !== 3) return;
    let timer = 0;
    const next = (index: number): void => {
      timer = window.setTimeout(() => {
        const answer = suggest({ ...wishes, year }, style, sources[index]!);
        setAnswers((now) => [...now, answer]);
        if (index + 1 < sources.length) next(index + 1);
      }, 20);
    };
    next(0);
    return () => clearTimeout(timer);
  }, [step, wishes, style, year, sources]);
  const go = (to: number): void => {
    if (to === 3) setAnswers([]);
    setStep(to);
  };

  const questions: { title: string; body: ReactNode }[] = [
    {
      title: t("wizard.howMany"),
      body: <Amount name={t("founding.passengers")} value={wishes.passengers} limits={WISH_LIMITS.passengers} step={5} unit={t("wizard.passengers")} onChange={(passengers) => change({ passengers })}
        presets={[[50, t("wizard.towns")], [100, t("wizard.regional")], [180, t("wizard.holiday")], [300, t("wizard.longHaul")], [500, t("wizard.giant")]]} />
    },
    {
      title: t("wizard.whatType"),
      body: <Cards value={wishes.kind} onChange={(kind) => change({ kind: kind as Kind })} options={[
        ["any", t("type.any"), t("type.anyAbout")],
        ["single", t("type.single"), t("type.singleAbout")],
        ["twin", t("type.twin"), t("type.twinAbout")],
        ...(futureThere(year) ? [
          ["strut", t("future.strut.name"), t("future.strut.about"), true],
          ["tail", t("future.buried.name"), t("future.buried.about"), true],
          ["blended", t("shape.blended"), t("future.blended.about"), true]
        ] as [string, string, string, boolean][] : [])
      ]} />
    },
    {
      title: t("wizard.howFar"),
      body: <>
        <Amount name={t("route.distance")} value={wishes.distance} limits={WISH_LIMITS.distance} step={100} unit={t("wizard.km")} onChange={(distance) => change({ distance })}
          presets={[[1000, t("wizard.hop")], [3000, t("wizard.europe")], [6500, t("wizard.atlantic")], [10000, t("wizard.continents")], [15000, t("wizard.anywhere")]]} />
        <div className="more">
          <label className="field"><span>{t("wizard.airports")}</span>
            <select value={wishes.airport} onChange={(event) => change({ airport: event.target.value as Airport })}>
              <option value="small">{t("wizard.small")}</option><option value="most">{t("wizard.most")}</option><option value="large">{t("wizard.large")}</option>
            </select>
          </label>
          <label className="field"><span>{t("part.cabin")}</span>
            <select value={wishes.comfort} onChange={(event) => change({ comfort: event.target.value as Comfort })}>
              <option value="dense">{t("wizard.dense")}</option><option value="standard">{t("wizard.standard")}</option><option value="roomy">{t("wizard.roomy")}</option>
            </select>
          </label>
          <label className="field"><span>{t("wizard.matters")}</span>
            <select value={style} onChange={(event) => setStyle(event.target.value as Style)}>
              <option value="thrifty">{t("wizard.thrifty")}</option><option value="fast">{t("wizard.fast")}</option><option value="simple">{t("wizard.simple")}</option>
            </select>
          </label>
        </div>
        <p className="hint">{about(wishes.airport)}</p>
      </>
    }
  ];
  const question = questions[step];
  const longest = Math.max(1, ...answers.map((answer) => (answer ? Math.max(answer.design.length, answer.design.span) : 0)));
  const airports = t(`wizard.${wishes.airport}`).toLowerCase();
  const comfort = t(`wizard.${wishes.comfort}`).toLowerCase();
  const done = answers.length === sources.length;
  // The makers' cards, and one for the own engine at the boldness chosen.
  const shown = sources.flatMap((source, index) => ("own" in source && source.own !== tech ? [] : [{ source, answer: answers[index] }]))
    .map(({ source, answer }) => {
      const design = answer ? { ...answer.design, fleet } : null;
      return { source, answer, design, cost: answer && design ? costOf(design, answer.result) : null };
    });
  const good = shown.filter(({ answer }) => answer && answer.missed.length === 0);
  const least = (value: (item: (typeof shown)[number]) => number): (typeof shown)[number] | undefined =>
    done && good.length > 1 ? good.reduce((best, item) => (value(item) < value(best) ? item : best)) : undefined;
  const badges: [string, (typeof shown)[number] | undefined][] = [
    [t("badge.fly"), least(({ cost }) => cost?.perSeat ?? Infinity)],
    [t("badge.price"), least(({ cost }) => cost?.price ?? Infinity)],
    [t("badge.fuel"), least(({ answer }) => answer?.result.fuelPerSeat ?? Infinity)]
  ];

  return (
    <div className="veil" onClick={(event) => { if (event.target === event.currentTarget && step === 0) onClose(); }}>
      <div className={question ? "library wizard" : "library wizard wide"} role="dialog" aria-modal="true" aria-labelledby="wizard-title">
        <header>
          <h2 id="wizard-title" ref={heading} tabIndex={-1}>{question ? question.title : t("wizard.engine")}</h2>
          <button type="button" className="plain square" aria-label={t("close")} onClick={onClose}><X aria-hidden /></button>
        </header>
        {question ? (
          <form onSubmit={(event) => { event.preventDefault(); go(step + 1); }}>
            <div className="question">{question.body}</div>
            <footer>
              <span>{t("office.of", { now: step + 1, of: 4 })}</span>
              {step > 0 && <button type="button" className="plain" onClick={() => go(step - 1)}><ArrowLeft aria-hidden />{t("back")}</button>}
              <button type="submit" className="save">{step === 2 ? t("wizard.ask") : t("continue")}<ArrowRight aria-hidden /></button>
            </footer>
          </form>
        ) : (
          <>
            <p className="asked">{t("wizard.asked", { passengers: whole(wishes.passengers), distance: whole(wishes.distance), airports, comfort })}</p>
            {done && good.length === 0 && <p className="short"><CircleAlert aria-hidden />{t("wizard.nothing")}</p>}
            <label className="fleet"><span>{t("wizard.build")}</span>
              <input type="range" className="range" min={LIMITS.fleet[0]} max={LIMITS.fleet[1]} step={50} value={fleet} style={{ "--at": `${((fleet - LIMITS.fleet[0]) / (LIMITS.fleet[1] - LIMITS.fleet[0])) * 100}%` } as React.CSSProperties} onChange={(event) => setFleet(Number(event.target.value))} />
              <b>{whole(fleet)}</b>
            </label>
            <div className="answers" aria-busy={!done}>
              {shown.map((item) => {
                const { source, answer, design, cost } = item;
                const own = "own" in source;
                return (
                  <article key={own ? "own" : source.maker} className={own ? "own" : undefined}>
                    <h3>{own ? t("engine.develop") : source.maker}</h3>
                    {own ? <p>{t(`tech.${tech}.about`)}</p> : isMaker(source.maker) && <p>{t(`maker.${source.maker}`)}</p>}
                    {own && <div className="pick" role="group" aria-label={t("tech.name")}>{TECHNIQUES.map((id) => <button key={id} type="button" aria-pressed={tech === id} onClick={() => setTech(id)}>{t(`tech.${id}.name`)}</button>)}</div>}
                    {answer && design
                      ? <Answer answer={answer} design={design} cost={cost} wishes={wishes} longest={longest} badges={badges.flatMap(([name, best]) => (best === item ? [name] : []))} onPick={() => onPick(design)} />
                      : <p className="working">{answer === null ? t("wizard.noOffer") : t("wizard.working")}</p>}
                  </article>
                );
              })}
            </div>
            <footer>
              <span>{t("wizard.openOne")}</span>
              <button type="button" className="plain" onClick={() => go(2)}><ArrowLeft aria-hidden />{t("back")}</button>
              <button type="button" className="plain" onClick={() => go(0)}>{t("wizard.again")}</button>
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
      <p className="engine">{design.engines} × {engineName(engine)}, {unit("kN", whole(engine.thrust))}</p>
      <dl>
        <div><dt>{t("seats")}</dt><dd>{result.cabin.seats}</dd></div>
        <div><dt>{t("wizard.range")}</dt><dd>{result.range === null ? "—" : unit("km", tens(result.range))}</dd></div>
        <div><dt>{t("fact.perSeat")}</dt><dd>{result.fuelPerSeat === null ? "—" : unit("per100", fixed(result.fuelPerSeat, 2))}</dd></div>
        <div><dt>{t("fact.runway")}</dt><dd>{result.runway === null ? "—" : unit("m", tens(result.runway))}</dd></div>
        {cost && <>
          <div><dt>{t("cost.development")}</dt><dd>{money(cost.airframe + cost.engine)}</dd></div>
          <div><dt>{t("cost.even")}</dt><dd>{money(cost.price)}</dd></div>
          <div><dt>{t("cost.seat")}</dt><dd>{cents(cost.perSeat)}</dd></div>
        </>}
      </dl>
      {missed.length === 0
        ? <p className="met"><CheckCircle2 aria-hidden />{t("wizard.all")}</p>
        : <ul className="missed">{missed.map((what) => <li key={what}>{MISSED[what](wishes, answer)}</li>)}</ul>}
      <button type="button" className="save" onClick={onPick}>{t("wizard.pick")}</button>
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
    <svg className="outline" viewBox={`${design.length / 2 - size / 2} ${-size / 2} ${size} ${size}`} role="img" aria-label={t("wizard.outline", { length: plain(design.length, 1), span: plain(design.span, 1) })}>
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
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}><b>{name}{future && <i><Rocket aria-hidden />{t("wizard.future")}</i>}</b><span>{about}</span></button>
    ))}</div>
  );
}
