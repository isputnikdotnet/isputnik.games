import { useEffect, useRef, useState } from "react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { TEMPLATES } from "@isputnik/games-engine/aviation/design/catalog";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { Viewer, type Focus } from "./scene/viewer";
import { t } from "./text";

/** An airliner in the airline's colours. */
export function PaintedAircraft({ name, paint, design: shape = TEMPLATES.regional, focus = null }: { name: string; paint: Airline["paint"]; design?: Design; /** The part to come close to. */ focus?: Focus | null }) {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    try {
      const made = new Viewer(host.current!);
      made.setMeasuring(false);
      viewer.current = made;
      return () => { viewer.current = null; made.dispose(); };
    } catch (error) {
      console.error(error);
      setBroken(true);
    }
  }, []);
  useEffect(() => {
    const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
    const frame = requestAnimationFrame(() => viewer.current?.update(design, evaluate(design)));
    return () => cancelAnimationFrame(frame);
  }, [name, paint, shape]);
  useEffect(() => {
    // Another aircraft is another size: stand back to see it all.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => viewer.current?.focus(focus)));
    return () => cancelAnimationFrame(frame);
  }, [shape, focus]);
  return <div className="canvas" ref={host}>{broken && <p className="broken">{t("noGraphics")}</p>}</div>;
}
