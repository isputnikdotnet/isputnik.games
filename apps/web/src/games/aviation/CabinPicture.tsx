import { useEffect, useMemo, useState } from "react";
import type { Cabin, CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import type { Class, Item } from "@isputnik/games-engine/aviation/airline/service";
import { PHONES, screensIn } from "@isputnik/games-engine/aviation/airline/times";
import type { Shot } from "./scene/cabin";

/** A picture of the cabin as it is chosen. The one before stays until the new one is ready. */
function Photo({ shot }: { shot: Shot }) {
  const words = JSON.stringify(shot);
  const asked = useMemo(() => JSON.parse(words) as Shot, [words]);
  const [picture, setPicture] = useState<string | null>(null);
  useEffect(() => {
    let off = (): void => {};
    let gone = false;
    // The 3D part is large and comes only when a cabin is looked at.
    void import("./scene/cabin").then(({ askPicture, shotKey, takenPicture }) => {
      if (gone) return;
      const had = takenPicture(shotKey(asked));
      if (had) setPicture(had); else off = askPicture(asked, (made) => { if (!gone && made) setPicture(made); });
    }).catch((error: unknown) => console.error(error));
    return () => { gone = true; off(); };
  }, [asked]);
  return <span className={picture ? "cabin-picture" : "cabin-picture is-waiting"}>{picture && <img src={picture} alt="" />}</span>;
}

/** Seats of one class. */
export const RowPicture = ({ cabin, kind, colour, light = false }: { cabin: Cabin; kind: CabinClass; colour: string; /** The whole cabin along the aisle, to see its light. */ light?: boolean }) => <Photo shot={{ cabin, kind, colour, view: light ? "light" : "rows", shared: false }} />;
/** What a passenger has in front of them. */
export const SeatPicture = ({ cabin, colour, view, year }: { cabin: Cabin; colour: string; view: "screens" | "power" | "food" | "wifi"; year: number }) => <Photo shot={{ cabin, kind: "economy", colour, view, shared: year < PHONES && cabin.screens === 1 }} />;
const SERVED: Cabin = { legroom: 31, share: 0, beds: false, screens: 0, wifi: false, food: 2 };
/** What is brought to a passenger of a class. In the years before screens at the seats, films are on one for all. */
export const ServedPicture = ({ item, to, colour, year }: { item: Item; to: Class; colour: string; year: number }) => {
  const screens = screensIn(year) > 1 ? 2 : 1;
  return item === "films" && screens === 1
    ? <Photo shot={{ cabin: { ...SERVED, screens: 1 }, kind: "economy", colour, view: "screens", shared: true }} />
    : <Photo shot={{ cabin: { ...SERVED, screens: screens > 1 ? 2 : 0 }, kind: "economy", colour, view: "food", shared: false, served: { item, to } }} />;
};
