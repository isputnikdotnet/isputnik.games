import { useMemo } from "react";
import { ChartNoAxesColumnIncreasing, Check, Coins, ConciergeBell, Lock, MessageCircleWarning, Scissors, Shirt, Star, type LucideIcon } from "lucide-react";
import { BRAND_BEST, LEVELS, pointsOf, styleCost, type StyleKind } from "@isputnik/games-engine/aviation/airline/brand";
import { onceKnown, sizeOf } from "@isputnik/games-engine/aviation/airline/game";
import { has, markNow, stepOf } from "@isputnik/games-engine/aviation/airline/progress";
import type { Desk } from "./Headquarters";
import { dateFirst, gain, sum, tone } from "./airline-money";
import { t } from "./text";
import { fixed } from "./words";
import looks0 from "./assets/crew-looks-0.webp";
import looks1 from "./assets/crew-looks-1.webp";
import looks2 from "./assets/crew-looks-2.webp";
import service0 from "./assets/crew-service-0.webp";
import service1 from "./assets/crew-service-1.webp";
import service2 from "./assets/crew-service-2.webp";
import uniform0 from "./assets/crew-uniform-0.webp";
import uniform1 from "./assets/crew-uniform-1.webp";
import uniform2 from "./assets/crew-uniform-2.webp";

type Kind = Exclude<StyleKind, "adverts">;
const KINDS: readonly { kind: Kind; icon: LucideIcon; pictures: readonly string[] }[] = [
  { kind: "uniform", icon: Shirt, pictures: [uniform0, uniform1, uniform2] },
  { kind: "looks", icon: Scissors, pictures: [looks0, looks1, looks2] },
  { kind: "service", icon: ConciergeBell, pictures: [service0, service1, service2] }
];

/** How the crews dress, look and serve: three choices each, with a picture, what it costs and what it brings. */
export function Crews({ desk }: { desk: Desk }) {
  const closed = !has(desk.state, "best");
  return (
    <>
      <div className="crew-kinds">{KINDS.map((each) => <CrewKind key={each.kind} desk={desk} closed={closed} {...each} />)}</div>
      <div className="crew-foot">
        {closed && <Opens desk={desk} />}
        <p className="hint"><ChartNoAxesColumnIncreasing aria-hidden />{t("crew.net")}</p>
      </div>
    </>
  );
}

function CrewKind({ desk, kind, icon: Icon, pictures, closed }: { desk: Desk; kind: Kind; icon: LucideIcon; pictures: readonly string[]; closed: boolean }) {
  const { founding, home, state, act } = desk;
  const now = state.style[kind];
  const brings = useMemo(() => { const by = LEVELS.map((level) => onceKnown(founding, home, { ...state, style: { ...state.style, [kind]: level } })); return by.map((each) => each - by[0]!); }, [founding, home, state, kind]);
  return (
    <section className="crew-kind" aria-labelledby={`crew-${kind}`}>
      <header><Icon aria-hidden /><div><h2 id={`crew-${kind}`}>{t(`name.${kind}.title`)}</h2><p>{t(`name.${kind}.about${now as 0 | 1 | 2}`)}</p></div></header>
      <div className="crew-cards" role="group" aria-labelledby={`crew-${kind}`}>
        {LEVELS.map((level) => {
          const shut = closed && level === BRAND_BEST && now !== level;
          const points = pointsOf(kind, level);
          return (
            <button key={level} type="button" aria-pressed={now === level} disabled={shut} title={t(`name.${kind}.about${level as 0 | 1 | 2}`)} onClick={() => { if (now !== level) act({ do: "style", kind, level }); }}>
              <span className="photo"><img src={pictures[level]} alt="" width={400} height={640} loading="lazy" />{now === level ? <i className="mark is-on"><Check aria-hidden /></i> : shut && <i className="mark"><Lock aria-hidden /></i>}</span>
              <span className="about">
                <b>{t(`name.${kind}.${level}`)}</b>
                {level === 0 ? <small>{t("crew.free")}</small> : <>
                  <small><Coins aria-hidden />{t("crew.costs", { sum: sum(styleCost(kind, level, sizeOf(state))) })}</small>
                  <small><Star aria-hidden />{t("name.points", { points: `+${fixed(points, points % 1 ? 1 : 0)}` })}</small>
                  <small><ChartNoAxesColumnIncreasing aria-hidden /><span><em className={tone(brings[level]!)}>{gain(brings[level]!)}</em>{t("crew.month")}</span></small>
                  {kind === "looks" && level === BRAND_BEST && <small><MessageCircleWarning aria-hidden />{t("crew.raises")}</small>}
                </>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** When the best of each opens. */
function Opens({ desk: { home, state, onStep } }: { desk: Desk }) {
  const { want, after = 0 } = stepOf("best")!;
  const now = want ? markNow(home, state, want.kind) : 0;
  const parts = [want && now < want.count && t("crew.opens", { points: want.count }), want && now < want.count && t("crew.now", { points: now }), state.month < after && t("crew.earliest", { date: dateFirst(after) })].filter(Boolean);
  return <p className="crew-lock"><Lock aria-hidden /><span>{parts.length ? parts.map((part, at) => <span key={at}>{part}</span>) : t("crew.soon")}</span><button type="button" className="link" onClick={() => onStep("best")}>{t("lock.see")}</button></p>;
}
