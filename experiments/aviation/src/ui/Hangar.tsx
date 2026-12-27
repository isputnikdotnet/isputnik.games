import { useEffect, useRef, useState } from "react";
import type { Airline } from "../airline/airline.ts";
import { TEMPLATES } from "../engine/catalog.ts";
import { evaluate } from "../engine/performance.ts";
import type { Design } from "../engine/types.ts";
import { Viewer } from "../scene/viewer.ts";

const RESULT = evaluate(TEMPLATES.regional);

/** A small airliner in the airline's colours. */
export function PaintedAircraft({ name, paint }: { name: string; paint: Airline["paint"] }) {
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
    const design: Design = { ...TEMPLATES.regional, livery: { ...paint, title: name.toUpperCase() } };
    const frame = requestAnimationFrame(() => viewer.current?.update(design, RESULT));
    return () => cancelAnimationFrame(frame);
  }, [name, paint]);
  return <div className="canvas" ref={host}>{broken && <p className="broken">This browser could not start 3D graphics.</p>}</div>;
}
