import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ClipboardList, Send, Star, X } from "lucide-react";
import { BRIEFS, forBrief, mark, starsOf, type Brief, type Goal, type Limit, type Mark } from "@isputnik/games-engine/aviation/design/briefs";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design, Livery } from "@isputnik/games-engine/aviation/design/types";
import type { Answers } from "./server";
import { money, tens, whole, unit, fixed, cents, plain } from "./words";
import { t, say } from "./text";

/** The airlines are invented, like everything with a name in the game. */
const AIRLINES: Record<string, { name: string; paint: Omit<Livery, "title"> }> = {
  islands: { name: "Skerry Air", paint: { base: "#f4f7f8", accent: "#f2c14e", tail: "#1f6f8b", belly: "#cfdde2" } },
  beach: { name: "Sunpetal Holidays", paint: { base: "#fffaf0", accent: "#ff7a59", tail: "#f2a71b", belly: "#f0dfc2" } },
  metal: { name: "Ironbark Air", paint: { base: "#e9ebe6", accent: "#c8553d", tail: "#5b4636", belly: "#c9c7bd" } },
  shuttle: { name: "Twin Rivers Shuttle", paint: { base: "#f5f6fa", accent: "#4aa3df", tail: "#c2213a", belly: "#d5dae4" } },
  north: { name: "Fjordway", paint: { base: "#f3f7fb", accent: "#7be0d1", tail: "#1b3a6b", belly: "#c9d6e3" } },
  ocean: { name: "Bluewater Pacific", paint: { base: "#f2f6fa", accent: "#48b8e6", tail: "#0d3b66", belly: "#c2d1df" } },
  express: { name: "Quicksilver", paint: { base: "#eef0f3", accent: "#e63946", tail: "#2b2d42", belly: "#c5c9d2" } },
  crowd: { name: "Everybody Air", paint: { base: "#fdfbf5", accent: "#8ac926", tail: "#6a4c93", belly: "#dcd6e6" } },
  green: { name: "Greenfinch", paint: { base: "#f6f9f4", accent: "#a7d129", tail: "#1e6f45", belly: "#cddccb" } },
  giant: { name: "Grand Meridian", paint: { base: "#f7f5f0", accent: "#d4af37", tail: "#3a1d5c", belly: "#d9d2e3" } }
};
const goalValue: Record<Goal, (value: number) => string> = {
  fuel: (value) => unit("per100", fixed(value, 2)), seatCost: cents, price: money, seats: whole
};

function limitWords(limit: Limit): { ask: string; show: (value: number) => string } {
  switch (limit.kind) {
    case "seats": return { ask: t("limit.seats", { value: limit.least }), show: whole };
    case "business": return { ask: t("limit.business", { value: limit.least }), show: whole };
    case "pitch": return { ask: t("limit.pitch", { value: unit("in", limit.least) }), show: (value) => unit("in", plain(value, 1)) };
    case "seatWidth": return { ask: t("limit.seatWidth", { value: unit("in", limit.least) }), show: (value) => unit("in", plain(value, 1)) };
    case "speed": return { ask: t("limit.speed", { value: unit("kmh", whole(limit.least)) }), show: (value) => unit("kmh", whole(value)) };
    case "runway": return { ask: t("limit.runway", { value: unit("m", whole(limit.most)) }), show: (value) => unit("m", whole(value)) };
    case "gate": return { ask: t("limit.gate", { value: unit("m", limit.most) }), show: (value) => unit("m", fixed(value, 1)) };
    case "price": return { ask: t("limit.price", { value: money(limit.most) }), show: money };
    case "fuel": return { ask: t("limit.fuel", { value: unit("L", plain(limit.most, 2)) }), show: (value) => unit("L", fixed(value, 2)) };
    case "metal": case "known": case "bought": return { ask: t(`limit.${limit.kind}`), show: String };
  }
}

export const airlineOf = (brief: Brief): string => AIRLINES[brief.id]!.name;

/** The aircraft a brief sets out from, in the airline's colours. */
export function startOf(brief: Brief): Design {
  const { name, paint } = AIRLINES[brief.id]!;
  return forBrief(brief, { ...TEMPLATES[brief.start], name: t("briefs.for", { name }), livery: { ...paint, title: name.toUpperCase() } });
}

/** A kept answer is marked anew each time, so a changed formula can't leave a
 *  score standing that the aircraft no longer earns. */
export function markOf(brief: Brief, design: Design): Mark {
  const ready = forBrief(brief, design);
  return mark(brief, ready, evaluate(ready));
}

function Stars({ count }: { count: number }) {
  return <span className="stars" role="img" aria-label={t("briefs.stars", { value: count })}>{[1, 2, 3].map((each) => <Star key={each} aria-hidden className={each <= count ? "on" : undefined} />)}</span>;
}

