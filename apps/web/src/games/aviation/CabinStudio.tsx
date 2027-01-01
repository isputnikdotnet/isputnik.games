import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Armchair, Check, ChevronRight, LayoutGrid, RotateCcw, Save, Settings, Sparkles, Trophy, Trash2, UtensilsCrossed, X, type LucideIcon } from "lucide-react";
import { CABIN_CLASSES, FIRST_SEATS, LEGROOM, MOST_SAVED, PLUS_SHARES, SHARES, bareOf, cabinOf, codeOf, comfortOf, mostSeats, presetsIn, ratingOf, withCabin, type Cabin, type CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import { bestCabin, cabinsHad, countOf, refitPrice, tryOut } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf, type Model } from "@isputnik/games-engine/aviation/airline/market";
import { leaseOf, priceOf } from "@isputnik/games-engine/aviation/airline/makers";
import type { Place } from "@isputnik/games-engine/aviation/airline/places";
import { seatIn } from "@isputnik/games-engine/aviation/airline/seats";
import { PHONES, canFit, isThere, screensIn } from "@isputnik/games-engine/aviation/airline/times";
import { yearNow } from "@isputnik/games-engine/aviation/airline/years";
import { gain, sum, tone } from "./airline-money";
import { cabinName } from "./cabin-words";
import { RowPicture, SeatPicture } from "./CabinPicture";
import { CabinPreview } from "./CabinPreview";
import type { Desk } from "./Headquarters";
import { trimOf } from "./scene/trim";
import { SeatMap } from "./SeatMap";
import { useSeats, type Counts } from "./SeatPicker";
import { Stars } from "./Stars";
import { t } from "./text";
import { cityName, fixed, unit } from "./words";

const TABS = ["ready", "layout", "seats", "food", "systems"] as const;
type Tab = (typeof TABS)[number];
const TAB_ICONS: Record<Tab, LucideIcon> = { ready: Sparkles, layout: LayoutGrid, seats: Armchair, food: UtensilsCrossed, systems: Settings };
const SHORT = 2;
const LONG = 8;
/** Thousands a month that are too little to speak of. */
const NOTHING = 0.0005;

const countsOf = ({ first = 0, business, plus = 0, economy }: Model): Counts => ({ first, business, plus, economy });

