import { useEffect, useRef, useState } from "react";
import { Plus, RotateCcw, Trash2, X } from "lucide-react";
import { dateFirst, sum } from "./airline-money";
import type { MyAirline } from "./server";
import { t } from "./text";
import { cityName, countryName } from "./words";

/** As many as the server keeps (AIRLINES_MAX). */
const MOST = 6;

/** The player's own airlines: open another, start one, start one over, or delete it. */
export function AirlinesDialog({ airlines, onOpen, onNew, onRestart, onDelete, onClose }: {
  airlines: MyAirline[]; onOpen: (id: string) => Promise<boolean>; onNew: () => Promise<boolean>; onRestart: (id: string) => Promise<boolean>; onDelete: (id: string) => Promise<boolean>; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState<{ id: string; what: "restart" | "delete" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const run = async (work: () => Promise<boolean>, stay = false): Promise<void> => {
    setBusy(true);
    setFailed(false);
    const done = await work();
    setBusy(false);
    if (!done) setFailed(true);
    else if (stay) setAsking(null);
    else dialog.current?.close();
  };
  return (
    <dialog ref={dialog} className="lists airlines" aria-labelledby="airlines-title" onClose={onClose}>
      <header><h2 id="airlines-title">{t("mine.title")}</h2><button type="button" className="plain" aria-label={t("close")} onClick={() => dialog.current?.close()}><X aria-hidden /></button></header>
      <p className="hint">{t("mine.hint")}</p>
      {failed && <p className="check error" role="alert">{t("mine.unable")}</p>}
      {airlines.length > 0 && (
        <ul className="ranks">
          {airlines.map(({ id, name, city, country, tail, accent, month, began, worth, fleet, places, playing, ownLists }) => (
            <li key={id} className={playing ? "mine" : undefined}>
              <i style={{ background: tail, borderColor: accent }} aria-hidden />
              <div>
                <b>{name}</b>
                <small>{cityName(city)}, {countryName(country)}. {dateFirst(month, began)}</small>
                <small>{t("mine.worth", { sum: sum(worth) })}. {t("family.fleet", { number: fleet })}. {t("family.places", { number: places })}</small>
                {ownLists && <span><em>{t("family.ownLists")}</em></span>}
              </div>
              <div className="does">
                {playing ? <span className="now">{t("mine.playing")}</span> : <button type="button" className="save" disabled={busy} aria-label={t("mine.playIt", { name })} onClick={() => void run(() => onOpen(id))}>{t("mine.play")}</button>}
                <button type="button" className="plain square" disabled={busy} aria-label={t("mine.restartIt", { name })} title={t("mine.restart")} onClick={() => setAsking({ id, what: "restart" })}><RotateCcw aria-hidden /></button>
                <button type="button" className="plain square" disabled={busy} aria-label={t("mine.deleteIt", { name })} title={t("mine.delete")} onClick={() => setAsking({ id, what: "delete" })}><Trash2 aria-hidden /></button>
              </div>
              {asking?.id === id && (
                <div className="sure check warning" role="alert">
                  <p>{t(asking.what === "restart" ? "mine.sureRestart" : "mine.sureDelete", { name })}</p>
                  <div className="go">
                    <button type="button" className="plain bordered" onClick={() => setAsking(null)}>{t("cancel")}</button>
                    <button type="button" className="danger" disabled={busy} onClick={() => void (asking.what === "restart" ? run(() => onRestart(id)) : run(() => onDelete(id), true))}>{t(asking.what === "restart" ? "mine.restart" : "mine.delete")}</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="go">
        {airlines.length >= MOST && <p className="hint">{t("mine.full", { most: MOST })}</p>}
        <button type="button" className="save" disabled={busy || airlines.length >= MOST} onClick={() => void run(onNew)}><Plus aria-hidden />{t("mine.new")}</button>
      </div>
    </dialog>
  );
}
