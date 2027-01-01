import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import type { Decision } from "@isputnik/games-engine/aviation/airline/decisions";
import { soundState, type State } from "@isputnik/games-engine/aviation/airline/game";
import { putInUse, type KeptLists, type Lists } from "@isputnik/games-engine/aviation/airline/own-lists";
import { placeOf } from "@isputnik/games-engine/aviation/airline/places";
import { soundDesign } from "@isputnik/games-engine/aviation/design/sound";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { ApiError, apiFetch } from "../../api";

// Aviation Dynasty's side of the API (apps/server/src/aviation.ts). The screen
// plays a decision at once and sends it on; the server plays the same one on the
// airline it keeps. Only decisions go there, never figures.

export interface Kept extends Airline { id: string; revision: number }
export interface Saved { id: string; savedAt: string; design: Design }
/** The best aircraft handed in for each brief. */
export type Answers = Record<string, Design>;
/** One of the player's airlines, open or put aside. */
export interface MyAirline { id: string; name: string; country: string; city: string; tail: string; accent: string; began: number; month: number; worth: number; fleet: number; places: number; playing: boolean; ownLists: boolean }
interface Answer { airline: Kept | null; airlines: MyAirline[]; lists: KeptLists; designs: Saved[]; answers: Answers }
/** All a member's own, ready to be shown. */
export interface Own { airline: Kept | null; airlines: MyAirline[]; lists: Lists; designs: Saved[]; answers: Answers }

const PATH = "/aviation";
const send = <T>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> =>
  apiFetch<T>(`${PATH}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** Puts the member's lists in use, then reads what depends on them. */
function take({ airline, airlines, lists, designs, answers }: Answer): Own {
  const used = putInUse(lists);
  const state = airline && soundState(placeOf(airline.choice.city)!, airline.state);
  return {
    airline: airline && { ...airline, state: state ?? airline.state },
    airlines,
    lists: used,
    designs: designs.flatMap((item) => { const design = soundDesign(item.design); return design ? [{ ...item, design }] : []; }),
    answers: Object.fromEntries(Object.entries(answers).flatMap(([id, value]) => { const design = soundDesign(value); return design ? [[id, design]] : []; }))
  };
}

/** Decisions on their way, from this visit or the one before. */
let going: Promise<void> | null = null;
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const settled = (): Promise<void> => Promise.race([going ?? Promise.resolve(), wait(4000)]);

export async function loadOwn(): Promise<Own> {
  await settled();
  return take(await apiFetch<Answer>(PATH));
}
export const startAirline = (airline: Pick<Airline, "choice" | "name" | "paint">): Promise<Kept> => send<Kept>("POST", "/airline", airline);
export const paintAirline = (id: string, look: Pick<Airline, "name" | "paint">): Promise<unknown> => send("PUT", `/airline/${id}/look`, look);
/** Opens another airline; none, to start a new one. */
export async function openAirline(id: string | null): Promise<Own> {
  await settled();
  return take(await send<Answer>("PUT", "/open", { id }));
}
export async function restartAirline(id: string): Promise<Own> {
  await settled();
  return take(await send<Answer>("POST", `/airline/${id}/restart`));
}
export async function closeAirline(id: string): Promise<void> {
  await settled();
  await send("DELETE", `/airline/${id}`);
}
export async function useTables(tables: Pick<KeptLists, "aircraft" | "airlines" | "engines">): Promise<Own> {
  await settled();
  return take(await send<Answer>("PUT", "/lists", tables));
}
export type ListKind = "aircraft" | "airlines" | "engines";
/** A list in the family's library. */
export interface LibraryList { id: string; kind: ListKind; name: string; count: number; owner: Owner; using: boolean; mayDelete: boolean }
export const loadLibrary = (): Promise<LibraryList[]> => apiFetch<LibraryList[]>(`${PATH}/library`);
export const readList = async (id: string): Promise<string> => (await apiFetch<{ list: string }>(`${PATH}/library/${id}`)).list;
export const addList = (item: { kind: ListKind; name: string; list: string }): Promise<{ id: string }> => send("POST", "/library", item);
export const deleteList = (id: string): Promise<unknown> => send("DELETE", `/library/${id}`);

export const saveDesign = (design: Design): Promise<Saved & { again: boolean }> => send("POST", "/designs", design);
export const deleteDesign = (id: string): Promise<unknown> => send("DELETE", `/designs/${id}`);
export const handIn = (brief: string, design: Design): Promise<{ score: number; before: number | null }> => send("POST", `/briefs/${brief}`, design);

export interface Owner { id: string; name: string }
export interface FamilyAirline {
  id: string; owner: Owner; name: string; country: string; city: string; tail: string; accent: string;
  began: number; month: number; worth: number; fleet: number; places: number; ownLists: boolean; ended: boolean; years: Record<string, number>;
}
export interface Family { airlines: FamilyAirline[]; briefs: { brief: string; score: number; owner: Owner }[] }
export async function loadFamily(): Promise<Family> {
  await settled();
  return apiFetch<Family>(`${PATH}/family`);
}

export const RETRY = { ms: 5000 };
const MOST_AT_ONCE = 100;
interface Sent { decision: Decision; month: number; cash: number }
/** Browsers may differ in the last digit of a sum; more than that is another airline. */
const same = (one: { month: number; cash: number }, two: { month: number; cash: number }): boolean => one.month === two.month && Math.abs(one.cash - two.cash) < 1e-6;

/** Sends one airline's decisions in order, several at once when they pile up. */
export class Sender {
  private queue: Sent[] = [];
  private busy = false;

  /** `onMoved`: the server's airline is another one than the screen's. `onWaiting`:
   *  whether decisions wait for a connection. */
  constructor(private readonly id: string, private revision: number, private readonly onMoved: () => void, private readonly onWaiting: (waiting: boolean) => void) {}

  push(decision: Decision, { month, cash }: State): void {
    this.queue.push({ decision, month, cash });
    if (this.busy) return;
    this.busy = true;
    const run = this.run().finally(() => { this.busy = false; if (going === run) going = null; });
    going = run;
  }

  private async run(): Promise<void> {
    while (this.queue.length) {
      const batch = this.queue.slice(0, MOST_AT_ONCE);
      const after = batch.at(-1)!;
      try {
        const stands = await this.post(batch.map(({ decision }) => decision), after);
        this.onWaiting(false);
        if (!stands) {
          this.queue = [];
          this.onMoved();
          return;
        }
        this.queue.splice(0, batch.length);
      } catch {
        this.onWaiting(true);
        await wait(RETRY.ms);
      }
    }
  }

  /** Whether the server's airline now stands as `after`. Throws when it can't be asked. */
  private async post(decisions: Decision[], after: Sent): Promise<boolean> {
    try {
      const answer = await send<{ revision: number; month: number; cash: number }>("POST", `/airline/${this.id}/decisions`, { revision: this.revision, decisions });
      this.revision = answer.revision;
      return same(answer, after);
    } catch (error) {
      if (!(error instanceof ApiError) || ![400, 404, 409, 413].includes(error.status)) throw error;
      if (error.status !== 409) return false;
      // The last answer may have been lost on its way: then they did arrive.
      const { airline } = await apiFetch<Answer>(PATH);
      if (airline?.id !== this.id || airline.revision !== this.revision + 1 || !same(airline.state, after)) return false;
      this.revision = airline.revision;
      return true;
    }
  }
}
