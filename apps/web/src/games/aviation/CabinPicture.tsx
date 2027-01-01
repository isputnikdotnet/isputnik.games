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
import screenNone from "./assets/screen-none.webp";
import screenOwn from "./assets/screen-own.webp";
import screenSeat from "./assets/screen-seat.webp";
import screenLarge from "./assets/screen-large.webp";
import powerNone from "./assets/power-none.webp";
import powerUsb from "./assets/power-usb.webp";
import powerSocket from "./assets/power-socket.webp";
import foodNone from "./assets/food-none.webp";
import foodSnacks from "./assets/food-snacks.webp";
import foodMeals from "./assets/food-meals.webp";
import internetNone from "./assets/internet-none.webp";
import internetAll from "./assets/internet-all.webp";
import lightWhite from "./assets/light-white.webp";
import lightSoft from "./assets/light-soft.webp";
import lightNight from "./assets/light-night.webp";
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
const SCREEN_PHOTOS = [screenNone, screenOwn, screenSeat, screenLarge] as const;
/** What there is to watch. In the years before phones the second choice is one screen for all, which has no photograph. */
export const ScreenPicture = ({ cabin, colour, year }: { cabin: Cabin; colour: Trim; year: number }) => cabin.screens === 1 && year < PHONES
  ? <SeatPicture cabin={cabin} colour={colour} view="screens" year={year} />
  : <span className="cabin-picture"><img src={SCREEN_PHOTOS[cabin.screens]} alt="" decoding="async" /></span>;
const POWER_PHOTOS = [powerNone, powerUsb, powerSocket] as const;
/** How passengers charge what they bring. */
export const PowerPicture = ({ power }: { power: 0 | 1 | 2 }) => <span className="cabin-picture"><img src={POWER_PHOTOS[power]} alt="" decoding="async" /></span>;
const FOOD_PHOTOS = [foodNone, foodSnacks, foodMeals] as const;
/** What the kitchen on board can bring. */
export const FoodPicture = ({ food }: { food: 0 | 1 | 2 }) => <span className="cabin-picture"><img src={FOOD_PHOTOS[food]} alt="" decoding="async" /></span>;
/** Internet on board. The photographs show phones and tablets, so the years before them keep the drawn one. */
export const InternetPicture = ({ cabin, colour, year }: { cabin: Cabin; colour: Trim; year: number }) => year < PHONES
  ? <SeatPicture cabin={cabin} colour={colour} view="wifi" year={year} />
  : <span className="cabin-picture"><img src={cabin.wifi ? internetAll : internetNone} alt="" decoding="async" /></span>;
const LIGHT_PHOTOS = [lightWhite, lightSoft, lightNight] as const;
/** The light along the whole cabin. */
export const LightPicture = ({ light }: { light: 0 | 1 | 2 }) => <span className="cabin-picture"><img src={LIGHT_PHOTOS[light]} alt="" decoding="async" /></span>;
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
