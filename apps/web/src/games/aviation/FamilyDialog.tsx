import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BRIEFS } from "@isputnik/games-engine/aviation/design/briefs";
import { dateFirst, sum } from "./airline-money";
import { airlineOf } from "./Briefs";
import { loadFamily, type Family, type FamilyAirline } from "./server";
import { t } from "./text";
import { cityName, countryName } from "./words";

/** 0 is now: the airlines as they stand. */
const WHEN = [0, 1, 3, 5, 10] as const;

/** Each member's best airline at that time, the best first. */
export function ranked(airlines: readonly FamilyAirline[], years: number): { airline: FamilyAirline; worth: number }[] {
  const best = new Map<string, { airline: FamilyAirline; worth: number }>();
  for (const airline of airlines) {
    const worth = years ? airline.years[years] : airline.ended ? undefined : airline.worth;
    if (worth !== undefined && worth > (best.get(airline.owner.id)?.worth ?? -Infinity)) best.set(airline.owner.id, { airline, worth });
  }
  return [...best.values()].sort((one, two) => two.worth - one.worth);
}

/** How the family's airlines and aircraft compare. */
export function FamilyDialog({ member, onClose }: { member: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [failed, setFailed] = useState(false);
  const [years, setYears] = useState<number>(0);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    loadFamily().then((answer) => { if (live) setFamily(answer); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const rows = family ? ranked(family.airlines, years) : [];
  const named = (owner: { id: string; name: string }): string => (owner.id === member ? t("family.you") : owner.name);
  const tried = BRIEFS.map((brief) => ({ brief, scores: family?.briefs.filter((each) => each.brief === brief.id) ?? [] })).filter(({ scores }) => scores.length);

  return (
    <dialog ref={dialog} className="lists family" aria-labelledby="family-title" onClose={onClose}>
      <header><h2 id="family-title">{t("family.title")}</h2><button type="button" className="plain" aria-label={t("close")} onClick={() => dialog.current?.close()}><X aria-hidden /></button></header>
      {failed && <p className="check error" role="alert">{t("family.unable")}</p>}
      {!family && !failed && <p className="hint" role="status">{t("family.loading")}</p>}
      {family && (
        <>
          <section>
            <h3>{t("family.airlines")}</h3>
            <div className="kinds" role="group" aria-label={t("family.when")}>
              {WHEN.map((each) => <button key={each} type="button" aria-pressed={years === each} onClick={() => setYears(each)}>{each ? t("family.after", { count: each }) : t("family.now")}</button>)}
            </div>
            <p className="hint">{t("family.hint")}</p>
            {rows.length === 0 && <p>{t(family.airlines.length ? "family.noneYet" : "family.none")}</p>}
            <ol className="ranks">
              {rows.map(({ airline, worth }) => (
                <li key={airline.id} className={airline.owner.id === member ? "mine" : undefined}>
                  <i style={{ background: airline.tail, borderColor: airline.accent }} aria-hidden />
                  <div>
                    <b>{airline.name}</b>
                    <small>{named(airline.owner)}. {cityName(airline.city)}, {countryName(airline.country)}</small>
                    {years === 0 && <small>{dateFirst(airline.month, airline.began)}. {t("family.fleet", { number: airline.fleet })}. {t("family.places", { number: airline.places })}</small>}
                    {(airline.ownLists || airline.ended) && <span>{airline.ownLists && <em>{t("family.ownLists")}</em>}{airline.ended && <em>{t("family.ended")}</em>}</span>}
                  </div>
                  <strong className={worth < 0 ? "down" : undefined}>{sum(worth)}</strong>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3>{t("family.briefs")}</h3>
            {tried.length === 0 && <p>{t("family.noBriefs")}</p>}
            <dl className="figures">
              {tried.map(({ brief, scores }) => <div key={brief.id}><dt>{airlineOf(brief)}</dt><dd>{scores.map(({ owner, score }) => `${named(owner)} ${score}`).join(", ")}</dd></div>)}
            </dl>
          </section>
        </>
      )}
    </dialog>
  );
}
