import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { TODAY, yearNow } from "@isputnik/games-engine/aviation/airline/years";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { decide, type Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import { found } from "@isputnik/games-engine/aviation/airline/founding";
import type { Refusal } from "@isputnik/games-engine/aviation/airline/game";
import { writeAircraft, writeAirlines } from "@isputnik/games-engine/aviation/airline/lists";
import type { Lists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { datesFrom } from "./airline-money";
import { FamilyDialog } from "./FamilyDialog";
import { Founding } from "./Founding";
import { Headquarters } from "./Headquarters";
import { ListsDialog } from "./ListsDialog";
import { Sender, closeAirline, loadOwn, startAirline, useTables as sendTables, type Own } from "./server";
import { t } from "./text";

const Designer = lazy(() => import("./Designer").then((module) => ({ default: module.Designer })));

/** The airline is the game; the aircraft designer is a place inside it. */
export function Game({ first, designer, member }: { first: Own; designer: boolean; member: string }) {
  const [own, setOwn] = useState(first);
  const [open, setOpen] = useState<"lists" | "family" | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const sender = useRef<Sender | null>(null);
  const { airline } = own;
  if (airline) datesFrom(airline.state.began);

  useEffect(() => {
    if (!waiting) return;
    const ask = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [waiting]);

  const adopt = (next: Own): void => { sender.current = null; setWaiting(false); setOwn(next); };
  const moved = async (): Promise<void> => {
    try {
      adopt(await loadOwn());
      setNotice(t("sync.moved"));
    } catch {
      setTimeout(() => void moved(), 5000);
    }
  };
  const act = (decision: Decision): Refusal | null => {
    if (!airline) return "nothing";
    const { state, refused } = decide(found(airline.choice)!, placeOf(airline.choice.city)!, airline.state, decision);
    if (!state) return refused;
    setNotice(null);
    setOwn({ ...own, airline: { ...airline, state } });
    sender.current ??= new Sender(airline.id, airline.revision, () => void moved(), setWaiting);
    sender.current.push(decision, state);
    return null;
  };
  const start = async (chosen: Pick<Airline, "choice" | "name" | "paint">): Promise<void> => {
    setNotice(null);
    try {
      adopt({ ...own, airline: await startAirline(chosen) });
    } catch {
      setNotice(t("startFailed"));
    }
  };
  const close = async (): Promise<void> => {
    try {
      await closeAirline(airline!.id);
      setNotice(null);
      adopt({ ...own, airline: null });
    } catch {
      setNotice(t("sync.unableClose"));
    }
  };
  const swap = async ({ aircraft, airlines }: Lists): Promise<boolean> => {
    try {
      adopt(await sendTables({ aircraft: aircraft && writeAircraft(aircraft), airlines: airlines && writeAirlines(airlines) }));
      return true;
    } catch {
      return false;
    }
  };

  const family = (): void => setOpen("family");
  const lists = (): void => setOpen("lists");
  const said = waiting ? t("sync.waiting") : notice;
  return (
    <>
      {designer ? (
        <Suspense fallback={<p className="hint waiting">{t("loading")}</p>}>
          <Designer year={airline ? yearNow(airline.state) : TODAY} member={member} designs={own.designs} answers={own.answers} onFamily={family}
            onKept={(patch) => setOwn((now) => ({ ...now, ...patch }))} />
        </Suspense>
      ) : airline
        ? <Headquarters key={airline.id} airline={airline} designs={own.designs} notice={said} onAct={act} onClose={() => void close()} onLists={lists} onFamily={family} />
        : <Founding notice={said} onFound={start} onLists={lists} onFamily={family} />}
      {open === "lists" && <ListsDialog member={member} lists={own.lists} onUse={swap} onClose={() => setOpen(null)} />}
      {open === "family" && <FamilyDialog member={member} onClose={() => setOpen(null)} />}
    </>
  );
}
