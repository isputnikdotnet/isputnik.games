import { useEffect, useMemo, useState } from "react";
import type { Cabin, CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import type { Class, Item } from "@isputnik/games-engine/aviation/airline/service";
import { PHONES, screensIn } from "@isputnik/games-engine/aviation/airline/times";
import type { SeatId } from "@isputnik/games-engine/aviation/airline/seats";
import type { Shot } from "./scene/cabin";
import type { Trim } from "./scene/trim";
import meal from "./assets/meal.jpg";
import snack from "./assets/snack.jpg";
import drinks from "./assets/drinks.jpg";
import alcohol from "./assets/alcohol.jpg";
import gifts from "./assets/gifts.jpg";
import wifi from "./assets/wifi.jpg";
import films from "./assets/films.jpg";
import { t } from "./text";

/** A picture of the cabin as it is chosen. The one before stays until the new one is ready. */
function Photo({ shot, alone = false }: { shot: Shot; /** With nothing behind it. */ alone?: boolean }) {
  const words = JSON.stringify(shot);
  const asked = useMemo(() => JSON.parse(words) as Shot, [words]);
  const [picture, setPicture] = useState<{ url: string | null; key: string; failed: boolean }>({ url: null, key: "", failed: false });
  useEffect(() => {
    let off = (): void => {};
    let gone = false;
    // The 3D part is large and comes only when a cabin is looked at.
    void import("./scene/cabin").then(({ askPicture, shotKey, takenPicture }) => {
      if (gone) return;
      const had = takenPicture(shotKey(asked));
      if (had) setPicture({ url: had, key: words, failed: false });
      else off = askPicture(asked, (made) => { if (!gone) setPicture({ url: made, key: words, failed: !made }); });
    }).catch((error: unknown) => { console.error(error); if (!gone) setPicture({ url: null, key: words, failed: true }); });
    return () => { gone = true; off(); };
  }, [asked, words]);
  const pending = picture.key !== words;
  return <span className={`${alone ? "seat-photo" : "cabin-picture"}${!picture.url && pending ? " is-waiting" : ""}`} aria-busy={pending}>
    {picture.url && <img src={picture.url} alt="" />}
    {pending && !alone && picture.url && <span className="picture-status">{t("studio.preview.updating")}</span>}
    {!pending && picture.failed && <span className="picture-status">{t("studio.preview.unavailable")}</span>}
  </span>;
}

/** One seat by itself. */
export const SeatCard = ({ id, colour }: { id: SeatId; colour: Trim }) => <Photo alone shot={{ seat: id, cabin: SERVED, kind: "economy", view: "rows", shared: false, colour }} />;
/** Seats of one class. */
export const RowPicture = ({ cabin, kind, colour, light = false, angle = 0 }: { cabin: Cabin; kind: CabinClass; colour: Trim; angle?: number; /** The whole cabin along the aisle, to see its light. */ light?: boolean }) => <Photo shot={{ cabin, kind, colour, view: light ? "light" : "rows", shared: false, angle }} />;
/** What a passenger has in front of them. */
export const SeatPicture = ({ cabin, colour, view, year }: { cabin: Cabin; colour: Trim; view: "screens" | "power" | "food" | "wifi"; year: number }) => <Photo shot={{ cabin, kind: "economy", colour, view, shared: year < PHONES && cabin.screens === 1 }} />;
const SERVED: Cabin = { legroom: 31, share: 0, beds: false, screens: 0, wifi: false, food: 2 };
const SERVICE_PHOTOS: Record<Item, string> = { meal, snack, drinks, alcohol, gifts, wifi, films };
/** What is brought to a passenger of a class. In the years before screens at the seats, films are on one for all. */
export const ServedPicture = ({ item, to, colour, year }: { item: Item; to: Class; colour: Trim; year: number }) => {
  const photograph = (item === "films" || item === "wifi") && year < PHONES ? undefined : SERVICE_PHOTOS[item];
  if (photograph) return <span className="cabin-picture"><img src={photograph} alt="" loading="lazy" decoding="async" /></span>;
  const screens = screensIn(year) > 1 ? 2 : 1;
  return item === "films" && screens === 1
    ? <Photo shot={{ cabin: { ...SERVED, screens: 1 }, kind: "economy", colour, view: "screens", shared: true }} />
    : <Photo shot={{ cabin: { ...SERVED, screens: screens > 1 ? 2 : 0 }, kind: "economy", colour, view: "food", shared: false, served: { item, to } }} />;
};
