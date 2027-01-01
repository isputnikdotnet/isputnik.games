import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { has } from "@isputnik/games-engine/aviation/airline/progress";
import { TODAY, yearNow } from "@isputnik/games-engine/aviation/airline/years";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { decide, type Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import { found } from "@isputnik/games-engine/aviation/airline/founding";
import { sizeOf, worth, type Refusal } from "@isputnik/games-engine/aviation/airline/game";
import { writeAircraft, writeAirlines, writeEngines } from "@isputnik/games-engine/aviation/airline/lists";
import type { Lists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { ApiError } from "../../api";
import { datesFrom } from "./airline-money";
import { AirlinesDialog } from "./AirlinesDialog";
import { FamilyDialog } from "./FamilyDialog";
import { Founding } from "./Founding";
import { Headquarters } from "./Headquarters";
import { ListsDialog } from "./ListsDialog";
import { Sender, closeAirline, loadOwn, openAirline, paintAirline, restartAirline, startAirline, useTables as sendTables, type Own } from "./server";
import { t } from "./text";

const Designer = lazy(() => import("./Designer").then((module) => ({ default: module.Designer })));

/** The airline is the game; the aircraft designer is a place inside it. */
export function Game({ first, designer, member }: { first: Own; designer: boolean; member: string }) {
  const [own, setOwn] = useState(first);
  const [open, setOpen] = useState<"lists" | "family" | "airlines" | null>(null);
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
  const moved = async (says: string | null = t("sync.moved")): Promise<void> => {
    try {
      adopt(await loadOwn());
      setNotice(says);
    } catch {
      setTimeout(() => void moved(says), 5000);
    }
  };
  const act = (decision: Decision): Refusal | null => {
    if (!airline) return "nothing";
    const { state, refused } = decide(found(airline.choice)!, placeOf(airline.choice.city)!, airline.state, decision);
    if (!state) return refused;
    setNotice(null);
    setOwn({ ...own, airline: { ...airline, state } });
    if (!sender.current) {
      // One that still sends for an airline put aside says nothing about the open one.
      const mine: Sender = new Sender(airline.id, airline.revision, () => { if (sender.current === mine) void moved(); }, (is) => { if (sender.current === mine) setWaiting(is); });
      sender.current = mine;
    }
    sender.current.push(decision, state);
    return null;
  };
  const start = async (chosen: Pick<Airline, "choice" | "name" | "paint">): Promise<void> => {
    setNotice(null);
    try {
      await startAirline(chosen);
    } catch (error) {
      setNotice(t(error instanceof ApiError && error.status === 409 ? "mine.tooMany" : "startFailed"));
      return;
    }
    await moved(null);
  };
  /** Whether it was done; then the screen shows what the server has now. */
  const change = async (work: () => Promise<Own>): Promise<boolean> => {
    try {
      adopt(await work());
      setNotice(null);
      return true;
    } catch {
      return false;
    }
  };
  const remove = (id: string): Promise<boolean> => change(async () => { await closeAirline(id); return loadOwn(); });
  const restart = (id: string): Promise<boolean> => change(() => restartAirline(id));
  /** A new name and colours change nothing in the game, so what is on its way goes on. */
  const repaint = async (id: string, look: Pick<Airline, "name" | "paint">): Promise<boolean> => {
    try {
      await paintAirline(id, look);
    } catch {
      return false;
    }
    setOwn((now) => ({ ...now, airline: now.airline?.id === id ? { ...now.airline, ...look } : now.airline, airlines: now.airlines.map((each) => (each.id === id ? { ...each, name: look.name, tail: look.paint.tail, accent: look.paint.accent } : each)) }));
    return true;
  };
  const orSay = async (done: Promise<boolean>): Promise<void> => { if (!(await done)) setNotice(t("mine.unable")); };
  // What the list says of the open airline is as old as the last answer.
  const airlines = own.airlines.map((each) => (airline && each.id === airline.id
    ? { ...each, month: airline.state.month, worth: worth(airline.state, placeOf(airline.choice.city)!.country), fleet: sizeOf(airline.state), places: airline.state.routes.length } : each));
  const swap = async ({ aircraft, airlines, engines }: Lists): Promise<boolean> => {
    try {
      adopt(await sendTables({ aircraft: aircraft && writeAircraft(aircraft), airlines: airlines && writeAirlines(airlines), engines: engines && writeEngines(engines) }));
      return true;
    } catch {
      return false;
    }
  };

  const family = (): void => setOpen("family");
  const lists = (): void => setOpen("lists");
  const mine = (): void => setOpen("airlines");
  const said = waiting ? t("sync.waiting") : notice;
  return (
    <>
      {designer && (!airline || has(airline.state, "future")) ? (
        <Suspense fallback={<p className="hint waiting">{t("loading")}</p>}>
          <Designer year={airline ? yearNow(airline.state) : TODAY} member={member} designs={own.designs} answers={own.answers} onFamily={family}
            onKept={(patch) => setOwn((now) => ({ ...now, ...patch }))} />
        </Suspense>
      ) : airline
        ? <Headquarters key={airline.id} airline={airline} designs={own.designs} notice={said} onAct={act} onLook={(look) => repaint(airline.id, look)} onClose={() => void orSay(remove(airline.id))} onRestart={() => void orSay(restart(airline.id))} onAirlines={mine} onLists={lists} onFamily={family} />
        : <Founding notice={said} onFound={start} onAirlines={airlines.length > 0 ? mine : undefined} onLists={lists} onFamily={family} />}
      {open === "lists" && <ListsDialog member={member} lists={own.lists} onUse={swap} onClose={() => setOpen(null)} />}
      {open === "airlines" && <AirlinesDialog airlines={airlines} onOpen={(id) => change(() => openAirline(id))} onNew={() => change(() => openAirline(null))} onRestart={restart} onDelete={remove} onClose={() => setOpen(null)} />}
      {open === "family" && <FamilyDialog member={member} onClose={() => setOpen(null)} />}
    </>
  );
}
