import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, Trash2, Upload, X } from "lucide-react";
import { MOST, countryName, readAircraft, readAirlines, readEngines, standardAirlines, standardEngines, withoutMakers, writeAircraft, writeAirlines, writeEngines, type Wrong } from "@isputnik/games-engine/aviation/airline/lists";
import { EARLIER, STANDARD, type Model } from "@isputnik/games-engine/aviation/airline/market";
import type { Named } from "@isputnik/games-engine/aviation/airline/rivals";
import type { EngineName } from "@isputnik/games-engine/aviation/design/catalog";
import type { Lists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { ApiError } from "../../api";
import { addList, deleteList, loadLibrary, readList, type LibraryList, type ListKind } from "./server";
import { tens, unit } from "./words";
import { t } from "./text";

const wrongWords = ({ code, ...values }: Wrong): string => t(`lists.wrong.${code}`, { most: MOST, ...values });

function save(name: string, text: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  link.download = `${name.replace(/[\\/:*?"<>|]+/g, "-")}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

type Read = { of: "aircraft"; items: Model[] } | { of: "airlines"; items: Named[] } | { of: "engines"; items: EngineName[] };
/** A list that was read and waits for a yes. `name` is given when it goes into the library. */
type Waiting = Read & { name?: string };
interface Trouble { of: ListKind; wrong: string[] }
const LARGEST = 1_000_000;
const LONGEST = 60;

const tableOf = (read: Read): string => (read.of === "aircraft" ? writeAircraft(read.items) : read.of === "airlines" ? writeAirlines(read.items) : writeEngines(read.items));
const patchOf = (read: Read): Partial<Lists> => ({ [read.of]: read.items });
function readTable(of: ListKind, text: string): { read: Read; wrong?: undefined } | { read?: undefined; wrong: Wrong[] } {
  if (of === "aircraft") {
    const { items, wrong } = readAircraft(text);
    return items ? { read: { of, items } } : { wrong };
  }
  if (of === "engines") {
    const { items, wrong } = readEngines(text);
    return items ? { read: { of, items } } : { wrong };
  }
  const { items, wrong } = readAirlines(text);
  return items ? { read: { of, items } } : { wrong };
}
const NUMBERS = { aircraft: "lists.numberAircraft", airlines: "lists.numberAirlines", engines: "lists.numberEngines" } as const;
const READ = { aircraft: "lists.readAircraft", airlines: "lists.readAirlines", engines: "lists.readEngines" } as const;
const PLACE = { aircraft: "lists.placeAircraft", airlines: "lists.placeAirlines", engines: "lists.placeEngines" } as const;
const numberOf = (of: ListKind, number: number): string => t(NUMBERS[of], { number });
const mineOf = (lists: Lists): Record<ListKind, Read | null> => ({
  aircraft: lists.aircraft && { of: "aircraft", items: lists.aircraft }, airlines: lists.airlines && { of: "airlines", items: lists.airlines }, engines: lists.engines && { of: "engines", items: lists.engines }
});
const GAMES: Record<ListKind, () => Read> = {
  aircraft: () => ({ of: "aircraft", items: [...EARLIER, ...STANDARD] }), airlines: () => ({ of: "airlines", items: standardAirlines() }), engines: () => ({ of: "engines", items: standardEngines() })
};

/** The family's lists of aircraft, engines and rival airlines, and which of them the player uses. */
export function ListsDialog({ member, lists, onUse, onClose }: { member: string; lists: Lists; onUse: (lists: Lists) => Promise<boolean>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [library, setLibrary] = useState<LibraryList[] | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async (): Promise<void> => {
    try { setLibrary(await loadLibrary()); } catch { setFailed(t("lists.unable")); }
  }, []);
  useEffect(() => { dialog.current?.showModal(); void refresh(); }, [refresh]);
  useEffect(() => { if (waiting || failed) dialog.current?.scrollTo(0, 0); }, [waiting, failed]);

  /** One thing at a time, and what went wrong said at the top. */
  const run = async (work: () => Promise<void>, wrong: string): Promise<void> => {
    setBusy(true);
    setFailed(null);
    setTrouble(null);
    try { await work(); } catch (error) {
      setFailed(error instanceof ApiError && error.status === 409 ? t("lists.full") : wrong);
    }
    setBusy(false);
  };
  const put = async (patch: Partial<Lists>): Promise<void> => {
    if (await onUse({ ...lists, ...patch })) { setWaiting(null); await refresh(); } else setFailed(t("sync.unableLists"));
  };
  const add = (read: Read, name: string, use: boolean): Promise<void> => run(async () => {
    await addList({ kind: read.of, name, list: tableOf(read) });
    setWaiting(null);
    if (use) await put(patchOf(read)); else await refresh();
  }, t("lists.unableAdd"));
  const look = (of: ListKind, text: string, name?: string): void => {
    const { read, wrong } = readTable(of, text);
    if (read) setWaiting({ ...read, name }); else setTrouble({ of, wrong: wrong.map(wrongWords) });
  };
  const pick = async (of: ListKind, event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setWaiting(null);
    setTrouble(null);
    setFailed(null);
    if (file.size > LARGEST) return setTrouble({ of, wrong: [t("lists.large")] });
    look(of, await file.text(), file.name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim().slice(0, LONGEST));
  };

  const shelf = (of: ListKind, title: string, about: string) => {
    const items = library?.filter(({ kind }) => kind === of) ?? [];
    const mine = mineOf(lists)[of];
    const games = GAMES[of]();
    const now = <span className="now">{t("lists.now")}</span>;
    const load = (name: string, act: () => void) => <button type="button" className="plain square" aria-label={t("lists.download", { name })} title={t("lists.download", { name })} disabled={busy} onClick={act}><Download aria-hidden /></button>;
    const take = (act: () => void) => <button type="button" className="plain bordered" disabled={busy} onClick={act}>{t("lists.take")}</button>;
    return (
      <section className="card">
        <h3>{title}</h3>
        <p className="hint">{about}</p>
        <ul className="shelf">
          <li>
            <span><b>{t("lists.games")}</b><small>{numberOf(of, games.items.length)}</small></span>
            <span className="does">{mine ? take(() => void run(() => put({ [of]: null }), t("sync.unableLists"))) : now}{load(t("lists.games"), () => save(of, tableOf(games)))}</span>
          </li>
          {library && mine && !items.some(({ using }) => using) && (
            <li>
              <span><b>{t("lists.alone")}</b><small>{t("lists.aloneHint", { number: numberOf(of, mine.items.length) })}</small></span>
              <span className="does">{now}{load(t("lists.alone"), () => save(of, tableOf(mine)))}</span>
              <span className="sure"><button type="button" className="plain bordered" disabled={busy} onClick={() => setWaiting({ ...mine, name: "" })}>{t("lists.shareIt")}</button></span>
            </li>
          )}
          {items.map(({ id, name, count, owner, using, mayDelete }) => (
            <li key={id}>
              <span><b>{name}</b><small>{t(owner.id === member ? "lists.byYou" : "lists.by", { number: numberOf(of, count), name: owner.name })}</small></span>
              <span className="does">
                {using ? now : take(() => void run(async () => look(of, await readList(id)), t("lists.unable")))}
                {load(name, () => void run(async () => save(name, await readList(id)), t("lists.unable")))}
                {mayDelete && <button type="button" className="plain square" aria-label={t("lists.remove", { name })} title={t("lists.remove", { name })} disabled={busy} onClick={() => setDeleting(id)}><Trash2 aria-hidden /></button>}
              </span>
              {deleting === id && (
                <span className="sure" role="alert">{t("lists.sure", { name })}
                  <span className="does">
                    <button type="button" className="plain bordered" onClick={() => setDeleting(null)}>{t("cancel")}</button>
                    <button type="button" className="plain bordered" disabled={busy} onClick={() => void run(async () => { await deleteList(id); setDeleting(null); await refresh(); }, t("lists.unableDelete"))}>{t("lists.delete")}</button>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="go"><label className="save file"><Upload aria-hidden />{t("lists.load")}<input type="file" accept=".csv,.txt,text/csv" disabled={busy} onChange={(event) => { void pick(of, event); }} /></label></div>
        {trouble?.of === of && (
          <div className="check error" role="alert"><p>{t("lists.cantUse")}</p><ul>{trouble.wrong.slice(0, 8).map((each) => <li key={each}>{each}</li>)}</ul>{trouble.wrong.length > 8 && <p className="hint">{t("lists.more", { number: trouble.wrong.length - 8 })}</p>}</div>
        )}
      </section>
    );
  };
  const makers = waiting?.of === "aircraft" ? withoutMakers(waiting.items) : [];
  const title = waiting?.name?.trim() ?? "";

  return (
    <dialog ref={dialog} className="lists" aria-labelledby="lists-title" onClose={onClose}>
      <header><h2 id="lists-title">{t("lists.title")}</h2><button type="button" className="plain" aria-label={t("close")} onClick={() => dialog.current?.close()}><X aria-hidden /></button></header>
      <p className="hint">{t("lists.hint")} {t("lists.howTo")}</p>
      {failed && <div className="check error" role="alert"><p>{failed}</p>{!library && <button type="button" className="plain bordered" onClick={() => { setFailed(null); void refresh(); }}>{t("lists.again")}</button>}</div>}
      {waiting && (
        <section className="check" aria-live="polite">
          <p>{t(READ[waiting.of], { number: waiting.items.length })}</p>
          <ul>
            {waiting.of === "aircraft"
              ? waiting.items.slice(0, 5).map(({ id, name, seats, range }) => <li key={id}>{name}: {t("seatsCount", { count: seats })}, {unit("km", tens(range))}</li>)
              : waiting.of === "engines" ? waiting.items.slice(0, 5).map(({ id, maker, name }) => <li key={id}>{maker} {name}</li>)
              : waiting.items.slice(0, 5).map(({ name, country, kind }) => <li key={`${country}${name}`}>{name}: {t(`lists.kind.${kind}`)}, {country ? countryName(country) : t("lists.everywhere")}</li>)}
          </ul>
          {waiting.name !== undefined && (
            <label className="name"><span>{t("lists.name")}</span><input value={waiting.name} maxLength={LONGEST} onChange={(event) => setWaiting({ ...waiting, name: event.target.value })} />
              <small className="hint">{t(library?.some(({ kind, name, owner }) => kind === waiting.of && name === title && owner.id === member) ? "lists.replaces" : "lists.seen")}</small>
            </label>
          )}
          <p className="hint">{t(PLACE[waiting.of])}</p>
          {makers.length > 0 && <p className="hint">{t("lists.withoutMakers", { countries: makers.map(countryName).join(", ") })}</p>}
          <div className="go">
            <button type="button" className="plain bordered" onClick={() => setWaiting(null)}>{t("cancel")}</button>
            {waiting.name === undefined
              ? <button type="button" className="save" disabled={busy} onClick={() => void run(() => put(patchOf(waiting)), t("sync.unableLists"))}>{t("lists.use")}</button>
              : <><button type="button" className="plain bordered" disabled={busy || !title} onClick={() => void add(waiting, title, false)}>{t("lists.onlyAdd")}</button><button type="button" className="save" disabled={busy || !title} onClick={() => void add(waiting, title, true)}>{t("lists.addAndUse")}</button></>}
          </div>
        </section>
      )}
      {!library && !failed && <p className="hint">{t("lists.loading")}</p>}
      {shelf("aircraft", t("lists.aircraft"), t("lists.aircraftHint"))}
      {shelf("engines", t("lists.engines"), t("lists.enginesHint"))}
      {shelf("airlines", t("lists.rivals"), t("lists.rivalsHint"))}
    </dialog>
  );
}
