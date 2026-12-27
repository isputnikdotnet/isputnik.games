import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { MOST, countryName, readAircraft, readAirlines, standardAirlines, withoutMakers, writeAircraft, writeAirlines, type Wrong } from "../airline/lists.ts";
import { STANDARD, type Model } from "../airline/market.ts";
import type { Named } from "../airline/rivals.ts";
import type { Lists } from "../storage.ts";
import { tens } from "./words.ts";

function wrongWords(wrong: Wrong): string {
  switch (wrong.code) {
    case "empty": return "The file has no lines under its first one.";
    case "tooMany": return `The file has more than ${MOST} lines.`;
    case "column": return `There is no column "${wrong.column}".`;
    case "missing": return `Line ${wrong.line}: "${wrong.column}" is empty.`;
    case "twice": return `Line ${wrong.line}: the same ${wrong.column} is in the file twice.`;
    case "number": return `Line ${wrong.line}: "${wrong.column}" must be a number from ${wrong.low} to ${wrong.high}.`;
    case "choice": return `Line ${wrong.line}: "${wrong.column}" must be one of: ${wrong.choices}.`;
  }
}

function save(name: string, text: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

type Waiting = { aircraft: Model[] } | { airlines: Named[] };
type Trouble = { of: "aircraft" | "airlines"; wrong: string[] };
const airlineWord = (count: number): string => (count === 1 ? "airline" : "airlines");
const LARGEST = 1_000_000;

/** The player's own aircraft and airlines, in place of the game's. */
export function ListsDialog({ lists, onUse, onClose }: { lists: Lists; onUse: (lists: Lists) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const pick = (of: Trouble["of"]) => async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setWaiting(null);
    setTrouble(null);
    if (file.size > LARGEST) return setTrouble({ of, wrong: ["The file is too large to be a list."] });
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
        <p>In use: <b>{now}</b></p>
        <div className="go">
          <button type="button" className="plain bordered" onClick={download}><Download aria-hidden />Download this list</button>
          {own && <button type="button" className="plain bordered" onClick={() => { setWaiting(null); setTrouble(null); onUse({ ...lists, [of]: null }); }}><RotateCcw aria-hidden />Use the game's own</button>}
          <label className="save file"><Upload aria-hidden />Load a file<input type="file" accept=".csv,.txt,text/csv" onChange={(event) => { void pick(of)(event); }} /></label>
        </div>
        {trouble?.of === of && (
          <div className="check error" role="alert"><p>This file can't be used. Nothing has changed.</p><ul>{trouble.wrong.slice(0, 8).map((each) => <li key={each}>{each}</li>)}</ul>{trouble.wrong.length > 8 && <p className="hint">And {trouble.wrong.length - 8} more.</p>}</div>
        )}
      </section>
    );
  };
  const makers = waiting && "aircraft" in waiting ? withoutMakers(waiting.aircraft) : [];

  return (
    <dialog ref={dialog} className="lists" aria-labelledby="lists-title" onClose={onClose}>
      <header><h2 id="lists-title">Your own aircraft and airlines</h2><button type="button" className="plain" aria-label="Close" onClick={() => dialog.current?.close()}><X aria-hidden /></button></header>
      <p className="hint">Download a list, change it in Excel or another spreadsheet, save it as CSV and load it here. Your lists stay in this browser.</p>
      {waiting && (
        <section className="check" aria-live="polite">
          <p>{"aircraft" in waiting ? `${waiting.aircraft.length} aircraft read` : `${waiting.airlines.length} ${airlineWord(waiting.airlines.length)} read`}</p>
          <ul>
            {"aircraft" in waiting
              ? waiting.aircraft.slice(0, 5).map(({ id, name, seats, range }) => <li key={id}>{name}: {seats} seats, {tens(range)} km</li>)
              : waiting.airlines.slice(0, 5).map(({ name, country, kind }) => <li key={`${country}${name}`}>{name}: {kind}, {country ? countryName(country) : "everywhere"}</li>)}
          </ul>
          <p className="hint">{"aircraft" in waiting ? "They take the place of all aircraft for sale. Aircraft you already have keep flying." : "They take the place of the rivals in their countries. Rivals you are fighting now leave."}</p>
          {makers.length > 0 && <p className="hint">None is built in {makers.join(" or ")}, so a promise to fly home-built aircraft can't be kept there.</p>}
          <div className="go"><button type="button" className="plain bordered" onClick={() => setWaiting(null)}>Cancel</button><button type="button" className="save" onClick={() => { onUse({ ...lists, ...waiting }); setWaiting(null); }}>Use this list</button></div>
        </section>
      )}
      {part("aircraft", "Aircraft", "Name, seats, range, runway, speed, weight, fuel and price must be there. The game guesses the size when you leave it out.", lists.aircraft ? `your list, ${lists.aircraft.length} aircraft` : `the game's own, ${STANDARD.length} aircraft`, () => save("aircraft.csv", writeAircraft(lists.aircraft ?? STANDARD)))}
      {part("airlines", "Rival airlines", "A name, a country and a kind: large or cheap. Without a country an airline is a rival everywhere. Countries you leave out keep the game's rivals.", lists.airlines ? `your list, ${lists.airlines.length} ${airlineWord(lists.airlines.length)}` : "the game's own", () => save("airlines.csv", writeAirlines(lists.airlines ?? standardAirlines())))}
    </dialog>
  );
}
