import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { MOST, countryName, readAircraft, readAirlines, standardAirlines, withoutMakers, writeAircraft, writeAirlines, type Wrong } from "@isputnik/games-engine/aviation/airline/lists";
import { STANDARD, type Model } from "@isputnik/games-engine/aviation/airline/market";
import type { Named } from "@isputnik/games-engine/aviation/airline/rivals";
import type { Lists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { tens, unit } from "./words";
import { t } from "./text";

const wrongWords = ({ code, ...values }: Wrong): string => t(`lists.wrong.${code}`, { most: MOST, ...values });

function save(name: string, text: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

type Waiting = { aircraft: Model[] } | { airlines: Named[] };
type Trouble = { of: "aircraft" | "airlines"; wrong: string[] };
const LARGEST = 1_000_000;

/** The player's own aircraft and airlines, in place of the game's. */
export function ListsDialog({ lists, onUse, onClose }: { lists: Lists; onUse: (lists: Lists) => Promise<boolean>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const put = async (next: Lists): Promise<void> => {
    setFailed(false);
    if (await onUse(next)) setWaiting(null); else setFailed(true);
  };

  const pick = (of: Trouble["of"]) => async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setWaiting(null);
    setTrouble(null);
    if (file.size > LARGEST) return setTrouble({ of, wrong: [t("lists.large")] });
    const text = await file.text();
    if (of === "aircraft") {
      const { items, wrong } = readAircraft(text);
      if (items) setWaiting({ aircraft: items }); else setTrouble({ of, wrong: wrong.map(wrongWords) });
    } else {
      const { items, wrong } = readAirlines(text);
      if (items) setWaiting({ airlines: items }); else setTrouble({ of, wrong: wrong.map(wrongWords) });
    }
  };
  const part = (of: Trouble["of"], title: string, about: string, now: string, download: () => void) => {
    const own = lists[of] !== null;
    return (
      <section className="card">
        <h3>{title}</h3>
        <p className="hint">{about}</p>
        <p>{t("lists.inUse")} <b>{now}</b></p>
        <div className="go">
          <button type="button" className="plain bordered" onClick={download}><Download aria-hidden />{t("lists.download")}</button>
          {own && <button type="button" className="plain bordered" onClick={() => { setWaiting(null); setTrouble(null); void put({ ...lists, [of]: null }); }}><RotateCcw aria-hidden />{t("lists.useGames")}</button>}
          <label className="save file"><Upload aria-hidden />{t("lists.load")}<input type="file" accept=".csv,.txt,text/csv" onChange={(event) => { void pick(of)(event); }} /></label>
        </div>
        {trouble?.of === of && (
          <div className="check error" role="alert"><p>{t("lists.cantUse")}</p><ul>{trouble.wrong.slice(0, 8).map((each) => <li key={each}>{each}</li>)}</ul>{trouble.wrong.length > 8 && <p className="hint">{t("lists.more", { number: trouble.wrong.length - 8 })}</p>}</div>
        )}
      </section>
    );
  };
  const makers = waiting && "aircraft" in waiting ? withoutMakers(waiting.aircraft) : [];

  return (
    <dialog ref={dialog} className="lists" aria-labelledby="lists-title" onClose={onClose}>
      <header><h2 id="lists-title">{t("lists.title")}</h2><button type="button" className="plain" aria-label={t("close")} onClick={() => dialog.current?.close()}><X aria-hidden /></button></header>
      <p className="hint">{t("lists.hint")}</p>
      {failed && <p className="check error" role="alert">{t("sync.unableLists")}</p>}
      {waiting && (
        <section className="check" aria-live="polite">
          <p>{"aircraft" in waiting ? t("lists.readAircraft", { number: waiting.aircraft.length }) : t("lists.readAirlines", { number: waiting.airlines.length })}</p>
          <ul>
            {"aircraft" in waiting
              ? waiting.aircraft.slice(0, 5).map(({ id, name, seats, range }) => <li key={id}>{name}: {t("seatsCount", { count: seats })}, {unit("km", tens(range))}</li>)
              : waiting.airlines.slice(0, 5).map(({ name, country, kind }) => <li key={`${country}${name}`}>{name}: {t(`lists.kind.${kind}`)}, {country ? countryName(country) : t("lists.everywhere")}</li>)}
          </ul>
          <p className="hint">{"aircraft" in waiting ? t("lists.placeAircraft") : t("lists.placeAirlines")}</p>
          {makers.length > 0 && <p className="hint">{t("lists.withoutMakers", { countries: makers.map(countryName).join(", ") })}</p>}
          <div className="go"><button type="button" className="plain bordered" onClick={() => setWaiting(null)}>{t("cancel")}</button><button type="button" className="save" onClick={() => void put({ ...lists, ...waiting })}>{t("lists.use")}</button></div>
        </section>
      )}
      {part("aircraft", t("lists.aircraft"), t("lists.aircraftHint"), t(lists.aircraft ? "lists.yours" : "lists.games", { number: (lists.aircraft ?? STANDARD).length }), () => save("aircraft.csv", writeAircraft(lists.aircraft ?? STANDARD)))}
      {part("airlines", t("lists.rivals"), t("lists.rivalsHint"), t(lists.airlines ? "lists.yours" : "lists.games", { number: (lists.airlines ?? standardAirlines()).length }), () => save("airlines.csv", writeAirlines(lists.airlines ?? standardAirlines())))}
    </dialog>
  );
}
