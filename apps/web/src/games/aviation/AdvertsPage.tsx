import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, ChartNoAxesColumnIncreasing, Coins, Globe, Hourglass, Megaphone, Rocket, Route as RouteIcon, Star, UserPlus, Users } from "lucide-react";
import { CAMPAIGN, CAMPAIGNS, MOST_CAMPAIGNS, TIRED, campaignAt, routesTo, runs, type CampaignKind, type Where } from "@isputnik/games-engine/aviation/airline/adverts";
import { BRAND_BEST, LEVELS, ZONES, pointsOf, styleCost } from "@isputnik/games-engine/aviation/airline/brand";
import { KNOWN } from "@isputnik/games-engine/aviation/airline/events";
import { campaignBrings, campaignFor, onceKnown, resultOf, sizeOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { has as opened } from "@isputnik/games-engine/aviation/airline/progress";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import type { Desk } from "./Headquarters";
import { Locked } from "./Progress";
import { dateOf, gain, sum, tone } from "./airline-money";
import type { AdvertShot, Medium } from "./scene/advert";
import { t } from "./text";
import { countryName, tens, whole } from "./words";

const WHERES = ["home", ...ZONES] as const;
const percent = (part: number): string => `${Math.round(part * 100)}%`;
const placeName = ({ home }: Pick<Desk, "home">, where: Where): string => (where === "home" ? countryName(home.country) : t(`partner.zone.${where}`));
/** The aircraft the airline has most of is in its adverts. */
function starOf({ state }: Desk): Design {
  const [most] = [...state.fleet].filter(({ owned, rented }) => owned + rented > 0).sort((one, two) => two.owned + two.rented - one.owned - one.rented);
  return most ? modelOf(most.model).design : TEMPLATES.narrow;
}
function shotOf(desk: Desk, medium: Medium, where: Where | null, empty = false): AdvertShot {
  const { tail, accent, base, belly } = desk.paint;
  return { medium, name: desk.name, words: where ? t("advert.words", { where: placeName(desk, where) }) : t("advert.slogan"), paint: { tail, accent, base, belly }, design: starOf(desk), sky: where ? WHERES.indexOf(where) : 0, ...(empty ? { empty } : {}) };
}
/** One after another, so that the page answers between them. */
let line: Promise<unknown> = Promise.resolve();
function Photo({ shot }: { shot: AdvertShot }) {
  const words = JSON.stringify(shot);
  const [picture, setPicture] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    line = line.then(async () => {
      if (gone) return;
      // The 3D part is large and comes only when somebody looks.
      const { advertPicture } = await import("./scene/advert");
      await new Promise((next) => { window.setTimeout(next, 20); });
      if (!gone) { setPicture(advertPicture(JSON.parse(words) as AdvertShot)); setFailed(false); }
    }).catch((error: unknown) => { console.error(error); if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [words]);
  return <span className="advert-photo" aria-busy={!picture && !failed}>{picture ? <img src={picture} alt="" width={1120} height={600} /> : failed && <small>{t("studio.preview.unavailable")}</small>}</span>;
}

const STEADY: readonly Medium[] = ["station", "station", "square"];
const MEDIUM: Record<CampaignKind, Medium> = { posters: "station", film: "cinema" };

/** Adverts that go on all the time, and campaigns for a while in one part of the world. */
export function Adverts({ desk }: { desk: Desk }) {
  const { founding, home, state, act } = desk;
  const size = sizeOf(state);
  const level = state.style.adverts as 0 | 1 | 2;
  const brings = useMemo(() => { const by = LEVELS.map((each) => onceKnown(founding, home, { ...state, style: { ...state.style, adverts: each } })); return by.map((each) => each - by[0]!); }, [founding, home, state]);
  const on = state.campaigns.filter((each) => runs(state.month, each));
  const best = opened(state, "best");
  return (
    <>
      <dl className="lounge-sum">
        <div><Megaphone aria-hidden /><dd>{t(`name.adverts.${level}`)}</dd><dt>{t("advert.always")}</dt></div>
        <div><Star aria-hidden /><dd>+{pointsOf("adverts", level)}</dd><dt>{t("advert.name")}</dt></div>
        <div><Coins aria-hidden /><dd>{sum(-styleCost("adverts", level, size))}</dd><dt>{t("advert.costs")}</dt></div>
        <div><Rocket aria-hidden /><dd>{t("partner.of", { count: on.length, most: MOST_CAMPAIGNS })}</dd><dt>{on.length ? on.map((each) => t("advert.until", { where: placeName(desk, each.where), date: dateOf(each.until) })).join(", ") : t("advert.running")}</dt></div>
      </dl>
      <h2 className="advert-head">{t("advert.steady")}</h2>
      <p className="hint">{t("advert.steadyText")}</p>
      {!best && level < BRAND_BEST && <Locked desk={desk} step="best" />}
      <div className="lounge-cards advert-steady" role="group" aria-label={t("advert.steady")}>
        {LEVELS.map((each) => (
          <button key={each} type="button" className={`lounge-card${each ? "" : " is-idea"}`} aria-pressed={level === each} disabled={each === BRAND_BEST && level !== each && !best} onClick={() => { if (level !== each) act({ do: "style", kind: "adverts", level: each }); }}>
            <Photo shot={shotOf(desk, STEADY[each]!, null, !each)} />
            <span className="lounge-words"><span><b>{t(`name.adverts.${each}`)}</b><small>{t(`name.adverts.about${each}`)}</small></span>
              {each > 0 && <span className="lounge-side"><em className="badge">{t("name.points", { points: `+${pointsOf("adverts", each)}` })}</em><small>{t("name.costs", { sum: sum(styleCost("adverts", each, size)) })}</small><small><span className={tone(brings[each]!)}>{gain(brings[each]!)}</span> {t("routes.aMonth")}</small></span>}</span>
          </button>
        ))}
      </div>
      <h2 className="advert-head">{t("advert.campaigns")}</h2>
      <p className="hint">{t("advert.campaignsText", { count: MOST_CAMPAIGNS })}</p>
      <Campaigns desk={desk} best={best} />
    </>
  );
}

const flownTo = ({ home, state }: Desk, where: Where): State["routes"] => routesTo(home.country, state.routes, where, placeOf);
const peopleOf = ({ home }: Desk, state: State, routes: State["routes"]): number => routes.reduce((all, route) => all + resultOf(home, state, route).passengers, 0);

function Campaigns({ desk, best }: { desk: Desk; best: boolean }) {
  const { state } = desk;
  const places = useMemo(() => WHERES.map((where) => { const routes = flownTo(desk, where); return { where, routes: routes.length, people: peopleOf(desk, desk.state, routes) }; }).filter(({ routes, where }) => routes || campaignAt(desk.state, where)).sort((one, two) => two.people - one.people), [desk]);
  const [picked, setPicked] = useState<Where | null>(null);
  const [kind, setKind] = useState<CampaignKind>("posters");
  const where = places.some((each) => each.where === picked) ? picked! : places[0]?.where;
  const detail = useRef<HTMLDivElement>(null);
  if (!where) return <p className="hint">{t("advert.noRoutes")}</p>;
  const pick = (next: Where): void => {
    setPicked(next);
    if (window.matchMedia("(max-width: 1250px)").matches) detail.current?.scrollIntoView({ block: "start" });
  };
  return (
    <div className="lounge-page">
      <div className="advert-where" role="group" aria-label={t("advert.where")}>
        {places.map((each) => {
          const one = campaignAt(state, each.where);
          return <button key={each.where} type="button" aria-pressed={each.where === where} onClick={() => pick(each.where)}><Globe aria-hidden /><span><b>{placeName(desk, each.where)}</b><small>{t("advert.flown", { count: each.routes })}, {t("advert.people", { people: tens(each.people) })}</small></span>{one && <em className={runs(state.month, one) ? "badge is-open" : "badge"}>{t(runs(state.month, one) ? "advert.on" : "advert.rest")}</em>}</button>;
        })}
      </div>
      <div ref={detail} className="lounge-side-page"><Detail key={where} desk={desk} where={where} kind={kind} best={best} onKind={setKind} /></div>
    </div>
  );
}

function Detail({ desk, where, kind: wish, best, onKind }: { desk: Desk; where: Where; kind: CampaignKind; best: boolean; onKind: (kind: CampaignKind) => void }) {
  const { home, state, act } = desk;
  const had = campaignAt(state, where);
  const on = had && runs(state.month, had);
  const kind = had?.kind ?? wish;
  const { months, draw } = CAMPAIGN[kind];
  const { cost, bar } = campaignFor(home, state, where, kind);
  const { brings, more, fresh } = useMemo(() => {
    const now = desk.state;
    const others: State = { ...now, campaigns: now.campaigns.filter((each) => each.where !== where) };
    const routes = flownTo(desk, where);
    return {
      brings: campaignBrings(desk.founding, desk.home, now, where, kind),
      more: peopleOf(desk, { ...others, campaigns: [...others.campaigns, { where, kind, until: now.month + 1 }] }, routes) - peopleOf(desk, others, routes),
      fresh: routes.filter((route) => now.month - route.opened < KNOWN).length
    };
  }, [desk, where, kind]);
  const net = brings - cost;
  const locked = kind === "film" && !best;
  return (
    <section className="block lounge-detail advert-detail" aria-labelledby="advert-title">
      <header><div><h2 id="advert-title">{placeName(desk, where)}</h2><p>{had ? t(`advert.kind.${kind}`) : t("advert.plan")}</p></div>{had && <em className={on ? "badge is-open" : "badge"}>{t(on ? "advert.on" : "advert.rest")}</em>}</header>
      <Photo shot={shotOf(desk, MEDIUM[kind], where)} />
      {!had && <div className="kinds two" role="group" aria-label={t("advert.how")}>{CAMPAIGNS.map((each) => <button key={each} type="button" aria-pressed={kind === each} onClick={() => onKind(each)}><b>{t(`advert.kind.${each}`)}</b><small>{t("advert.months", { count: CAMPAIGN[each].months })}</small></button>)}</div>}
      {on && <div className="terminal-work"><span><Hourglass aria-hidden />{t("advert.ends")}</span><b>{dateOf(had.until)}</b><span className="use" role="progressbar" aria-label={t("advert.ends")} aria-valuemin={0} aria-valuemax={months} aria-valuenow={months - (had.until - state.month)}><i style={{ width: percent(1 - (had.until - state.month) / months) }} /></span></div>}
      {had && !on ? <p className="hint">{t("advert.tired", { date: dateOf(had.until + TIRED) })}</p> : (
        <>
          <dl className="lounge-facts">
            {!had && <div><CalendarClock aria-hidden /><dt>{t("advert.lasts")}</dt><dd>{t("advert.months", { count: months })}</dd></div>}
            <div><Users aria-hidden /><dt>{t("advert.draw")}</dt><dd>+{percent(draw)}</dd></div>
            <div><UserPlus aria-hidden /><dt>{t("takeOver.more")}</dt><dd>+{tens(more)}</dd></div>
            {fresh > 0 && <div><RouteIcon aria-hidden /><dt>{t("advert.fresh")}</dt><dd>{whole(fresh)}</dd></div>}
            {had ? <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("advert.bringsNow")}</dt><dd className={tone(brings)}>{gain(brings / months)}</dd></div> : (
              <>
                <div><Megaphone aria-hidden /><dt>{t("advert.price")}</dt><dd>{sum(-cost)}</dd></div>
                <div><Coins aria-hidden /><dt>{t("advert.brings", { count: months })}</dt><dd className={tone(brings)}>{gain(brings)}</dd></div>
                <div><ChartNoAxesColumnIncreasing aria-hidden /><dt>{t("advert.net")}</dt><dd className={tone(net)}>{gain(net)}</dd></div>
              </>
            )}
          </dl>
          {!had && <p className="hint">{t(net < 0 ? "advert.poor" : "advert.good")}</p>}
          {locked && <Locked desk={desk} step="best" />}
          {!had && <div className="lounge-go"><button type="button" className="save" disabled={locked || bar !== null} onClick={() => act({ do: "campaign", where, kind })}><Rocket aria-hidden />{t("advert.start", { sum: sum(cost) })}</button></div>}
          {!had && !locked && bar === "enough" && <p className="hint">{t("advert.enough", { count: MOST_CAMPAIGNS })}</p>}
          {!had && !locked && bar === "noMoney" && <p className="hint">{t("lounge.short", { sum: sum(cost - state.cash) })}</p>}
        </>
      )}
    </section>
  );
}
