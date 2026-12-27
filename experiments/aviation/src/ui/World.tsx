import { useEffect, useRef, useState } from "react";
import { Globe, type Look, type Pin } from "../scene/globe.ts";

/** Keep pins, routes and look the same objects while nothing about them changed. */
export function World({ pins, from, to, look, onPick }: { pins: Pin[]; from: Pin | null; to: Pin[]; look: Look; onPick: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const pick = useRef(onPick);
  const [broken, setBroken] = useState(false);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => {
    let made: Globe;
    try {
      made = new Globe(host.current!, (id) => pick.current(id));
    } catch (error) {
      console.error(error);
      setBroken(true);
      return;
    }
    globe.current = made;
    return () => { globe.current = null; made.dispose(); };
  }, []);
  useEffect(() => { globe.current?.setPins(pins); }, [pins]);
  useEffect(() => { globe.current?.setLines(from, to); }, [from, to]);
  useEffect(() => { globe.current?.goTo(look); }, [look]);
  return <div className="canvas world" ref={host}>{broken && <p className="broken">This browser could not start 3D graphics. Everything can still be chosen from the list.</p>}</div>;
}
