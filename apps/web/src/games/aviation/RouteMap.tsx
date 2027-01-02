import { useMemo } from "react";
import { distance, placeOf, type Place } from "@isputnik/games-engine/aviation/airline/places";
import { startOf, type State } from "@isputnik/games-engine/aviation/airline/game";
import { World } from "./World";
import type { Look, Pin, Way } from "./scene/map";
import { cityName } from "./words";

/** Farther apart than this, two places don't fit on the small map together. */
const BOTH = 7500;
/** The middle between two places, the short way round, and from how far both are seen; or only the second. */
function between(one: Place, two: Place): Look {
  if (distance(one, two) > BOTH) return { lat: two.lat, lon: two.lon, away: 2 };
  const step = ((two.lon - one.lon + 540) % 360) - 180;
  return { lat: (one.lat + two.lat) / 2, lon: ((one.lon + step / 2 + 540) % 360) - 180, away: Math.min(3.4, 1.35 + distance(one, two) / 6500) };
}
const pinOf = (at: Place, more: Partial<Pin>): Pin => ({ id: at.id, name: cityName(at.id), lat: at.lat, lon: at.lon, code: at.airport, ...more });

/** A small map of some of the airline's routes, only to look at: the large map is for moving about.
 *  `hub` is the city of another airline, shown even when nobody flies there. */
export function RouteMap({ home, routes, hub }: { home: Place; routes: State["routes"]; hub?: Place }) {
  const { pins, lines, look } = useMemo(() => {
    const at = pinOf(home, { tone: "flown" });
    const ends = routes.map((route) => [startOf(home, route), placeOf(route.to)!] as const);
    const all = new Map<string, Pin>([[home.id, at], ...ends.flatMap((pair) => pair.map((each) => [each.id, pinOf(each, { tone: "flown" })] as const))]);
    const flown = hub && all.has(hub.id);
    if (hub) all.set(hub.id, pinOf(hub, { chosen: true, size: 5 }));
    const ways: Way[] = ends.map(([from, to]) => [all.get(from.id)!, all.get(to.id)!]);
    // No flight of the airline's own goes to its city yet.
    if (hub && !flown) ways.push([at, all.get(hub.id)!, true]);
    const far = hub ?? ends.map(([, to]) => to).sort((one, two) => distance(home, two) - distance(home, one))[0] ?? home;
    return { pins: [...all.values()], lines: ways, look: between(home, far) };
  }, [home, routes, hub]);
  return <div className="partner-map" inert><World pins={pins} lines={lines} look={look} onPick={() => {}} /></div>;
}
