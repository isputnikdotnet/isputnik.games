import { Route as RouteIcon } from "lucide-react";
import { useMemo } from "react";
import { OPENING, idleHint, idleNow, type Hint } from "@isputnik/games-engine/aviation/airline/game";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { sum } from "./airline-money";
import { cabinNameOf } from "./cabin-words";
import type { Desk } from "./Headquarters";
import { t } from "./text";
import { cityName, money } from "./words";

/** "Rome 7, Madrid 3 more": the first cities of a piece of advice. */
export const flightWords = ({ to, now, flights }: Hint, most = 3): string => to.slice(0, most).map((city, at) => t(now[at] ? "shop.good.more" : "shop.good.city", { city: cityName(city), flights: flights[at] })).join(", ");

/** Aircraft that stand idle, where each could fly, and a button that opens those routes. */
export function Idle({ desk: { home, state, act }, onFleet }: { desk: Desk; onFleet?: () => void }) {
  const idle = useMemo(() => idleNow(home, state).map((each) => ({ ...each, could: idleHint(home, state, each.model) })), [home, state]);
  if (!idle.length) return null;
  return (
    <div className="check warning idle" role="status">
      <b>{t("shop.idle.title")}</b>
      {idle.map(({ model, count, could }) => {
        const fresh = could ? could.now.filter((each) => each === 0).length : 0;
        return (
          <div key={model}>
            <span>{count} × {modelOf(model).name}, {cabinNameOf(state.cabins, model)}. {could ? t("shop.idle.could", { cities: flightWords(could, could.to.length), sum: sum(could.profit) }) : t("shop.idle.nothing")} {!!could?.signed.length && <b>{t("shop.good.signed", { cities: could.signed.map(cityName).join(", ") })}</b>}</span>
            {could && <button type="button" className="save" disabled={fresh > 0 && state.cash < OPENING} onClick={() => act({ do: "fillIdle", model })}><RouteIcon aria-hidden />{fresh ? t("shop.idle.open", { count: fresh, sum: money(fresh * OPENING) }) : t("shop.idle.add")}</button>}
          </div>
        );
      })}
      {onFleet && <button type="button" className="link" onClick={onFleet}>{t("fleet.see")}</button>}
    </div>
  );
}
