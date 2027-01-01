import { useState } from "react";
import { Search } from "lucide-react";
import { PLACES, mayFly, type Place } from "@isputnik/games-engine/aviation/airline/places";
import type { Choice, Row } from "./route-list";
import { choicesOf } from "./route-list";
import { t } from "./text";
import { cityName, countryName } from "./words";

const MOST = 7;

/** Over the map: find a city, and choose which routes stand out. */
export function MapTools({ home, rows, choice, onChoose, onPick }: { home: Place; rows: Row[]; choice: Choice; onChoose: (choice: Choice) => void; onPick: (to: Place) => void }) {
  const [text, setText] = useState("");
  const wanted = text.trim().toLowerCase();
  const found = wanted ? PLACES.filter((to) => to.id !== home.id && mayFly(home.country, to.country) && `${to.name} ${to.countryName} ${to.airport} ${cityName(to.id)} ${countryName(to.country)}`.toLowerCase().includes(wanted)).sort((one, two) => two.travellers - one.travellers).slice(0, MOST) : [];
  const choices = choicesOf(rows);
  const pick = (to: Place): void => { setText(""); onPick(to); };
  return (
    <div className="map-tools">
      <form className="map-search" role="search" onSubmit={(event) => { event.preventDefault(); if (found[0]) pick(found[0]); }}>
        <label className="search"><Search aria-hidden /><input type="search" value={text} placeholder={t("routes.placeholder")} aria-label={t("routes.search")} onChange={(event) => setText(event.target.value)} /></label>
        {wanted && <div className="rows">{found.map((to) => <button key={to.id} type="button" onClick={() => pick(to)}><b>{cityName(to.id)}</b><span>{to.airport}</span><small>{countryName(to.country)}</small></button>)}</div>}
        {wanted && found.length === 0 && <p className="hint">{t("routes.noCity")}</p>}
      </form>
      {rows.length > 0 && (
        <div className="chips" role="group" aria-label={t("routes.show")}>
          {choices.map(({ show, count }) => <button key={show} type="button" aria-pressed={show === choice.show} onClick={() => onChoose({ ...choice, show })}>{show === "home" || show.startsWith("from:") ? t("base.fromCity", { city: cityName(show === "home" ? home.id : show.slice(5)) }) : t(show === "all" ? "map.all" : `routes.shows.${show as "losing" | "rival" | "mine"}`)} <small>{count}</small></button>)}
        </div>
      )}
    </div>
  );
}
