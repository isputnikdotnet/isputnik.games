import { Building2, ChevronsUpDown, Factory, FileText, Lightbulb, Milestone, Map as MapIcon, Palette, Plane, PlaneTakeoff, Route as RouteIcon, ShoppingCart, Star, Table2, Trophy, Utensils, X, type LucideIcon } from "lucide-react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { t } from "./text";
import { whole } from "./words";

export type Tab = "office" | "map" | "fleet" | "buy" | "routes" | "board" | "contracts" | "name" | "makers" | "factory" | "progress" | "look";
const GROUPS: { id: "airline" | "aircraft" | "flights" | "growth"; pages: { id: Tab; icon: LucideIcon }[] }[] = [
  { id: "airline", pages: [{ id: "office", icon: Building2 }, { id: "map", icon: MapIcon }, { id: "look", icon: Palette }] },
  { id: "aircraft", pages: [{ id: "fleet", icon: Plane }, { id: "buy", icon: ShoppingCart }] },
  { id: "flights", pages: [{ id: "routes", icon: RouteIcon }, { id: "board", icon: Utensils }, { id: "contracts", icon: FileText }] },
  { id: "growth", pages: [{ id: "progress", icon: Milestone }, { id: "name", icon: Star }, { id: "makers", icon: Lightbulb }, { id: "factory", icon: Factory }] }
];

/** The game's menu down the left side; on a phone it slides in over the page. */
export function Menu({ name, city, paint, tab, factory, counts, open, onTab, onClose, onAirlines, onFamily, onLists }: {
  name: string; city: string; paint: Airline["paint"]; /** None once the airline is closed. */ tab: Tab | null; /** It shows once there is one. */ factory: boolean; counts: Partial<Record<Tab, number>>; open: boolean;
  onTab: (tab: Tab) => void; onClose: () => void; onAirlines: () => void; onFamily: () => void; onLists: () => void;
}) {
  return (
    <>
      {open && <div className="menu-veil" onClick={onClose} />}
      <aside id="airline-menu" className={open ? "menu is-open" : "menu"} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
        <div className="flagship">
          <button type="button" className="switcher" title={t("mine.switch")} onClick={onAirlines}><i style={{ background: paint.tail, borderColor: paint.accent }} aria-hidden /><span><strong>{name}</strong><small>{city}</small></span><ChevronsUpDown aria-hidden /></button>
          <button type="button" className="plain square menu-close" aria-label={t("menu.close")} onClick={onClose}><X aria-hidden /></button>
        </div>
        <nav aria-label={t("hq.airline")}>
          {tab && GROUPS.map((group) => (
            <section key={group.id} aria-labelledby={`menu-${group.id}`}>
              <h2 id={`menu-${group.id}`}>{t(`menu.${group.id}`)}</h2>
              {group.pages.filter(({ id }) => id !== "factory" || factory).map(({ id, icon: Icon }) => (
                <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)}><Icon aria-hidden /><span>{t(`tab.${id}`)}</span>{counts[id] ? <small>{whole(counts[id])}</small> : null}</button>
              ))}
            </section>
          ))}
          <section aria-labelledby="menu-family">
            <h2 id="menu-family">{t("menu.family")}</h2>
            <button type="button" onClick={onAirlines}><PlaneTakeoff aria-hidden /><span>{t("mine.title")}</span></button>
            <button type="button" onClick={onFamily}><Trophy aria-hidden /><span>{t("family.title")}</span></button>
            <button type="button" onClick={onLists}><Table2 aria-hidden /><span>{t("yourLists")}</span></button>
          </section>
        </nav>
      </aside>
    </>
  );
}
