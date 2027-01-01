import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Armchair, Check, Coins, RotateCcw, RotateCw, Undo2, Weight } from "lucide-react";
import { CABIN_CLASSES, FIRST_SEATS, PLUS_SHARES, SHARES, ratingOf, type Cabin, type CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import { SEAT_IDS, SEAT_KINDS, SEAT_PATCH, SHELLS, lookOf, sameLook, seatIn, type SeatId, type SeatLook } from "@isputnik/games-engine/aviation/airline/seats";
import { canFit, isThere } from "@isputnik/games-engine/aviation/airline/times";
import { gain, sum, tone } from "./airline-money";
import { SeatCard } from "./CabinPicture";
import type { Desk } from "./Headquarters";
import type { SeatTurner } from "./scene/seat-stage";
import { SHELL_COLOURS, trimFrom, trimOf, type Trim } from "./scene/trim";
import { t } from "./text";
import { fixed, unit, upTo } from "./words";

const FABRICS = { burgundy: "#6b1730", navy: "#1f3157", charcoal: "#3b4047", green: "#1d4b38", teal: "#0f5560", blue: "#24509c", plum: "#4b2a55", red: "#9c2330", camel: "#96714b", sand: "#b9a888", grey: "#7b828a", black: "#1b1d21" } as const;
const ACCENTS = { gold: "#d4af37", white: "#f2f3f4", teal: "#1fb5c4", red: "#d32f3a", orange: "#f2812b", green: "#6bb04a", silver: "#aab2b9", black: "#22252f" } as const;
const NOTHING = 0.0005;

export type Counts = Record<CabinClass, number>;
/** The seats that were made by that year. */
export const seatsIn = (year: number): SeatId[] => SEAT_IDS.filter((id) => (id === "premium" ? canFit("plus", year) : id === "bed" ? isThere("beds", year) : id === "suite" ? canFit("doors", year) : true));

/** What puts a seat into the cabin: a class that isn't there yet gets a few of them. */
function patchOf(id: SeatId, counts: Counts, countWith: (patch: Partial<Cabin>) => Counts): Partial<Cabin> | null {
  const { of } = SEAT_KINDS[id];
  const seat = SEAT_PATCH[id];
  if (of === "economy" || counts[of]) return seat;
  const ways: Partial<Cabin>[] = of === "first" ? FIRST_SEATS.slice(1).map((first) => ({ first })) : of === "plus" ? PLUS_SHARES.slice(1).map((plus) => ({ plus: plus || undefined })) : SHARES.slice(1).map((share) => ({ share }));
  const some = ways.find((way) => countWith({ ...seat, ...way })[of] > 0);
  return some ? { ...seat, ...some } : null;
}

/** All seats as in a maker's catalogue, and the chosen one beside them: to turn, to colour and to put in. */
export function useSeats({ desk, cabin, counts, year, countWith, profitWith, now, onChange, amounts }: {
  desk: Desk; cabin: Cabin; counts: Counts; year: number; countWith: (patch: Partial<Cabin>) => Counts; /** What one aircraft would bring in a month, where a route is known. */ profitWith: (patch: Partial<Cabin>) => number | null; now: number | null;
  onChange: (patch: Partial<Cabin>) => void; amounts: (kind: CabinClass) => ReactNode;
}): { cards: ReactNode; panel: ReactNode } {
  const { state, paint, act } = desk;
  const [picked, setPicked] = useState<SeatId>(() => seatIn(cabin, "economy"));
  const [draft, setDraft] = useState<Partial<Record<CabinClass, SeatLook>>>({});
  const [everywhere, setEverywhere] = useState(false);
  const side = useRef<HTMLElement>(null);
  const { of: kind, cost, kg } = SEAT_KINDS[picked];
  const aboard = (id: SeatId): boolean => counts[SEAT_KINDS[id].of] > 0 && seatIn(cabin, SEAT_KINDS[id].of) === id;
  const saved = lookOf(state.seats, kind);
  const look = draft[kind] ?? saved;
  // Whoever changes one colour of the airline keeps the other.
  const dress = (patch: Partial<SeatLook>): void => setDraft({ ...draft, [kind]: { ...look, ...(look.own && patch.own === false ? { fabric: paint.tail.toLowerCase(), accent: paint.accent.toLowerCase() } : {}), ...patch } });
  const classes = everywhere ? [...CABIN_CLASSES] : [kind];
  const dyed = classes.some((each) => !sameLook(lookOf(state.seats, each), look));
  const inside = aboard(picked);
  const patch = inside ? {} : patchOf(picked, counts, countWith);
  const then = inside || !patch || now === null ? null : profitWith(patch);
  const apply = (): void => {
    if (!inside && patch) onChange(patch);
    if (dyed && act({ do: "seatLook", of: classes, look })) setDraft({});
  };
  const pick = (id: SeatId): void => {
    setPicked(id);
    // On a phone the chosen seat is far below its card.
    if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 1000px)").matches) requestAnimationFrame(() => side.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const comfort = (id: SeatId): string => fixed(ratingOf({ ...cabin, ...SEAT_PATCH[id] }, SEAT_KINDS[id].of).seat, 1);

  const cards = (
    <div className="seat-cards" role="group" aria-label={t("seats3d.choose")}>
      {seatsIn(year).map((id) => {
        const { of, cost: price, kg: heavy } = SEAT_KINDS[id];
        const has = aboard(id);
        return (
          <button key={id} type="button" className="seat-card" aria-pressed={id === picked} onClick={() => pick(id)}>
            <SeatCard id={id} colour={trimOf(state.seats, of, paint)} />
            <span className="seat-facts">
              <b>{t(`seats3d.name.${id}`)}</b>
              <span><Armchair aria-hidden />{t("seats3d.comfort")}<em>{t("seats3d.ofTen", { value: comfort(id) })}</em></span>
              <span><Weight aria-hidden />{t("seats3d.weight")}<em>{unit("kg", upTo(heavy, 1))}</em></span>
              <span><Coins aria-hidden />{t("seats3d.cost")}<em>{sum(price)}</em></span>
              <small className={has ? "aboard" : undefined}>{has ? <><Check aria-hidden />{t("seats3d.aboard", { count: counts[of] })}</> : t(`studio.class.${of}`)}</small>
            </span>
          </button>
        );
      })}
    </div>
  );

  const swatches = (key: "fabric" | "accent", colours: Record<string, string>, name: (each: string) => string): ReactNode => (
    <div className="look-row"><span id={`seat-${key}`}>{t(`seats3d.${key}`)}</span>
      <div className={look.own ? "seat-swatches is-off" : "seat-swatches"} role="group" aria-labelledby={`seat-${key}`}>
        {Object.entries(colours).map(([id, colour]) => <button key={id} type="button" title={name(id)} aria-label={name(id)} aria-pressed={!look.own && look[key] === colour} style={{ background: colour }} onClick={() => dress({ own: false, [key]: colour })} />)}
        <label title={t("paints.any")} className={!look.own && !Object.values(colours).includes(look[key]) ? "is-chosen" : undefined}><input type="color" aria-label={`${t(`seats3d.${key}`)}: ${t("paints.any")}`} value={look[key]} onChange={(event) => dress({ own: false, [key]: event.target.value })} /></label>
      </div>
    </div>
  );
  const toggle = (name: string, on: boolean, set: (on: boolean) => void): ReactNode => (
    <label className="look-row switch-row"><span>{name}</span><input type="checkbox" role="switch" checked={on} onChange={(event) => set(event.target.checked)} /></label>
  );
  const differs = then === null || now === null ? null : then - now;
  const panel = (
    <section ref={side} className="seat-panel" aria-labelledby="seat-chosen">
      <header><h2 id="seat-chosen">{t(`seats3d.name.${picked}`)}</h2><p>{t(`seats3d.about.${picked}`)}</p></header>
      <SeatView id={picked} trim={trimFrom(look, paint)} />
      <div className="look-rows">
        {toggle(t("seats3d.own"), look.own, (own) => dress({ own }))}
        {swatches("fabric", FABRICS, (id) => t(`seats3d.colour.${id as keyof typeof FABRICS}`))}
        {swatches("accent", ACCENTS, (id) => t(`seats3d.colour.${id as keyof typeof ACCENTS}`))}
        <div className="look-row"><span id="seat-shell">{t("seats3d.shell")}</span>
          <div className="seat-swatches" role="group" aria-labelledby="seat-shell">{SHELLS.map((shell) => <button key={shell} type="button" title={t(`seats3d.shells.${shell}`)} aria-label={t(`seats3d.shells.${shell}`)} aria-pressed={look.shell === shell} style={{ background: SHELL_COLOURS[shell] }} onClick={() => dress({ shell })} />)}</div>
        </div>
        {toggle(t("seats3d.logo"), look.logo, (logo) => dress({ logo }))}
        {toggle(t("seats3d.everywhere"), everywhere, setEverywhere)}
        {inside && kind !== "economy" && <div className="look-row is-tall"><span>{t("seats3d.howMany")}</span>{amounts(kind)}</div>}
      </div>
      {!inside && (patch
        ? <p className="seat-change">{kind === "economy" ? t("seats3d.replaces", { count: counts.economy }) : t("seats3d.puts", { count: countWith(patch)[kind], kind: t(`studio.class.${kind}`) })}{differs !== null && <b className={tone(differs)}>{Math.abs(differs) < NOTHING ? t("studio.nothing") : t("studio.month", { sum: gain(differs) })}</b>}</p>
        : <p className="seat-change down">{t("seats3d.noRoom")}</p>)}
      <button type="button" className="gold" disabled={inside ? !dyed : !patch} onClick={apply}><Check aria-hidden />{t(inside ? (dyed ? "seats3d.applyColours" : "seats3d.applied") : "seats3d.apply")}</button>
      <p className="hint">{t("seats3d.note", { kg: unit("kg", upTo(kg, 1)), cost: sum(cost) })}</p>
    </section>
  );
  return { cards, panel };
}

/** The seat in three dimensions, turned by hand or with the buttons. */
function SeatView({ id, trim }: { id: SeatId; trim: Trim }) {
  const host = useRef<HTMLDivElement>(null);
  const [turner, setTurner] = useState<SeatTurner | null>(null);
  const [broken, setBroken] = useState(false);
  const words = JSON.stringify(trim);
  const asked = useMemo(() => JSON.parse(words) as Trim, [words]);
  useEffect(() => {
    let made: SeatTurner | null = null;
    let gone = false;
    void import("./scene/seat-stage").then(({ SeatTurner: Turner }) => {
      if (gone || !host.current) return;
      made = new Turner(host.current);
      setTurner(made);
    }).catch((error: unknown) => { console.error(error); if (!gone) setBroken(true); });
    return () => { gone = true; made?.dispose(); setTurner(null); };
  }, []);
  useEffect(() => turner?.set(id, asked), [turner, id, asked]);
  return (
    <div className="seat-view">
      <div ref={host} className="seat-canvas" role="img" aria-label={t(`seats3d.name.${id}`)} />
      {broken ? <p>{t("studio.preview.unavailable")}</p> : (
        <div className="seat-turn">
          <button type="button" className="plain square" aria-label={t("seats3d.left")} title={t("seats3d.left")} onClick={() => turner?.turn(-Math.PI / 6)}><RotateCcw aria-hidden /></button>
          <span>{t("seats3d.drag")}</span>
          <button type="button" className="plain square" aria-label={t("seats3d.right")} title={t("seats3d.right")} onClick={() => turner?.turn(Math.PI / 6)}><RotateCw aria-hidden /></button>
          <button type="button" className="plain square" aria-label={t("studio.preview.reset")} title={t("studio.preview.reset")} onClick={() => turner?.reset()}><Undo2 aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
