import { useMemo, useState } from "react";
import { AlertTriangle, Pencil, Rocket } from "lucide-react";
import type { Airline } from "../airline/airline.ts";
import { develop, giveUp, share, type State } from "../airline/game.ts";
import { MODELS, modelOf } from "../airline/market.ts";
import { MOST_PART, PARTS, SOLD, START, STEP, discount, fortuneOf, lineNow, makerWorth, makersNow, marginOf, partOf, payout, spentOn, stakeWorth, study, type Project, type Study, type Unfit } from "../airline/makers.ts";
import { BRIEFS } from "../engine/briefs.ts";
import { loadSaved } from "../storage.ts";
import { dateOf, sum } from "./airline-money.ts";
import { airlineOf } from "./Briefs.tsx";
import type { Desk } from "./Headquarters.tsx";
import { SideView } from "./SideView.tsx";
import { tens, whole } from "./words.ts";

const UNFIT: Record<Unfit, string> = {
  noSeats: "It has no room for passengers.", cannotFly: "It can't take off as it is.",
  tooFar: "It can't fly as far as it should. Open it in the designer and shorten the distance, or give it a bigger wing.",
  faults: "The design check found a fault that must be mended first."
};
const percent = (part: number): string => `${Math.round(part * 100)}%`;

/** Parts of the makers, and an aircraft of the airline's own. */
export function Makers({ desk, paint, onFleet }: { desk: Desk; paint: Airline["paint"]; onFleet: () => void }) {
  const { home, state, act } = desk;
  const makers = [...new Set([...state.stakes.map(({ maker }) => maker), ...makersNow()])];
  return (
    <>
      <h2>Your own aircraft</h2>
      {state.lines.map((line) => {
        const { sold, income } = lineNow(state, line, home.country);
        return (
          <section key={line.model} className="card">
            <h3>{modelOf(line.model).name}</h3>
            <SideView model={modelOf(line.model)} paint={paint} />
            <dl className="facts">
              <div><dt>Sold so far</dt><dd>{whole(Math.floor(line.sold))}</dd></div>
              <div><dt>This month</dt><dd>{whole(Math.round(sold))}</dd></div>
              <div><dt>Your {line.part}% earns</dt><dd>{sum(income)}</dd></div>
            </dl>
            <p className="hint">You pay {sum(line.unit)} for one, what it costs to build. Others pay {sum(modelOf(line.model).price)}.</p>
            <div className="go"><button type="button" className="plain bordered" onClick={onFleet}>Rent or buy it</button></div>
          </section>
        );
      })}
      {state.project ? <Building state={state} project={state.project} paint={paint} onStop={() => act({ state: giveUp(state) })} /> : <Choose desk={desk} paint={paint} />}

      <h2>Part of a maker</h2>
      <p className="hint">Own a part and its aircraft get cheaper for you, ordered ones come sooner, and you get a share of its profit. A maker's worth goes up and down, and a failed aircraft can halve it.</p>
      {makers.map((maker) => {
        const part = partOf(state, maker);
        const { worth, lean } = fortuneOf(state.seed, maker, state.month);
        const step = (makerWorth(state, maker) * STEP) / 100;
        const models = MODELS.filter((model) => model.maker === maker);
        const stake = state.stakes.find((each) => each.maker === maker);
        return (
          <section key={maker} className="card">
            <h3>{maker}</h3>
            <p className="hint">{models.length ? `Builds ${models.length} aircraft, ${spread(models.map(({ seats }) => seats))} seats.` : "Its aircraft are not on your list."} Worth {sum(makerWorth(state, maker))}, <b className={worth >= 1 ? "up" : "down"}>{percent(Math.abs(worth - 1))} {worth >= 1 ? "more" : "less"}</b> than in year 1.</p>
            {lean && <p className="hint down">An aircraft of theirs failed. They pay out nothing for a year.</p>}
            {stake && (
              <dl className="facts">
                <div><dt>You own</dt><dd>{part}%</dd></div>
                <div><dt>Worth</dt><dd>{sum(stakeWorth(state, stake))}</dd></div>
                <div><dt>Pays a month</dt><dd>{sum(payout(state, stake))}</dd></div>
              </dl>
            )}
            {stake && models[0] && <p className="hint">Its aircraft cost you {(discount(state, models[0]) * 100).toFixed(0)}% less, rented ones too.</p>}
            <div className="go">
              {stake && <button type="button" className="plain bordered" onClick={() => act(share(state, maker, "sell"))}>Sell {STEP}%: {sum(step * SOLD)}</button>}
              {part < MOST_PART ? <button type="button" className="save" disabled={state.cash < step} onClick={() => act(share(state, maker, "buy"))}>Buy {STEP}%: {sum(step)}</button> : <span className="hint">You can't own more than {MOST_PART}%.</span>}
            </div>
          </section>
        );
      })}
    </>
  );
}

const spread = (seats: number[]): string => { const [low, high] = [Math.min(...seats), Math.max(...seats)]; return low === high ? `${low}` : `${low} to ${high}`; };

function Building({ state, project, paint, onStop }: { state: State; project: Project; paint: Airline["paint"]; onStop: () => void }) {
  const [stopping, setStopping] = useState(false);
  const done = (state.month - project.since) / (project.until - project.since);
  const left = project.until - state.month;
  const model = modelOf(project.model);
  return (
    <section className="card">
      <h3>{model.name}</h3>
      <SideView model={model} paint={paint} />
      <div className="use"><i style={{ width: `${done * 100}%` }} /></div>
      <p className="hint">Ready in {dateOf(project.until)}{project.tested ? "" : ", if the tests go well"}. Paid so far: {sum(spentOn(state, project))}. Still to pay: {sum(project.monthly * left)}, {sum(project.monthly)} each month.</p>
      {stopping
        ? <div className="go"><span>Stop building it? The money is gone.</span><button type="button" className="plain" onClick={() => setStopping(false)}>Keep it</button><button type="button" className="danger" onClick={onStop}>Stop building</button></div>
        : <div className="go"><button type="button" className="plain bordered" onClick={() => setStopping(true)}>Stop building it</button></div>}
    </section>
  );
}

function Choose({ desk: { home, state, act }, paint }: { desk: Desk; paint: Airline["paint"] }) {
  const saved = useMemo(loadSaved, []);
  const [id, setId] = useState<string | null>(null);
  const [part, setPart] = useState<number>(PARTS[0]);
  const chosen = saved.find((item) => item.id === id) ?? null;
  const made = useMemo(() => (chosen ? study(chosen.design, home.country) : null), [chosen, home.country]);
  return (
    <>
      <p className="hint">Draw an aircraft in the designer, and partners pay most of its development. You fly it for what it costs to build, and earn a share of each one other airlines buy.</p>
      <div className="go"><a className="plain bordered" href="#designer"><Pencil aria-hidden />{saved.length ? "Draw another" : "Draw an aircraft"}</a></div>
      {saved.length > 0 && (
        <label className="field"><span>Your saved designs</span>
          <select value={id ?? ""} onChange={(event) => setId(event.target.value || null)}>
            <option value="">Choose one</option>
            {saved.map((item) => <option key={item.id} value={item.id}>{item.design.name}</option>)}
          </select>
        </label>
      )}
      {typeof made === "string" && <p className="check warning">{UNFIT[made]}</p>}
      {chosen && made && typeof made !== "string" && <Plan state={state} made={made} part={part} paint={paint} onPart={setPart} onStart={() => act(develop(home, state, chosen.design, part))} />}
    </>
  );
}

function Plan({ state, made, part, paint, onPart, onStart }: { state: State; made: Study; part: number; paint: Airline["paint"]; onPart: (part: number) => void; onStart: () => void }) {
  const { model, cost, months, better, rate, briefs, risky, unit } = made;
  const all = (cost * part) / 100;
  const first = all * START;
  const monthly = (all - first) / months;
  const last = state.history.slice(-12);
  const earns = last.length ? last.reduce((total, { profit }) => total + profit, 0) / last.length : 0;
  const short = state.cash - first + (earns - monthly) * months < 0;
  // Years of sales until the money is back; it sells slowly in the first.
  const back = Math.round(cost / (rate * marginOf(made)) / 12 + 0.5);
  const seat = Math.round(Math.abs(1 - 1 / better) * 100);
  const already = state.lines.some((line) => line.model === model.id);
  return (
    <section className="card">
      <h3>{model.name}</h3>
      <SideView model={model} paint={paint} />
      <dl className="facts">
        <div><dt>Seats</dt><dd>{model.seats}</dd></div>
        <div><dt>Flies</dt><dd>{tens(model.range)} km</dd></div>
        <div><dt>Runway</dt><dd>{tens(model.runway)} m</dd></div>
        <div><dt>Fuel a seat</dt><dd>{model.fuel.toFixed(1)} L</dd></div>
        <div><dt>Your price</dt><dd>{sum(unit)}</dd></div>
        <div><dt>Others pay</dt><dd>{sum(model.price)}</dd></div>
      </dl>
      <p className="hint">{seat === 0 ? "A seat costs as much to fly as in the best aircraft like it." : <>A seat costs <b className={better > 1 ? "up" : "down"}>{seat}% {better > 1 ? "less" : "more"}</b> to fly than in the best aircraft like it.</>} Airlines would buy about {rate < 1 ? "one every few months" : `${Math.round(rate)} a month`} once it is known.</p>
      {briefs.length > 0 && <p className="hint up">It answers {briefs.length === 1 ? "a brief" : `${briefs.length} briefs`}: {BRIEFS.filter((brief) => briefs.includes(brief.id)).map(airlineOf).join(", ")} will order {made.first} in the first two years.</p>}
      <p>Your part</p>
      <div className="kinds parts-of" role="group" aria-label="Your part">
        {PARTS.map((each) => <button key={each} type="button" aria-pressed={part === each} onClick={() => onPart(each)}>{each}%</button>)}
      </div>
      <dl className="figures">
        <div><dt>Now</dt><dd>{sum(first)}</dd></div>
        <div><dt>Each month, for {months} months</dt><dd>{sum(monthly)}</dd></div>
        <div className="sum"><dt>Later it earns you, a month</dt><dd className="up">about {sum((rate * marginOf(made) * part) / 100)}</dd></div>
      </dl>
      <p className={back > 7 ? "hint down" : "hint"}>{back > 15 ? "It would hardly ever earn its money back." : `Your money is back about ${back} years after it is ready.`}{back > 5 && " A cheaper seat sells better: try the designer's help."}</p>
      <p className="hint">{risky ? "Nobody has built one like it, so it will probably" : "It may"} take some months longer, and you pay for those too.</p>
      {short && <p className="check warning"><AlertTriangle aria-hidden /> With what you have and earn now, the money runs out before it is ready.</p>}
      <div className="go"><button type="button" className="save" disabled={state.cash < first || already} onClick={onStart}><Rocket aria-hidden />{already ? "Already built" : `Build it: ${sum(first)} now`}</button></div>
    </section>
  );
}