/** Everything inside an aircraft, on the whole screen: step by step, with what it brings at the side. */
export function CabinStudio({ desk, start, code: first, refit, road, refused, onUse, onDone, onClose }: { desk: Desk; start: string; code: string | null; refit: boolean; road: { start: Place; to: Place } | undefined; refused: string | null; onUse: (code: string | null) => void; onDone: () => void; onClose: () => void }) {
  const { home, state, act, paint } = desk;
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState(first);
  const [tab, setTab] = useState<Tab>("seats");
  const [title, setTitle] = useState("");
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const bare = bareOf(start);
  const year = yearNow(state);
  const model = modelOf(withCabin(bare, code));
  const cabin = cabinOf(model);
  // The maker's own cabin may give business a part that is not on the scale.
  const share = SHARES.reduce<number>((best, each) => (Math.abs(each - cabin.share) < Math.abs(best - cabin.share) ? each : best), 0);
  const codeWith = (patch: Partial<Cabin>): string => codeOf({ ...cabin, share, ...patch });
  const change = (patch: Partial<Cabin>): void => setCode(codeWith(patch));
  const profitOf = (each: string | null): number | null => (road ? tryOut(home, state, road.to, withCabin(bare, each), road.start)?.profit ?? null : null);
  const now = profitOf(code);
  const before = profitOf(first);
  const count = countOf(state, start);
  const cost = refitPrice(state, start, code, count);
  const rented = refit && !!state.fleet.find((each) => each.model === start)?.rented;
  const found = useMemo(() => (road ? bestCabin(home, state, road.to, start, road.start, cabinsHad(state, start).filter((each) => !refit || each !== first)) : null), [home, state, road, start, refit, first]);
  const same = code === first;
  const { cabins } = state;
  const presets = useMemo(() => presetsIn(year), [year]);
  const saved = cabins.find((each) => each.code === code);
  const ready = [...(found ? [{ code: found.code, label: t("fit.bestHere") }] : []), { code: null as string | null, label: t("fit.makers") }, ...presets.map((each) => ({ code: each.code, label: t(`fit.preset.${each.id}`) })), ...cabins.map((each) => ({ code: each.code, label: each.name }))];
  const seatsOf = countsOf(model);
  const trim = (kind: CabinClass) => trimOf(state.seats, kind, paint);
  const here = CABIN_CLASSES.filter((kind) => seatsOf[kind] > 0);
  const best = here[0] ?? "economy";

  /** One answer: a picture of it, what it is, and what it changes in a month. */
  const option = (key: string, name: string, about: string, picture: ReactNode, chosen: boolean, patch: Partial<Cabin>): ReactNode => {
    const then = chosen ? null : profitOf(codeWith(patch));
    const differs = then === null || now === null ? null : then - now;
    return (
      <button key={key} type="button" className="option" aria-pressed={chosen} onClick={() => change(patch)}>
        {picture}
        <span className="option-words"><b>{name}</b><small>{about}</small>
          {chosen ? <em className="chosen"><Check aria-hidden />{t("studio.chosen")}</em> : differs !== null && <em className={tone(differs)}>{Math.abs(differs) < NOTHING ? t("studio.nothing") : t("studio.month", { sum: gain(differs) })}</em>}
        </span>
      </button>
    );
  };
  /** How many seats of a class: every number this aircraft has room for. */
  const amounts = (kind: "first" | "business" | "plus", choices: Partial<Cabin>[]): ReactNode => {
    const seen = new Map<number, Partial<Cabin>>();
    for (const patch of choices) { const seats = modelOf(withCabin(bare, codeWith(patch)))[kind] ?? 0; if (!seen.has(seats)) seen.set(seats, patch); }
    if (!seen.has(seatsOf[kind])) seen.set(seatsOf[kind], {});
    return (
      <div className="amounts" role="group" aria-label={t("studio.howMany", { name: t(`studio.class.${kind}`) })}>
        {[...seen].sort(([one], [two]) => one - two).map(([seats, patch]) => <button key={seats} type="button" aria-pressed={seats === seatsOf[kind]} onClick={() => { if (seats !== seatsOf[kind]) change(patch); }}>{seats || t("fit.none")}</button>)}
      </div>
    );
  };
  const keep = (event: FormEvent): void => { event.preventDefault(); if (act({ do: "saveCabin", name: title.trim(), code: code! })) setTitle(""); };
  const amountsOf = (kind: CabinClass): ReactNode => kind === "first" ? amounts("first", FIRST_SEATS.map((seats) => ({ first: seats })))
    : kind === "business" ? amounts("business", SHARES.map((next) => ({ share: next })))
      : kind === "plus" ? amounts("plus", PLUS_SHARES.map((next) => ({ plus: next || undefined }))) : null;
  const { cards, panel } = useSeats({ desk, cabin, counts: seatsOf, year, now, countWith: (patch) => countsOf(modelOf(withCabin(bare, codeWith(patch)))), profitWith: (patch) => profitOf(codeWith(patch)), onChange: change, amounts: amountsOf });

  const layout = (
    <div className="classes">
      <p className="hint">{t("studio.frontToBack")}</p>
      {CABIN_CLASSES.filter((kind) => kind !== "plus" || canFit("plus", year)).map((kind) => (
        <section key={kind} className={`class-card ${kind}`} aria-labelledby={`class-${kind}`}>
          <div className={seatsOf[kind] ? "class-look" : "class-look is-empty"}><RowPicture cabin={cabin} kind={kind} colour={trim(kind)} />{!seatsOf[kind] && <p>{t("studio.empty")}</p>}</div>
          <div className="class-words">
            <h3 id={`class-${kind}`}><i className={`dot ${kind}`} />{t(`studio.class.${kind}`)}<span>{seatsOf[kind] ? t("fit.seats", { count: seatsOf[kind] }) : t("fit.none")}</span></h3>
            <p className="hint">{t(`studio.about.${kind}`)}</p>
            {amountsOf(kind)}
            {kind === "economy" && (
              <div className="part"><span className="part-name"><span id="studio-legs">{t("fit.legroom")}</span><b>{t(`fit.room.${cabin.legroom as 28}`)}, {unit("in", cabin.legroom)}</b></span>
                <div className="amounts" role="group" aria-labelledby="studio-legs">{LEGROOM.map((each) => <button key={each} type="button" aria-pressed={each === cabin.legroom} onClick={() => change({ legroom: each })}>{each}</button>)}</div>
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
  const shared = year < PHONES;
  const canShow = (each: "screens" | "power" | "light"): boolean => (each === "screens" ? screensIn(year) > 0 : each === "power" ? canFit("power", year) || isThere("wifi", year) : canFit("light", year));
  const systems = {
    screens: () => <div className="options">{([0, 1, 2, 3] as const).filter((each) => each <= screensIn(year)).map((each) => option(String(each), t(each === 1 && shared ? "fit.screen.shared" : `studio.screen.${each}`), t(each === 1 && shared ? "studio.screen.sharedAbout" : `studio.screen.${each}About`), <SeatPicture cabin={{ ...cabin, screens: each }} colour={trim("economy")} view="screens" year={year} />, cabin.screens === each, { screens: each }))}</div>,
    power: () => (
      <>
        {canFit("power", year) && <><h3>{t("studio.power.title")}</h3><div className="options">{([0, 1, 2] as const).map((each) => option(String(each), t(`studio.power.${each}`), t(`studio.power.${each}About`), <SeatPicture cabin={{ ...cabin, power: each || undefined }} colour={trim("economy")} view="power" year={year} />, (cabin.power ?? 0) === each, { power: each || undefined }))}</div></>}
        {isThere("wifi", year) && <><h3>{t("fit.wifi")}</h3><div className="options">{[false, true].map((each) => option(String(each), t(each ? "studio.wifi.yes" : "studio.wifi.no"), t(each ? "studio.wifi.yesAbout" : "studio.wifi.noAbout"), <SeatPicture cabin={{ ...cabin, wifi: each }} colour={trim("economy")} view="wifi" year={year} />, cabin.wifi === each, { wifi: each }))}</div></>}
      </>
    ),
    light: () => <div className="options">{([0, 1, 2] as const).map((each) => option(String(each), t(`studio.light.${each}`), t(`studio.light.${each}About`), <RowPicture cabin={{ ...cabin, light: each || undefined }} kind={best} colour={trim(best)} light />, (cabin.light ?? 0) === each, { light: each || undefined }))}</div>
  };
  const panels: Record<Tab, () => ReactNode> = {
    ready: () => {
      const earns = ready.map((each) => profitOf(each.code));
      const top = Math.max(...earns.map((each) => each ?? -Infinity));
      return (
        <div className="options">
          {ready.map((each, at) => {
            const made = modelOf(withCabin(bare, each.code));
            const profit = earns[at] ?? null;
            return (
              <button key={`${at}${each.label}`} type="button" className="option" aria-pressed={each.code === code} onClick={() => setCode(each.code)}>
                <RowPicture cabin={cabinOf(made)} kind={made.business && (at === 0 || cabinOf(made).share >= 15) ? "business" : "economy"} colour={trim(made.business && (at === 0 || cabinOf(made).share >= 15) ? "business" : "economy")} light={at === 0 || (made.business > 0 && cabinOf(made).share < 15)} />
                <span className="option-words"><b>{each.label}</b><small>{seatWords(made)}</small>
                  {profit !== null && <em className={tone(profit)}>{t("studio.month", { sum: gain(profit) })}{(at > 0 || !found) && profit === top && <strong>{t("fit.best")}</strong>}</em>}
                </span>
              </button>
            );
          })}
        </div>
      );
    },
    layout: () => layout,
    seats: () => cards,
    systems: () => <>{canShow("screens") && <><h3>{t("studio.tab.screens")}</h3>{systems.screens()}</>}{canShow("power") && systems.power()}{canShow("light") && <><h3>{t("studio.tab.light")}</h3>{systems.light()}</>}</>,
    food: () => <div className="options">{([0, 1, 2] as const).map((each) => option(String(each), t(`studio.food.${each}`), t(`studio.food.${each}About`), <SeatPicture cabin={{ ...cabin, food: each }} colour={trim("economy")} view="food" year={year} />, cabin.food === each, { food: each }))}</div>
  };
  const shown = TABS.filter((each) => each !== "systems" || (["screens", "power", "light"] as const).some(canShow));

  const plan = (
    <section className="plan-card" aria-label={t("studio.plan")}>
      <div className="plan-legend">
        {here.map((kind) => <span key={kind}><i className={`dot ${kind}`} />{t(`studio.class.${kind}`)} <b>{seatsOf[kind]}</b></span>)}
        <span className="total">{t("studio.total", { seats: model.seats, most: mostSeats(modelOf(bare)) })}</span>
      </div>
      <div className="plan-wide"><SeatMap model={model} detail /></div>
      <div className="plan-legend keys"><span><i className="dot galley" />{t("studio.galley")}</span><span><i className="dot toilet" />{t("studio.toilet")}</span><span><i className="dot exit" />{t("studio.door")}</span></div>
    </section>
  );
  const preview = <CabinPreview cabin={cabin} classes={here} colour={trim} />;

  return (
    <dialog ref={dialog} className="studio" aria-labelledby="studio-title" onClose={onClose}>
      <header className="studio-head">
        <button type="button" className="plain" aria-label={t("studio.leave")} onClick={() => dialog.current?.close()}><X aria-hidden /><span>{t("studio.leave")}</span></button>
        <h1 id="studio-title"><span>{model.name}</span><ChevronRight aria-hidden /><span>{t("studio.cabin")}</span><ChevronRight aria-hidden /><b>{t(`studio.tab.${tab}`)}</b></h1>
        <button type="button" className="plain bordered" aria-label={t("studio.again")} disabled={same} onClick={() => setCode(first)}><RotateCcw aria-hidden /><span>{t("studio.again")}</span></button>
        {refit
          ? <button type="button" className="save" disabled={same || state.cash < cost} onClick={() => { if (act({ do: "refit", model: start, cabin: code, count, name: road && code !== null && code === found?.code && cabinName(cabins, code) === t("fit.other") ? t("fit.bestFor", { city: cityName(road.to.id) }) : undefined })) onDone(); }}>{same ? t("refit.same") : t("studio.fit", { count, sum: sum(cost) })}</button>
          : <button type="button" className="save" onClick={() => onUse(code)}><Check aria-hidden />{t("studio.use")}</button>}
      </header>
      <div className="studio-body">
        <aside className="studio-side">
          {refused && <p className="check warning" role="alert">{refused}</p>}
          {tab === "seats" && panel}
          <section className="card">
            <h2><Sparkles aria-hidden />{t("studio.rating.title")}</h2>
            <table className="ratings">
              <thead><tr><th scope="col">{t("studio.rating.of")}</th>{(["seat", "fun", "sleep"] as const).map((key) => <th key={key} scope="col">{t(`studio.rating.${key}`)}</th>)}</tr></thead>
              <tbody>{here.map((kind) => { const rated = ratingOf(cabin, kind); return <tr key={kind}><th scope="row"><i className={`dot ${kind}`} />{t(`studio.class.${kind}`)}<small>{t(`seats3d.name.${seatIn(cabin, kind)}`)}</small></th>{(["seat", "fun", "sleep"] as const).map((key) => <td key={key}>{fixed(rated[key], 1)}</td>)}</tr>; })}</tbody>
            </table>
            <dl className="comfort">
              <div><dt>{t("fit.shortFlights")}</dt><dd><Stars value={comfortOf(model, SHORT, year)} label={t("fit.shortFlights")} /></dd></div>
              <div><dt>{t("fit.longFlights")}</dt><dd><Stars value={comfortOf(model, LONG, year)} label={t("fit.longFlights")} /></dd></div>
            </dl>
          </section>
          <section className="card">
            <h2>{t("studio.money")}</h2>
            <dl className="figures">
              {road && now !== null && <div className="sum"><dt>{cityName(road.start.id)} – {cityName(road.to.id)}</dt><dd className={tone(now)}>{gain(now)}</dd></div>}
              {road && now !== null && before !== null && !same && <div><dt>{t("studio.against")}</dt><dd className={tone(now - before)}>{gain(now - before)}</dd></div>}
              {refit ? <div><dt>{t("studio.costs", { count })}</dt><dd>{same ? sum(0) : sum(cost)}</dd></div>
                : <><div><dt>{t("studio.price")}</dt><dd>{sum(priceOf(state, model.id))}</dd></div><div><dt>{t("studio.rent")}</dt><dd>{sum(leaseOf(state, model.id))}</dd></div></>}
            </dl>
            {found && now !== null && road && (found.profit - now > NOTHING && found.code !== code
              ? <button type="button" className="plain bordered best-here" onClick={() => setCode(found.code)}><Trophy aria-hidden /><span>{t("fit.bestHere")}<b className="up">{t("studio.month", { sum: gain(found.profit - now) })}</b></span></button>
              : <p className="hint up">{t("studio.isBest")}</p>)}
            <p className="hint">{t("studio.moneyHint")}</p>
            {rented && !same && <p className="hint">{t("refit.rented")}</p>}
            {refit && !same && state.cash < cost && <p className="hint down">{t("why.noMoney")}</p>}
            {refit && count > 1 && !same && <button type="button" className="link" onClick={() => onUse(code)}>{t("studio.some")}</button>}
          </section>
          {saved ? <button type="button" className="link" onClick={() => act({ do: "dropCabin", name: saved.name })}><Trash2 aria-hidden />{t("fit.forget", { name: saved.name })}</button>
            : code !== null && !presets.some((each) => each.code === code) && (
              <form className="keep" onSubmit={keep}>
                <input value={title} maxLength={24} aria-label={t("fit.nameIt")} placeholder={t("fit.nameIt")} onChange={(event) => setTitle(event.target.value)} />
                <button type="submit" className="plain bordered" disabled={!title.trim() || (cabins.length >= MOST_SAVED && !cabins.some((each) => each.name === title.trim()))}><Save aria-hidden />{t("fit.keep")}</button>
                <p className="hint">{cabins.some((each) => each.name === title.trim()) ? t("fit.replaces", { name: title.trim() }) : t("fit.keepHint")}</p>
              </form>
            )}
        </aside>
        <div className="studio-work">
          <div className="studio-tabs" role="tablist" aria-label={t("studio.title")}>
            {shown.map((each) => { const Icon = TAB_ICONS[each]; return <button key={each} type="button" role="tab" id={`studio-tab-${each}`} aria-controls="studio-panel" aria-selected={tab === each} onClick={() => { setTab(each); if (dialog.current) dialog.current.scrollTop = 0; }}><Icon aria-hidden />{t(`studio.tab.${each}`)}</button>; })}
          </div>
          <div id="studio-panel" role="tabpanel" aria-labelledby={`studio-tab-${tab}`} className="studio-panel">
            {tab === "layout" && plan}
            {(tab === "ready" || tab === "systems") && preview}
            {panels[tab]()}
            {(tab === "seats" || tab === "layout") && preview}
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** The seats of a cabin by class, those there are. */
export function seatWords({ first = 0, business, plus = 0, economy }: Model): string {
  const all: Record<CabinClass, number> = { first, business, plus, economy };
  return CABIN_CLASSES.filter((kind) => all[kind] > 0).map((kind) => t(`studio.short.${kind}`, { seats: all[kind] })).join(", ");
}
