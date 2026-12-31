import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Handshake, Landmark, MapPin, Pencil, PiggyBank, Plane, PlaneTakeoff, ThumbsDown, ThumbsUp, TrendingUp, Table2, Trophy } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { outlook } from "@isputnik/games-engine/aviation/airline/game";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { askedIn, difficultyOf, found, moneyFrom } from "@isputnik/games-engine/aviation/airline/founding";
import { COUNTRIES, FRIENDS, UNION_FROM, cheapFuel, makingIn, mayBase, ruleOf, type BackerKind, type City, type Country } from "@isputnik/games-engine/aviation/airline/world";
import { COMPANY } from "@isputnik/games-engine/aviation/airline/makers";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import { costOf } from "@isputnik/games-engine/aviation/design/cost";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import { soldIn } from "@isputnik/games-engine/aviation/airline/market";
import { STARTS, TODAY, type Start } from "@isputnik/games-engine/aviation/airline/years";
import type { Look, Pin, Way } from "./scene/map";
import { REGIONS, people, pledgeWords } from "./airline-words";
import { PaintedAircraft } from "./Hangar";
import { World } from "./World";
import { money, whole, countryName, cityName } from "./words";
import { t, say } from "./text";
import { aviationHref, follow } from "../../router";

const STEPS = ["country", "city", "money", "name"] as const;
const ICONS = { own: PiggyBank, investors: Handshake, fund: TrendingUp, state: Landmark } as const;
const firstJet = (year: Start): number => Math.min(...soldIn(year).filter(({ power }) => power !== "propeller").map(({ price }) => price));
const SMALL_JET = costOf(TEMPLATES.regional, evaluate(TEMPLATES.regional))!.price;
const PAINTS: Airline["paint"][] = [
  { base: "#f4f6f8", accent: "#1fb5c4", tail: "#1b2a6b", belly: "#d5dae0" },
  { base: "#fbf7ef", accent: "#f2a33a", tail: "#a3262f", belly: "#e0d8ca" },
  { base: "#f4f8f4", accent: "#a7d129", tail: "#14532d", belly: "#cddccb" },
  { base: "#f7f5f0", accent: "#d4af37", tail: "#3a1d5c", belly: "#d9d2e3" },
  { base: "#eef0f3", accent: "#e63946", tail: "#22252f", belly: "#c5c9d2" }
];
const WORLD: Look = { lat: 32, lon: 48, away: 3.5 };
const SIZES: { name: "many" | "fair" | "few"; fits: (city: City) => boolean }[] = [
  { name: "many", fits: ({ travellers }) => travellers >= 4 },
  { name: "fair", fits: ({ travellers }) => travellers === 3 },
  { name: "few", fits: ({ travellers }) => travellers <= 2 }
];
const NONE: [Pin, Pin][] = [];
const countryPins = (): Pin[] => COUNTRIES.map(({ id, look }) => ({ id, name: countryName(id), lat: look.lat, lon: look.lon }));

/** What the country gives an airline besides its passengers, and what it doesn't. */
function edges({ id }: Country, year: number): { good: boolean; text: string }[] {
  const fuel = cheapFuel(id);
  const making = makingIn(id);
  return [
    ...(fuel ? [{ good: true, text: t("edge.fuel", { percent: Math.round(fuel * 100) }) }] : []),
    { good: true, text: FRIENDS[id] ? t("edge.baseNear", { countries: FRIENDS[id].map(countryName).join(", ") }) : t(!mayBase(id, "Italy") ? "edge.baseHome" : year < UNION_FROM ? "edge.baseUnionLater" : "edge.baseUnion", { year: UNION_FROM }) },
    ...(!making ? [{ good: false, text: t("edge.noMaker", { company: COMPANY }) }]
      : making.orders ? [{ good: true, text: t("edge.makerState", { company: COMPANY, percent: Math.round(making.helped * 100) }) }]
      : [{ good: true, text: making.helped ? t("edge.makerHelped", { company: COMPANY, percent: Math.round(making.helped * 100) }) : t(id === "us" ? "edge.makerBest" : "edge.makerWest", { company: COMPANY }) }])
  ];
}

function Rated({ name, value, bad }: { name: string; value: number; bad?: boolean }) {
  return (
    <div className="rated"><dt>{name}</dt><dd role="img" aria-label={t("founding.rated", { value })}>{[1, 2, 3, 4, 5].map((each) => <i key={each} className={each <= value ? (bad ? "bad" : "good") : undefined} />)}</dd></div>
  );
}