export function BriefList({ answers, active, onTake, onClose }: { answers: Answers; active: string | null; onTake: (brief: Brief, design: Design) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<Brief | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [chosen]);
  const kept = chosen && answers[chosen.id];
  const total = BRIEFS.reduce((sum, brief) => {
    const design = answers[brief.id];
    const score = design ? markOf(brief, design).score : null;
    return sum + (score === null ? 0 : starsOf(score));
  }, 0);
  return (
    <div className="veil" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="library briefs" role="dialog" aria-modal="true" aria-labelledby="briefs-title">
        <header>
          <h2 id="briefs-title" ref={heading} tabIndex={-1}>{chosen ? airlineOf(chosen) : t("briefs.title")}</h2>
          <button type="button" className="plain square" aria-label={t("close")} onClick={onClose}><X aria-hidden /></button>
        </header>
        {chosen ? (
          <>
            <blockquote>{say(`asks.${chosen.id}`)}</blockquote>
            <ul className="asks">
              <li>{t("briefs.fliesFull", { distance: unit("km", whole(chosen.distance)) })}</li>
              {chosen.limits.map((limit) => <li key={limit.kind}>{limitWords(limit).ask}</li>)}
              <li>{t("briefs.order", { number: whole(chosen.fleet) })}</li>
            </ul>
            <p className="wins"><Star aria-hidden />{t(`goal.${chosen.goal}`)}.</p>
            <footer>
              <button type="button" className="plain" onClick={() => setChosen(null)}><ArrowLeft aria-hidden />{t("briefs.all")}</button>
              <span />
              {kept && <button type="button" className="plain" onClick={() => onTake(chosen, startOf(chosen))}>{t("briefs.afresh")}</button>}
              <button type="button" className="save" onClick={() => onTake(chosen, kept ?? startOf(chosen))}>{kept ? t("briefs.improve") : t("briefs.take")}</button>
            </footer>
          </>
        ) : (
          <>
            <p className="asked">{t("briefs.hint", { total, of: BRIEFS.length * 3 })}</p>
            <div className="brief-cards">
              {BRIEFS.map((brief) => {
                const design = answers[brief.id];
                const score = design ? markOf(brief, design).score : null;
                return (
                  <button key={brief.id} type="button" aria-current={active === brief.id} onClick={() => setChosen(brief)}>
                    <i style={{ background: AIRLINES[brief.id]!.paint.tail, borderColor: AIRLINES[brief.id]!.paint.accent }} aria-hidden />
                    <b>{airlineOf(brief)}</b>
                    <small>{t(`level.${brief.level}`)}, {unit("km", whole(brief.distance))}. {t(`goal.${brief.goal}`)}.</small>
                    {score !== null ? <span><Stars count={starsOf(score)} />{t("points", { count: score })}</span>
                      : design ? <span>{t("briefs.noLonger")}</span>
                      : <span>{active === brief.id ? t("briefs.working") : t("briefs.untried")}</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Beside the figures while a brief is being worked on: what is met, what isn't
 *  and what it would score now. */
export function BriefPanel({ brief, marked, range, best, onHandIn, onLeave }: { brief: Brief; marked: Mark; range: number | null; best: number | null; onHandIn: () => void; onLeave: () => void }) {
  const rows: { key: string; ask: string; met: boolean; has: string | null }[] = [
    { key: "range", ask: t("briefs.flies", { distance: unit("km", whole(brief.distance)) }), met: marked.flies, has: range === null ? "—" : unit("km", tens(range)) },
    ...marked.limits.map(({ limit, met, value }) => {
      const words = limitWords(limit);
      return { key: limit.kind, ask: words.ask, met, has: value === null ? null : words.show(value) };
    }),
    { key: "sound", ask: t("briefs.sound"), met: marked.sound, has: null }
  ];
  const left = rows.filter(({ met }) => !met).length;
  return (
    <section className="brief" id="brief" aria-label={airlineOf(brief)}>
      <h2><ClipboardList aria-hidden />{airlineOf(brief)}</h2>
      <ul>
        {rows.map(({ key, ask, met, has }) => (
          <li key={key} className={met ? "met" : "unmet"}>
            {met ? <Check aria-label={t("briefs.met")} /> : <X aria-label={t("briefs.notMet")} />}<span>{ask}</span>{has && !met && <b>{has}</b>}
          </li>
        ))}
      </ul>
      <p className="goal"><span>{t(`goal.${brief.goal}`)}</span><b>{marked.value === null ? "—" : goalValue[brief.goal](marked.value)}</b></p>
      <p className="score" role="status">
        {marked.score === null ? <span>{t("briefs.left", { count: left })}</span> : <><Stars count={starsOf(marked.score)} /><b>{t("points", { count: marked.score })}</b></>}
      </p>
      {best !== null && <p className="hint">{t("briefs.best", { points: t("points", { count: best }) })}</p>}
      <button type="button" className="save" disabled={marked.score === null} onClick={onHandIn}><Send aria-hidden />{t("briefs.handIn")}</button>
      <button type="button" className="plain" onClick={onLeave}>{t("briefs.leave")}</button>
    </section>
  );
}

export function HandedIn({ brief, score, before, onStay, onList }: { brief: Brief; score: number; before: number | null; onStay: () => void; onList: () => void }) {
  const stars = starsOf(score);
  const words = t(`verdict.${stars}`);
  return (
    <div className="veil">
      <div className="library handed" role="dialog" aria-modal="true" aria-labelledby="handed-title">
        <h2 id="handed-title">{airlineOf(brief)}</h2>
        <Stars count={stars} />
        <p className="points">{t("points", { count: score })}</p>
        <p>{words}</p>
        <p className="hint">{before === null ? t("briefs.first") : t(score > before ? "briefs.better" : "briefs.stays", { before })} {t("briefs.hundred")}</p>
        <footer>
          <button type="button" className="plain" onClick={onList}>{t("briefs.all")}</button>
          <button type="button" className="save" autoFocus onClick={onStay}>{t("briefs.keep")}</button>
        </footer>
      </div>
    </div>
  );
}
