import { useMemo, useState } from "react";
import { Utensils } from "lucide-react";
import { BRAND_BEST, LEVELS, NAME_STEP, MOST_PARTNERS, PARTNERS, PARTNER_COST, PARTNER_MONTHLY, PARTNER_NAME, PARTNER_ROUTES, STYLES, ZONES, cabinPoints, drawOf, nameAhead, styleCost, type Zone } from "@isputnik/games-engine/aviation/airline/brand";
import { BOUGHT_DRAW, MOST_BOUGHT, TERMINAL_DRAW, TERMINAL_MONTHS, TERMINAL_SAVES, terminalAt, terminalCost } from "@isputnik/games-engine/aviation/airline/grand";
import { forSale, loungeCost, loungeMonthly, onceKnown, partnerBar, sizeOf, takeOver, type State } from "@isputnik/games-engine/aviation/airline/game";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { dateFirst, gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { cityName, fixed } from "./words";

/** What the airline does for its name, and what a good name opens: lounges and partners. */
export function Reputation({ desk: { founding, home, state, act, onBoard, onStep } }: { desk: Desk }) {
  const size = sizeOf(state);
  const [buying, setBuying] = useState<string | null>(null);
  // What each choice brings a month in the end, against doing nothing there.
  const brings = useMemo(() => {
    const at = (change: Partial<State>): number => onceKnown(founding, home, { ...state, ...change });
    const now = at({});
    return {
      styles: STYLES.map((kind) => { const by = LEVELS.map((level) => (level === state.style[kind] ? now : at({ style: { ...state.style, [kind]: level } }))); return by.map((each) => each - by[0]!); }),
      lounge: (city: string) => at({ lounges: [...state.lounges.filter((each) => each !== city), city] }) - at({ lounges: state.lounges.filter((each) => each !== city) }),
      terminal: (city: string) => { const others = state.terminals.filter((each) => each.city !== city); return at({ terminals: [...others, { city, ready: 0, paid: 0 }] }) - at({ terminals: others }); },
      airlines: forSale(founding, home, state).map((each) => ({ ...each, bar: takeOver(founding, home, { ...state, cash: Infinity }, each.rival.name).refused })),
      partners: ZONES.map((zone) => ({ zone, more: at({ partners: [...state.partners.filter((each) => each !== zone), zone] }) - at({ partners: state.partners.filter((each) => each !== zone) }) }))
        .sort((one, two) => Number(state.partners.includes(two.zone)) - Number(state.partners.includes(one.zone)) || two.more - one.more)
    };
  }, [founding, home, state]);
  const name = Math.round(state.regard);
  const ahead = Math.round(nameAhead(state));
  const more = Math.round((drawOf(state) - 1) * 100);
  const cabins = Math.round(cabinPoints(state));
  // It rises no faster for doing more at once, but all of it must be paid from the first month.
  const pace = nameAhead(state) - state.regard > NAME_STEP ? "wait" : STYLES.some((kind) => !state.style[kind]) && ahead >= name ? "add" : null;
  const bar = partnerBar(state);
  const joining = !opened(state, "partner") ? "partner" : state.partners.length && !opened(state, "alliance") ? "alliance" : null;
  const wants = PARTNER_NAME[Math.min(state.partners.length, MOST_PARTNERS - 1)]!;
  return (
    <div className="columns">
      <div className="group">
      <h2>{t("name.title")}</h2>
      <section className="card name">
        <p className="total"><span>{t(`name.is.${name < 40 ? "poor" : name < 58 ? "plain" : name < 75 ? "good" : "great"}`)}</span><b>{t("name.of", { now: name })}</b></p>
        <div className="use" role="img" aria-label={t("name.of", { now: name })}><i style={{ width: `${name}%` }} /></div>
        <p className="hint">{[more !== 0 && t(more > 0 ? "name.more" : "name.fewer", { percent: Math.abs(more) }), t(ahead > name ? "name.rising" : ahead < name ? "name.falling" : "name.stays", { to: ahead })].filter(Boolean).join(" ")}</p>
        {pace && <p className="hint"><b>{t(`name.pace.${pace}`)}</b> {t("name.pace.why", { points: fixed(NAME_STEP, 1) })}</p>}
        <p className="hint">{t(cabins > 0 ? "name.cabins.good" : cabins < 0 ? "name.cabins.poor" : "name.cabins.plain")}</p>
      </section>
      <p className="hint">{t("name.brings")}</p>
      </div>
      {STYLES.map((kind, row) => (
        <section key={kind} className="card name" aria-labelledby={`name-${kind}`}>
          <h3 id={`name-${kind}`}>{t(`name.${kind}.title`)}</h3>
          <div className="kinds" role="group" aria-labelledby={`name-${kind}`}>
            {LEVELS.map((level) => <button key={level} type="button" aria-pressed={state.style[kind] === level} disabled={level === BRAND_BEST && state.style[kind] !== level && !opened(state, "best")} onClick={() => { if (state.style[kind] !== level) act({ do: "style", kind, level }); }}>{t(`name.${kind}.${level}`)}</button>)}
          </div>
          <p className="hint">{t(`name.${kind}.about${state.style[kind] as 0 | 1 | 2}`)}</p>
          <dl className="levels">
            {LEVELS.slice(1).map((level) => <div key={level}><dt>{t(`name.${kind}.${level}`)}</dt><dd>{t("name.costs", { sum: sum(styleCost(kind, level, size)) })}</dd><dd className={tone(brings.styles[row]![level]!)}>{gain(brings.styles[row]![level]!)}</dd></div>)}
          </dl>
          {!opened(state, "best") && state.style[kind] < BRAND_BEST && <Locked step="best" onSee={onStep} />}
        </section>
      ))}
      <div className="group">
      <h2>{t("board.title")}</h2>
      <section className="card name">
        <p className="hint">{t("board.about")}</p>
        {!opened(state, "board") && <Locked step="board" onSee={onStep} />}
        <div className="go"><button type="button" className={opened(state, "board") ? "save" : "plain bordered"} onClick={onBoard}><Utensils aria-hidden />{t("board.open")}</button></div>
      </section>
      </div>
      <div className="group">
      <h2>{t("lounge.title")}</h2>
      <p className="hint">{t("lounge.about")}</p>
      {!opened(state, "lounge") && <Locked step="lounge" onSee={onStep} />}
      {[home.id, ...(state.base ? [state.base] : [])].map((city) => {
        const open = state.lounges.includes(city);
        const worth = brings.lounge(city);
        return (
          <section key={city} className="card name">
            <h3>{t(open ? "lounge.open" : "lounge.at", { city: cityName(city) })}</h3>
            <p className="hint">{t("lounge.costs", { sum: sum(loungeMonthly(state, city)) })} {t("name.wouldBring")} <b className={tone(worth)}>{gain(worth)}</b> {t("routes.aMonth")}</p>
            <div className="go">{open
              ? <button type="button" className="plain bordered" onClick={() => act({ do: "lounge", city, open: false })}>{t("lounge.close")}</button>
              : <button type="button" className="save" disabled={!opened(state, "lounge") || state.cash < loungeCost(state, city)} onClick={() => act({ do: "lounge", city, open: true })}>{t("lounge.build", { sum: sum(loungeCost(state, city)) })}</button>}</div>
          </section>
        );
      })}
      </div>
      <div className="group">
      <h2>{t("terminal.title")}</h2>
      <p className="hint">{t("terminal.about", { percent: Math.round(TERMINAL_DRAW * 100), saves: Math.round(TERMINAL_SAVES * 100), count: TERMINAL_MONTHS })}</p>
      {!opened(state, "terminal") && <Locked step="terminal" onSee={onStep} />}
      {[home.id, ...(state.base ? [state.base] : [])].map((city) => {
        const has = state.terminals.find((each) => each.city === city);
        const worth = brings.terminal(city);
        return (
          <section key={city} className="card name">
            <h3>{t(has && terminalAt(state, city) ? "terminal.yours" : "terminal.at", { city: cityName(city) })}</h3>
            {has && !terminalAt(state, city) && <p className="hint">{t("terminal.building", { city: cityName(city), date: dateFirst(has.ready) })}</p>}
            <p className="hint">{t(has && terminalAt(state, city) ? "terminal.brings" : "name.wouldBring")} <b className={tone(worth)}>{gain(worth)}</b> {t("routes.aMonth")}</p>
            {!has && <div className="go"><button type="button" className="save" disabled={!opened(state, "terminal") || state.cash < terminalCost(state)} onClick={() => act({ do: "terminal", city })}>{t("terminal.build", { sum: sum(terminalCost(state)) })}</button></div>}
          </section>
        );
      })}
      </div>
      <div className="group">
      <h2>{t("partner.title")}</h2>
      <p className="hint">{t("partner.about", { sum: sum(PARTNER_MONTHLY) })}</p>
      {joining && <Locked step={joining} onSee={onStep} />}
      {bar === null && !joining && <p className="hint up">{t("partner.ready")}</p>}
      {bar && bar !== "enough" && <p className="hint">{bar === "unknown" ? t("partner.unknown", { name: wants }) : bar === "fewRoutes" ? t("partner.fewRoutes", { count: PARTNER_ROUTES }) : t("why.noMoney")}</p>}
      {bar === "enough" && <p className="hint">{t("partner.enough", { count: MOST_PARTNERS })}</p>}
      <ul className="promises partners">
        {brings.partners.map(({ zone, more: worth }) => <PartnerRow key={zone} zone={zone} worth={worth} joined={state.partners.includes(zone)} barred={bar !== null || joining !== null} onChange={(join) => act({ do: "partner", zone, join })} />)}
      </ul>
      </div>
      <div className="group">
      <h2>{t("takeOver.title")}</h2>
      <p className="hint">{t("takeOver.about", { count: MOST_BOUGHT })}</p>
      {!opened(state, "takeOver") && <Locked step="takeOver" onSee={onStep} />}
      {state.bought.length > 0 && <p className="hint up">{t("takeOver.yours", { names: state.bought.map(({ name: each }) => each).join(", ") })}{state.bought.length >= MOST_BOUGHT && ` ${t("takeOver.enough")}`}</p>}
      {state.bought.length < MOST_BOUGHT && brings.airlines.map(({ rival, strong, cost, bar: no, brings: worth }) => (
        <section key={rival.name} className="card name">
          <h3>{rival.name}</h3>
          <p className="hint">{t(`takeOver.${strong ? "strong" : rival.kind}`, { percent: Math.round(BOUGHT_DRAW[rival.kind] * 100) })} {t("name.wouldBring")} <b className={tone(worth)}>{gain(worth)}</b> {t("routes.aMonth")}</p>
          {no ? <p className="hint">{t("takeOver.last")}</p>
            : buying === rival.name
              ? <><p>{t("takeOver.ask", { rival: rival.name, sum: sum(cost) })}</p><div className="go"><button type="button" className="plain" onClick={() => setBuying(null)}>{t("ask.no")}</button><button type="button" className="save" onClick={() => { act({ do: "takeOver", rival: rival.name }); setBuying(null); }}>{t("takeOver.yes")}</button></div></>
              : <div className="go"><button type="button" className="save" disabled={!opened(state, "takeOver") || state.cash < cost} onClick={() => setBuying(rival.name)}>{t("takeOver.buy", { sum: sum(cost) })}</button></div>}
        </section>
      ))}
      </div>
    </div>
  );
}

function PartnerRow({ zone, worth, joined, barred, onChange }: { zone: Zone; worth: number; joined: boolean; barred: boolean; onChange: (join: boolean) => void }) {
  return (
    <li>
      <span><b>{PARTNERS[zone]}</b><small>{t(`partner.zone.${zone}`)}. <i className={tone(worth)}>{gain(worth)}</i> {t("routes.aMonth")}</small></span>
      {joined ? <button type="button" className="plain bordered" onClick={() => onChange(false)}>{t("partner.end")}</button>
        : <button type="button" className="plain bordered" disabled={barred} onClick={() => onChange(true)}>{t("partner.join", { sum: sum(PARTNER_COST) })}</button>}
    </li>
  );
}