export function Founding({ notice, onFound, onAirlines, onLists, onFamily }: { onAirlines?: () => void; notice: string | null; onFound: (chosen: Pick<Airline, "choice" | "name" | "paint">) => Promise<void>; onLists: () => void; onFamily: () => void }) {
  const [step, setStep] = useState(0);
  const [year, setYear] = useState<Start>(TODAY);
  const [country, setCountry] = useState<Country | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [backer, setBacker] = useState<BackerKind | null>(null);
  const [extras, setExtras] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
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
  const founding = country && city && backer ? found({ country: country.id, city: city.id, backer, extras, year }) : null;

  const pins = useMemo<Pin[]>(() => step === 0
    ? countryPins().map((pin) => ({ ...pin, chosen: pin.id === country?.id }))
    : [...(country?.cities ?? [])].sort((one, two) => two.people - one.people).map(({ id, lat, lon }) => ({ id, name: cityName(id), lat, lon, chosen: id === city?.id })), [step, country, city]);
  const lines = useMemo<Way[]>(() => (step > 0 && city && country ? country.cities.filter((each) => each !== city).map((each) => [city, each]) : NONE), [step, city, country]);
  const look = useMemo<Look>(() => (!country ? WORLD : step === 0 ? { ...country.look, away: Math.max(2.5, country.look.away) } : country.look), [step, country]);

  const hope = useMemo(() => (city ? outlook(placeOf(city.id)!, year) : null), [city, year]);
  const ready = [country !== null, city !== null, founding !== null, name.trim() !== ""][step]!;
  const next = (): void => {
    if (!ready || busy) return;
    if (step < 3) setStep(step + 1);
    else {
      const choice = { country: country!.id, city: city!.id, backer: backer!, extras, year };
      setBusy(true);
      void onFound({ choice, name: name.trim(), paint }).finally(() => setBusy(false));
    }
  };

  return (
    <div className="airline">
      <header className="top">
        <span className="brand"><Plane aria-hidden />Aviation Dynasty</span>
        <span className="gap" />
        {onAirlines && <button type="button" className="plain" aria-label={t("mine.title")} onClick={onAirlines}><PlaneTakeoff aria-hidden /><span className="long">{t("mine.title")}</span></button>}
        <button type="button" className="plain" aria-label={t("family.title")} onClick={onFamily}><Trophy aria-hidden /><span className="long">{t("family.title")}</span></button>
        <button type="button" className="plain" aria-label={t("yourLists")} onClick={onLists}><Table2 aria-hidden /><span className="long">{t("yourLists")}</span></button>
        <a className="plain" href={aviationHref(true)} onClick={(event) => follow(event, aviationHref(true))} aria-label={t("aircraftDesigner")}><Pencil aria-hidden /><span className="long">{t("aircraftDesigner")}</span></a>
      </header>
      <main className="stage">
        {step < 3 ? <World pins={pins} lines={lines} look={look} onPick={(id) => (step === 0 ? pickCountry(id) : pickCity(id))} /> : <PaintedAircraft name={name.trim() || t("founding.yourAirline")} paint={paint} />}
      </main>
      <aside className="right founding" ref={panel}>
        <ol className="steps" aria-label={t("founding.steps")}>
          {STEPS.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}><button type="button" disabled={index >= step} onClick={() => setStep(index)}>{index < step ? <Check aria-hidden /> : index + 1}<span>{t(`founding.step.${label}`)}</span></button></li>)}
        </ol>

        {step === 0 && (
          <>
            <h1 ref={heading} tabIndex={-1}>{t("founding.when")}</h1>
            <div className="choices two years" role="group" aria-label={t("founding.when")}>
              {STARTS.map((each) => <button key={each} type="button" aria-pressed={each === year} onClick={() => setYear(each)}><b>{each === TODAY ? t("founding.today", { year: each }) : each}</b><small>{t(`founding.years.${each}`)}</small></button>)}
            </div>
            <h1 className="next">{t("founding.where")}</h1>
            {(REGIONS).map((region) => (
              <section key={region}>
                <h2>{t(`region.${region}`)}</h2>
                <div className="choices two">
                  {COUNTRIES.filter((each) => each.region === region).map((each) => (
                    <button key={each.id} type="button" aria-pressed={each === country} onClick={() => pickCountry(each.id)}>
                      <b>{countryName(each.id)}</b><small className={difficultyOf(each, year)}>{t(`difficulty.${difficultyOf(each, year)}`)}</small>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}

        {step === 1 && country && (
          <>
            <h1 ref={heading} tabIndex={-1}>{t("founding.chooseCity")}</h1>
            <p className="hint">{t("founding.cityHint")} {t(ruleOf(country) === "national" ? "founding.cityNational" : "founding.cityPrivate")}</p>
            {SIZES.map(({ name: size, fits }) => {
              const cities = country.cities.filter(fits).sort((one, two) => two.people - one.people);
              return cities.length > 0 && (
                <section key={size}>
                  <h2>{t(`founding.size.${size}`)}</h2>
                  <div className="choices two">
                    {cities.map((each) => <button key={each.id} type="button" aria-pressed={each === city} onClick={() => pickCity(each.id)}><b>{cityName(each.id)}</b><small>{people(each.people)}</small></button>)}
                  </div>
                </section>
              );
            })}
          </>
        )}

        {step === 2 && country && city && (
          <>
            <h1 ref={heading} tabIndex={-1}>{t("founding.whoPays")}</h1>
            <p className="hint">{t(`rule.${ruleOf(country)}`)} {t("founding.jetCosts", { sum: money(year < TODAY ? firstJet(year) : SMALL_JET) })}</p>
            <div className="choices">
              {country.backers.map((each) => {
                const Icon = ICONS[each.kind];
                const chosen = each.kind === backer;
                return (
                  <div key={each.kind} className={chosen ? "offer chosen" : "offer"}>
                    <button type="button" aria-pressed={chosen} onClick={() => { if (!chosen) { setBacker(each.kind); setExtras([]); } }}>
                      <b><Icon aria-hidden />{t(`backer.${each.kind}.name`)}</b>
                      <strong>{money(moneyFrom(each, city, year))}</strong>
                      <small>{t(`backer.${each.kind}.about`)}</small>
                      <ul>
                        <li>{t("founding.youOwn", { percent: 100 - each.share })}</li>
                        {each.loan > 0 && <li>{t("founding.loan", { sum: money(each.loan), percent: each.interest })}</li>}
                        {each.pledges.map((pledge) => <li key={pledge.kind}>{pledgeWords(askedIn(pledge, city, year), year)}</li>)}
                      </ul>
                    </button>
                    {chosen && each.extras.length > 0 && (
                      <fieldset>
                        <legend>{t("founding.promiseMore")}</legend>
                        {each.extras.map((extra) => (
                          <label key={extra.id}><input type="checkbox" checked={extras.includes(extra.id)} onChange={(event) => setExtras(event.target.checked ? [...extras, extra.id] : extras.filter((id) => id !== extra.id))} /><span>{pledgeWords(askedIn(extra.pledge, city, year), year)}</span><b>+{money(extra.money)}</b></label>
                        ))}
                      </fieldset>
                    )}
                    {chosen && each.kind !== "own" && <p className="hint">{t(`backer.${each.kind}.broken`)}{each.extras.length > 0 && ` ${t("founding.extraBack")}`}</p>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 ref={heading} tabIndex={-1}>{t("founding.nameIt")}</h1>
            <label className="field">{t("founding.name")}<input type="text" value={name} maxLength={24} placeholder={t("founding.typeName")} autoComplete="off" onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") next(); }} /></label>
            <div className="field"><span id="paints">{t("founding.colours")}</span>
              <div className="paints" role="group" aria-labelledby="paints">{PAINTS.map((each, index) => <button key={each.tail} type="button" aria-label={t("founding.coloursNo", { number: index + 1 })} aria-pressed={each === paint} onClick={() => setPaint(each)} style={{ background: `linear-gradient(115deg, ${each.tail} 58%, ${each.accent} 58% 76%, ${each.base} 76%)` }} />)}</div>
            </div>
            {(["tail", "accent", "base"] as const).map((key) => <label key={key} className="field colour">{t(`founding.paint.${key}`)}<input type="color" value={paint[key]} onChange={(event) => setPaint({ ...paint, [key]: event.target.value })} /></label>)}
          </>
        )}

        <footer>
          {step === 0 && country && (
            <div className="about">
              <h2>{countryName(country.id)}</h2>
              <p><ThumbsUp aria-label={t("founding.good")} />{say(`about.${country.id}.good`)}</p>
              {edges(country, year).filter(({ good }) => good).map(({ text }) => <p key={text}><ThumbsUp aria-label={t("founding.good")} />{text}</p>)}
              <p className="bad"><ThumbsDown aria-label={t("founding.hard")} />{say(`about.${country.id}.hard`)}</p>
              {edges(country, year).filter(({ good }) => !good).map(({ text }) => <p key={text} className="bad"><ThumbsDown aria-label={t("founding.hard")} />{text}</p>)}
              <p><Landmark aria-hidden />{t(`rule.${ruleOf(country)}`)}</p>
              <dl><Rated name={t("founding.passengers")} value={country.travellers} /><Rated name={t("founding.waysAbroad")} value={country.abroad} /><Rated name={t("founding.rivals")} value={country.rivals} bad /><Rated name={t("founding.costs")} value={country.costs} bad /></dl>
            </div>
          )}
          {step === 1 && city && (
            <div className="about">
              <h2><MapPin aria-hidden />{cityName(city.id)}</h2>
              <p>{t("founding.cityAbout", { people: people(city.people), airport: city.airport, runway: whole(city.runway) })}</p>
              {hope === "poor" && <p className="unlikely"><ThumbsDown aria-hidden />{t("founding.poor")}</p>}
              {hope === "thin" && <p className="unlikely"><ThumbsDown aria-hidden />{t("founding.thin")}</p>}
              <dl className="three"><Rated name={t("founding.passengers")} value={city.travellers} /><Rated name={t("founding.rivals")} value={city.rivals} bad /><Rated name={t("founding.fees")} value={city.fees} bad /></dl>
            </div>
          )}
          {notice && <p className="check warning" role="alert">{notice}</p>}
          {step === 2 && founding && <p className="total"><span>{t("founding.dayOne")}</span><b>{money(founding.cash)}</b></p>}
          <div className="go">
            {step > 0 && <button type="button" className="plain" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden />{t("back")}</button>}
            <button type="button" className="save" disabled={!ready || busy} onClick={next}>{step === 3 ? t(busy ? "founding.starting" : "founding.start") : t("continue")}<ArrowRight aria-hidden /></button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
