import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { COUNTRIES } from "@isputnik/games-engine/aviation/airline/world";
import { PLACES } from "@isputnik/games-engine/aviation/airline/places";
import { FlatMap, type Look, type Pin, type Way } from "./scene/map";
import { russian, t } from "./text";
import { countryName } from "./words";

const LONG: Record<string, string> = { "United States of America": "United States" };
const flownTo = new Set(PLACES.map(({ countryName: name }) => name));
/** Countries without a city in the game have no Russian name here. */
function nameOnMap(found: string): string | null {
  const name = LONG[found] ?? found;
  if (!flownTo.has(name)) return russian() ? null : name;
  return countryName(COUNTRIES.find((each) => each.name === name)?.id ?? name);
}

/** Keep pins, routes and look the same objects while nothing about them changed. */
export function World({ pins, lines, look, onPick }: { pins: Pin[]; lines: Way[]; look: Look; onPick: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<FlatMap | null>(null);
  const pick = useRef(onPick);
  const [made, setMade] = useState(false);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => {
    const drawn = new FlatMap(host.current!, (id) => pick.current(id), nameOnMap, t("map.about"));
    map.current = drawn;
    setMade(true);
    return () => { map.current = null; drawn.dispose(); };
  }, []);
  useEffect(() => { map.current?.setPins(pins); }, [pins]);
  useEffect(() => { map.current?.setLines(lines); }, [lines]);
  useEffect(() => { map.current?.goTo(look); }, [look]);
  return (
    <>
      <div className="canvas world" ref={host} />
      {made && <div className="zooms"><button type="button" aria-label={t("map.closer")} title={t("map.closer")} onClick={() => map.current?.closer()}><Plus aria-hidden /></button><button type="button" aria-label={t("map.farther")} title={t("map.farther")} onClick={() => map.current?.farther()}><Minus aria-hidden /></button></div>}
    </>
  );
}
