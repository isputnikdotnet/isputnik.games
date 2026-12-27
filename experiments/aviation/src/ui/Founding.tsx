import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Handshake, Landmark, MapPin, Pencil, PiggyBank, Plane, ThumbsDown, ThumbsUp, TrendingUp, Table2 } from "lucide-react";
import type { Airline } from "../airline/airline.ts";
import { begin, outlook } from "../airline/game.ts";
import { placeOf } from "../airline/places.ts";
import { difficultyOf, found, moneyFrom } from "../airline/founding.ts";
import { COUNTRIES, ruleOf, type BackerKind, type City, type Country, type RegionId } from "../airline/world.ts";
import { TEMPLATES } from "../engine/catalog.ts";
import { costOf } from "../engine/cost.ts";
import { evaluate } from "../engine/performance.ts";
import type { Look, Pin } from "../scene/globe.ts";
import { ABOUT, BACKERS, DIFFICULTY, REGIONS, RULE, people, pledgeWords } from "./airline-words.ts";
import { PaintedAircraft } from "./Hangar.tsx";
import { World } from "./World.tsx";
import { money, whole } from "./words.ts";

const STEPS = ["Country", "City", "Money", "Name"] as const;
const ICONS = { own: PiggyBank, investors: Handshake, fund: TrendingUp, state: Landmark } as const;
const SMALL_JET = costOf(TEMPLATES.regional, evaluate(TEMPLATES.regional))!.price;
const PAINTS: Airline["paint"][] = [
  { base: "#f4f6f8", accent: "#1fb5c4", tail: "#1b2a6b", belly: "#d5dae0" },
  { base: "#fbf7ef", accent: "#f2a33a", tail: "#a3262f", belly: "#e0d8ca" },
  { base: "#f4f8f4", accent: "#a7d129", tail: "#14532d", belly: "#cddccb" },
  { base: "#f7f5f0", accent: "#d4af37", tail: "#3a1d5c", belly: "#d9d2e3" },
  { base: "#eef0f3", accent: "#e63946", tail: "#22252f", belly: "#c5c9d2" }
];
const WORLD: Look = { lat: 32, lon: 48, away: 3.5 };
const SIZES: { name: string; fits: (city: City) => boolean }[] = [
  { name: "Many passengers", fits: ({ travellers }) => travellers >= 4 },
  { name: "A fair number", fits: ({ travellers }) => travellers === 3 },
  { name: "Few passengers", fits: ({ travellers }) => travellers <= 2 }
];
const NONE: Pin[] = [];
const COUNTRY_PINS: Pin[] = COUNTRIES.map(({ id, name, look }) => ({ id, name, lat: look.lat, lon: look.lon }));

function Rated({ name, value, bad }: { name: string; value: number; bad?: boolean }) {
  return (
    <div className="rated"><dt>{name}</dt><dd role="img" aria-label={`${value} of 5`}>{[1, 2, 3, 4, 5].map((each) => <i key={each} className={each <= value ? (bad ? "bad" : "good") : undefined} />)}</dd></div>
  );
}

