import { useMemo, useRef, useState } from "react";
import { ArrowUpFromLine, ChartNoAxesColumnIncreasing, Coins, Handshake, House, Percent, Route as RouteIcon, Star, UserPlus, Users } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { DEALS, MOST_PARTNERS, PARTNERS, PARTNER_NAME, PARTNER_ROUTES, ZONES, closeIn, dealOf, partnerHome, zoneOf, type Zone } from "@isputnik/games-engine/aviation/airline/brand";
import { onceKnown, partnerBar, resultOf, startOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { soldNow, type Model } from "@isputnik/games-engine/aviation/airline/market";
import { distance } from "@isputnik/games-engine/aviation/airline/places";
import { placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { SideView, hasPicture } from "./SideView";
import { World } from "./World";
import { dateOf, gain, sum, tone } from "./airline-money";
import type { Look, Pin, Way } from "./scene/map";
import { t } from "./text";
import { cityName, tens, whole } from "./words";

/** Each partner flies in colours of its own. */
const PAINTS: Record<Zone, Airline["paint"]> = {
  europe: { base: "#f6f5f1", tail: "#8c1d2f", accent: "#d9b35b", belly: "#c8ccd0" },
  northAmerica: { base: "#eef2f5", tail: "#1f4e8c", accent: "#e2b13c", belly: "#b9c3cb" },
  latinAmerica: { base: "#f7f5fb", tail: "#6a3fa0", accent: "#f08a4b", belly: "#cdc8d6" },
  middleEast: { base: "#f5f1e6", tail: "#1e6b4a", accent: "#c79a3a", belly: "#d0c8b4" },
  africa: { base: "#fbf4e6", tail: "#d0671c", accent: "#3b2a20", belly: "#d4c6ae" },
  asia: { base: "#f4f7f5", tail: "#0e7c7b", accent: "#e9c46a", belly: "#c3cecb" },
  oceania: { base: "#eff7fb", tail: "#0b87c9", accent: "#f2705b", belly: "#b9cfdb" }
};
type Kind = "usual" | "close";
const percent = (part: number): string => `${Math.round(part * 100)}%`;
const without = (state: State, zone: Zone): State => ({ ...state, partners: state.partners.filter((each) => each !== zone), close: state.close.filter((each) => each !== zone) });
const withDeal = (state: State, zone: Zone, kind: Kind): State => { const bare = without(state, zone); return { ...bare, partners: [...bare.partners, zone], close: kind === "close" ? [...bare.close, zone] : bare.close }; };
/** The airline's flights abroad to a part of the world. */
const flownTo = ({ home, state }: Desk, zone: Zone) => state.routes.filter(({ to }) => { const at = placeOf(to)!; return at.country !== home.country && zoneOf(at) === zone; });
const peopleOf = ({ home }: Desk, state: State, routes: State["routes"]): number => routes.reduce((all, route) => all + resultOf(home, state, route).passengers, 0);
/** One of the larger aircraft of the year, each partner another. */
function aircraftOf(state: State, zone: Zone): Model {
  const sold = soldNow(state);
  const pictured = sold.filter(({ id }) => hasPicture(id));
  const large = [...(pictured.length ? pictured : sold)].sort((one, two) => two.length - one.length);
  return large[ZONES.indexOf(zone) % large.length]!;
}

/** Airlines from other parts of the world: who they are, where they fly with this one, and what a deal brings. */
export function Partners({ desk }: { desk: Desk }) {
  const { founding, home, state } = desk;
  const rows = useMemo(() => {
    const now = desk.state;
    return ZONES.map((zone) => ({ zone, routes: flownTo(desk, zone).length, net: onceKnown(desk.founding, desk.home, withDeal(now, zone, now.close.includes(zone) ? "close" : "usual")) - onceKnown(desk.founding, desk.home, without(now, zone)) }))
      .sort((one, two) => Number(now.partners.includes(two.zone)) - Number(now.partners.includes(one.zone)) || two.net - one.net);
  }, [desk]);
  const [picked, setPicked] = useState<Zone | null>(null);
  const zone = picked ?? rows[0]!.zone;
  const totals = useMemo(() => {
    const abroad = desk.state.partners.flatMap((each) => flownTo(desk, each));
    const none: State = { ...desk.state, partners: [], close: [] };
    return { people: peopleOf(desk, desk.state, abroad) - peopleOf(desk, none, abroad), net: desk.state.partners.length ? onceKnown(founding, home, state) - onceKnown(founding, home, none) : 0 };
  }, [desk, founding, home, state]);
  const bar = partnerBar(state);
  const joining = !opened(state, "partner") ? "partner" : state.partners.length && !opened(state, "alliance") ? "alliance" : null;
  const wants = PARTNER_NAME[state.partners.length];
  const detail = useRef<HTMLDivElement>(null);
  const pick = (next: Zone): void => {
    setPicked(next);
    if (window.matchMedia("(max-width: 1250px)").matches) detail.current?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <dl className="lounge-sum">
        <div><Handshake aria-hidden /><dd>{t("partner.of", { count: state.partners.length, most: MOST_PARTNERS })}</dd><dt>{t("partner.have")}</dt></div>
        <div><Users aria-hidden /><dd>{totals.people > 0 ? "+" : ""}{tens(totals.people)}</dd><dt>{t("partner.moreAll")}</dt></div>
        <div><Coins aria-hidden /><dd className={tone(totals.net)}>{gain(totals.net)}</dd><dt>{t("partner.netAll")}</dt></div>
        <div><Star aria-hidden /><dd>{wants ?? "–"}</dd><dt>{wants ? t("partner.wants", { now: whole(state.regard) }) : t("partner.enough", { count: MOST_PARTNERS })}</dt></div>
      </dl>
      <p className="hint">{t("partner.about")}</p>
      {joining && <Locked desk={desk} step={joining} />}
      {bar === null && !joining && <p className="hint up">{t("partner.ready")}</p>}
      <div className="lounge-page">
        <div className="lounge-cards">
          {rows.map(({ zone: each, routes, net }) => {
            const mine = state.partners.includes(each);
            return (
              <button key={each} type="button" className={`lounge-card partner-card${mine ? " is-mine" : ""}`} aria-pressed={each === zone} onClick={() => pick(each)}>
                <span className="partner-sky"><SideView model={aircraftOf(state, each)} paint={PAINTS[each]} /></span>
                <span className="lounge-words"><span><b>{PARTNERS[each]}</b><small>{t(`partner.zone.${each}`)}</small></span>
                  <span className="lounge-side"><Badge state={state} zone={each} /><small>{routes ? <><span className={tone(net)}>{gain(net)}</span> {t("routes.aMonth")}</> : t("partner.noRoutes")}</small></span></span>
              </button>
            );
          })}
        </div>
        <div ref={detail} className="lounge-side-page"><Detail key={zone} desk={desk} zone={zone} barred={joining !== null} /></div>
      </div>
    </>
  );
}

const Badge = ({ state, zone }: { state: State; zone: Zone }) => <em className={state.partners.includes(zone) ? "badge is-open" : "badge"}>{t(state.close.includes(zone) ? "partner.stage.close" : state.partners.includes(zone) ? "partner.stage.usual" : "partner.stage.none")}</em>;

/** Farther apart than this, two places don't fit on the small map together. */
const BOTH = 7500;
/** The middle between two places, the short way round, and from how far both are seen; or only the second. */
function between(one: Place, two: Place): Look {
  if (distance(one, two) > BOTH) return { lat: two.lat, lon: two.lon, away: 2 };
  const step = ((two.lon - one.lon + 540) % 360) - 180;
  return { lat: (one.lat + two.lat) / 2, lon: ((one.lon + step / 2 + 540) % 360) - 180, away: Math.min(3.4, 1.35 + distance(one, two) / 6500) };
}
const pinOf = (at: Place, more: Partial<Pin>): Pin => ({ id: at.id, name: cityName(at.id), lat: at.lat, lon: at.lon, code: at.airport, ...more });

function Detail({ desk, zone, barred }: { desk: Desk; zone: Zone; barred: boolean }) {
  const { founding, home, state, act } = desk;
  const [ending, setEnding] = useState(false);
  const mine = state.partners.includes(zone);
  const close = state.close.includes(zone);
  const hub = placeOf(partnerHome(zone, home.id))!;
  const deal = dealOf(state, zone);
  const flown = useMemo(() => flownTo(desk, zone), [desk, zone]);
  const { people, more, share, net } = useMemo(() => {
    const [bare, usual, closer] = [without(desk.state, zone), withDeal(desk.state, zone, "usual"), withDeal(desk.state, zone, "close")];
    const now = desk.state.close.includes(zone) ? closer : usual;
    const { cut } = dealOf(now, zone);
    const none = onceKnown(founding, home, bare);
    const before = peopleOf(desk, bare, flown);
    return {
      people: before, more: peopleOf(desk, now, flown) - before,
      // What is left of the tickets is all but the partner's part.
      share: (flown.reduce((all, route) => { const { income, sales } = resultOf(home, now, route); return all + income - sales; }, 0) * cut) / (1 - cut) / 1e6,
      net: { usual: onceKnown(founding, home, usual) - none, close: onceKnown(founding, home, closer) - none }
    };
  }, [desk, founding, home, zone, flown]);
  const { pins, lines } = useMemo(() => {
    const at = pinOf(home, { tone: "flown" });
    const ends = flown.map((route) => [startOf(home, route), placeOf(route.to)!] as const);
    const all = new Map<string, Pin>([[home.id, at], ...ends.flatMap((pair) => pair.map((each) => [each.id, pinOf(each, { tone: "flown" })] as const))]);
    const ours = all.get(hub.id);
    all.set(hub.id, pinOf(hub, { chosen: true, size: 5 }));
    const ways: Way[] = ends.map(([from, to]) => [all.get(from.id)!, all.get(to.id)!]);
    // No flight of the airline's own goes to its city yet.
    if (!ours) ways.push([at, all.get(hub.id)!, true]);
    return { pins: [...all.values()], lines: ways };
  }, [home, hub, flown]);
  const look = useMemo(() => between(home, hub), [home, hub]);
  const bar = mine ? null : partnerBar(state);
  const wait = closeIn(state, zone);
  const better = net.close - net.usual;
  const why = bar === "unknown" ? t("partner.unknown", { name: PARTNER_NAME[state.partners.length]!, now: whole(state.regard) }) : bar === "fewRoutes" ? t("partner.fewRoutes", { count: PARTNER_ROUTES }) : bar === "enough" ? t("partner.full", { count: MOST_PARTNERS }) : bar ? t("lounge.short", { sum: sum(DEALS.usual.cost - state.cash) }) : null;
  return (
    <section className="block lounge-detail partner-detail" aria-labelledby="partner-title">
      <header><div><h2 id="partner-title">{PARTNERS[zone]}</h2><p><House aria-hidden />{t("partner.lives", { city: cityName(hub.id), zone: t(`partner.zone.${zone}`) })}</p></div><Badge state={state} zone={zone} /></header>
      {/* Only to look at: the large map is for moving about. */}
      <div className="partner-map" inert><World pins={pins} lines={lines} look={look} onPick={() => {}} /></div>
      <dl className="lounge-facts">
        <div><RouteIcon aria-hidden /><dt>{t("partner.routes")}</dt><dd>{whole(flown.length)}</dd></div>
        <div><Users aria-hidden /><dt>{t("partner.people")}</dt><dd>{tens(people)}</dd></div>
        <div><UserPlus aria-hidden /><dt>{t("partner.more")}</dt><dd>+{tens(more)}</dd></div>
        <div><Percent aria-hidden /><dt>{t("partner.share", { percent: percent(deal.cut) })}</dt><dd>{sum(-share)}</dd></div>
        <div><Coins aria-hidden /><dt>{t("partner.monthly")}</dt><dd>{sum(-deal.monthly)}</dd></div>
        <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("partner.net")}</dt><dd className={tone(net[close ? "close" : "usual"])}>{gain(net[close ? "close" : "usual"])}</dd></div>
      </dl>
      {people > 0 && more < people * deal.draw * 0.7 && <p className="hint">{t("partner.packed", { percent: percent(deal.draw) })}</p>}
      <p className="hint">{flown.length ? net[close ? "close" : "usual"] < 0 ? t("partner.few") : t("partner.netHint") : t("partner.nowhere")}</p>
      {!mine && <div className="lounge-go"><button type="button" className="save" disabled={barred || bar !== null} onClick={() => act({ do: "partner", zone, join: true })}><Handshake aria-hidden />{t("partner.join", { sum: sum(DEALS.usual.cost) })}</button></div>}
      {!mine && !barred && why && <p className="hint">{why}</p>}
      {mine && (
        <ul className="terminal-more">
          <li>
            <ArrowUpFromLine aria-hidden /><div><b>{t("partner.close.title")}</b><small>{close ? t("partner.close.is") : t("partner.close.would", { draw: percent(DEALS.close.draw), cut: percent(DEALS.close.cut), sum: sum(DEALS.close.monthly) })}</small>
              {!close && <small>{t(better >= 0 ? "partner.close.better" : "partner.close.worse")} <span className={tone(better)}>{gain(better)}</span> {t("routes.aMonth")}</small>}
              {!close && wait > 0 && <small>{t("partner.close.wait", { date: dateOf(state.month + wait) })}</small>}
              {!close && !wait && state.cash < DEALS.close.cost && <small className="down">{t("lounge.short", { sum: sum(DEALS.close.cost - state.cash) })}</small>}</div>
            {!close && !wait && <button type="button" className="plain bordered" disabled={state.cash < DEALS.close.cost} onClick={() => act({ do: "partner", zone, join: true, close: true })}>{t("partner.close.start", { sum: sum(DEALS.close.cost) })}</button>}
          </li>
        </ul>
      )}
      {mine && !ending && <div className="lounge-go"><button type="button" className="plain bordered" onClick={() => setEnding(true)}>{t("partner.end")}</button></div>}
      {ending && <div className="check warning"><p>{t("partner.sure", { partner: PARTNERS[zone] })}</p><div className="go"><button type="button" className="plain bordered" onClick={() => setEnding(false)}>{t("partner.keep")}</button><button type="button" className="save" onClick={() => { setEnding(false); act({ do: "partner", zone, join: false }); }}>{t("partner.end")}</button></div></div>}
    </section>
  );
}