export function Founding({ onFound, onLists }: { onFound: (airline: Airline) => void; onLists: () => void }) {
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState<Country | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [backer, setBacker] = useState<BackerKind | null>(null);
  const [extras, setExtras] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [paint, setPaint] = useState(PAINTS[0]!);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus({ preventScroll: true });
    panel.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [step]);

  // The details open over the end of the list: keep what was chosen in sight.
  useEffect(() => { panel.current?.querySelector('.choices [aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); }, [country, city]);

  const pickCountry = (id: string): void => {
    const next = COUNTRIES.find((each) => each.id === id)!;
    if (next === country) return;
    setCountry(next);
    setCity(next.cities.length === 1 ? next.cities[0]! : null);
    setBacker(null);
    setExtras([]);
  };
  const pickCity = (id: string): void => setCity(country!.cities.find((each) => each.id === id)!);
  const founding = country && city && backer ? found({ country: country.id, city: city.id, backer, extras }) : null;

  const pins = useMemo<Pin[]>(() => step === 0
    ? COUNTRY_PINS.map((pin) => ({ ...pin, chosen: pin.id === country?.id }))
    : (country?.cities ?? []).toSorted((one, two) => two.people - one.people).map(({ id, name: label, lat, lon }) => ({ id, name: label, lat, lon, chosen: id === city?.id })), [step, country, city]);
  const from = useMemo<Pin | null>(() => (step > 0 && city ? { ...city } : null), [step, city]);
  const to = useMemo<Pin[]>(() => (step > 0 && city && country ? country.cities.filter((each) => each !== city) : NONE), [step, city, country]);
  const look = useMemo<Look>(() => (!country ? WORLD : step === 0 ? { ...country.look, away: Math.max(2.5, country.look.away) } : country.look), [step, country]);

  const hope = useMemo(() => (city ? outlook(placeOf(city.id)!) : null), [city]);
  const ready = [country !== null, city !== null, founding !== null, name.trim() !== ""][step]!;
  const next = (): void => {
    if (!ready) return;
    if (step < 3) setStep(step + 1);
    else {
      const choice = { country: country!.id, city: city!.id, backer: backer!, extras };
      onFound({ choice, name: name.trim(), paint, state: begin(choice, crypto.getRandomValues(new Uint32Array(1))[0])!.state });
    }
  };

  return (
    <div className="airline">
      <header className="top">
        <span className="brand"><Plane aria-hidden />Aviation Dynasty</span>
        <span className="gap" />
        <button type="button" className="plain" onClick={onLists}><Table2 aria-hidden />Your lists</button>
        <a className="plain" href="#designer" aria-label="Aircraft designer"><Pencil aria-hidden /><span className="long">Aircraft designer</span></a>
      </header>
      <main className="stage">
        {step < 3 ? <World pins={pins} from={from} to={to} look={look} onPick={(id) => (step === 0 ? pickCountry(id) : pickCity(id))} /> : <PaintedAircraft name={name.trim() || "Your airline"} paint={paint} />}
      </main>
      <aside className="right founding" ref={panel}>
        <ol className="steps" aria-label="Steps">
          {STEPS.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}><button type="button" disabled={index >= step} onClick={() => setStep(index)}>{index < step ? <Check aria-hidden /> : index + 1}<span>{label}</span></button></li>)}
        </ol>

        {step === 0 && (
          <>
            <h1 ref={heading} tabIndex={-1}>Where will your airline be from?</h1>
            {(Object.keys(REGIONS) as RegionId[]).map((region) => (
              <section key={region}>
                <h2>{REGIONS[region]}</h2>
                <div className="choices two">
                  {COUNTRIES.filter((each) => each.region === region).map((each) => (
                    <button key={each.id} type="button" aria-pressed={each === country} onClick={() => pickCountry(each.id)}>
                      <b>{each.name}</b><small className={difficultyOf(each)}>{DIFFICULTY[difficultyOf(each)]}</small>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}

        {step === 1 && country && (
          <>
            <h1 ref={heading} tabIndex={-1}>Choose your home city</h1>
            <p className="hint">Your aircraft live here. A big city has more passengers, more rivals and higher fees.{ruleOf(country) === "national" ? " Investors pay more for a big city, the government for a small one." : " Investors pay more for a big city."}</p>
            {SIZES.map(({ name: size, fits }) => {
              const cities = country.cities.filter(fits).sort((one, two) => two.people - one.people);
              return cities.length > 0 && (
                <section key={size}>
                  <h2>{size}</h2>
                  <div className="choices two">
                    {cities.map((each) => <button key={each.id} type="button" aria-pressed={each === city} onClick={() => pickCity(each.id)}><b>{each.name}</b><small>{people(each.people)}</small></button>)}
                  </div>
                </section>
              );
            })}
          </>
        )}

        {step === 2 && country && city && (
          <>
            <h1 ref={heading} tabIndex={-1}>Who pays for the start?</h1>
            <p className="hint">{RULE[ruleOf(country)]} A small new jet costs about {money(SMALL_JET)}.</p>
            <div className="choices">
              {country.backers.map((each) => {
                const Icon = ICONS[each.kind];
                const chosen = each.kind === backer;
                return (
                  <div key={each.kind} className={chosen ? "offer chosen" : "offer"}>
                    <button type="button" aria-pressed={chosen} onClick={() => { if (!chosen) { setBacker(each.kind); setExtras([]); } }}>
                      <b><Icon aria-hidden />{BACKERS[each.kind].name}</b>
                      <strong>{money(moneyFrom(each, city))}</strong>
                      <small>{BACKERS[each.kind].about}</small>
                      <ul>
                        <li>You own {100 - each.share}%</li>
                        {each.loan > 0 && <li>{money(each.loan)} of it is a loan at {each.interest}% a year</li>}
                        {each.pledges.map((pledge) => <li key={pledge.kind}>{pledgeWords(pledge)}</li>)}
                      </ul>
                    </button>
                    {chosen && each.extras.length > 0 && (
                      <fieldset>
                        <legend>Promise more, get more</legend>
                        {each.extras.map((extra) => (
                          <label key={extra.id}><input type="checkbox" checked={extras.includes(extra.id)} onChange={(event) => setExtras(event.target.checked ? [...extras, extra.id] : extras.filter((id) => id !== extra.id))} /><span>{pledgeWords(extra.pledge)}</span><b>+{money(extra.money)}</b></label>
                        ))}
                      </fieldset>
                    )}
                    {chosen && BACKERS[each.kind].broken && <p className="hint">{BACKERS[each.kind].broken}{each.extras.length > 0 && " Money for an extra promise goes back if you break it."}</p>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 ref={heading} tabIndex={-1}>Name your airline</h1>
            <label className="field">Name<input type="text" value={name} maxLength={24} placeholder="Type a name" autoComplete="off" onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") next(); }} /></label>
            <div className="field"><span id="paints">Colours</span>
              <div className="paints" role="group" aria-labelledby="paints">{PAINTS.map((each, index) => <button key={each.tail} type="button" aria-label={`Colours ${index + 1}`} aria-pressed={each === paint} onClick={() => setPaint(each)} style={{ background: `linear-gradient(115deg, ${each.tail} 58%, ${each.accent} 58% 76%, ${each.base} 76%)` }} />)}</div>
            </div>
            {([["tail", "Tail"], ["accent", "Stripe"], ["base", "Body"]] as const).map(([key, label]) => <label key={key} className="field colour">{label}<input type="color" value={paint[key]} onChange={(event) => setPaint({ ...paint, [key]: event.target.value })} /></label>)}
          </>
        )}

        <footer>
          {step === 0 && country && (
            <div className="about">
              <h2>{country.name}</h2>
              <p><ThumbsUp aria-label="Good" />{ABOUT[country.id]!.good}</p>
              <p><ThumbsDown aria-label="Hard" />{ABOUT[country.id]!.hard}</p>
              <p><Landmark aria-hidden />{RULE[ruleOf(country)]}</p>
              <dl><Rated name="Passengers" value={country.travellers} /><Rated name="Ways abroad" value={country.abroad} /><Rated name="Rivals" value={country.rivals} bad /><Rated name="Running costs" value={country.costs} bad /></dl>
            </div>
          )}
          {step === 1 && city && (
            <div className="about">
              <h2><MapPin aria-hidden />{city.name}</h2>
              <p>{people(city.people)} people. Airport {city.airport}, longest runway {whole(city.runway)} m.</p>
              {hope === "poor" && <p className="unlikely"><ThumbsDown aria-hidden />Hardly any route pays from here. Only for a real challenge.</p>}
              {hope === "thin" && <p className="unlikely"><ThumbsDown aria-hidden />Only a few routes pay from here.</p>}
              <dl className="three"><Rated name="Passengers" value={city.travellers} /><Rated name="Rivals" value={city.rivals} bad /><Rated name="Airport fees" value={city.fees} bad /></dl>
            </div>
          )}
          {step === 2 && founding && <p className="total"><span>In the bank on day one</span><b>{money(founding.cash)}</b></p>}
          <div className="go">
            {step > 0 && <button type="button" className="plain" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden />Back</button>}
            <button type="button" className="save" disabled={!ready} onClick={next}>{step === 3 ? "Start the airline" : "Continue"}<ArrowRight aria-hidden /></button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
