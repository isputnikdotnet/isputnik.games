import { useEffect, useRef, useState } from "react";
import { Globe, type Look, type Pin, type Way } from "./scene/globe";
import { t } from "./text";

/** Keep pins, routes and look the same objects while nothing about them changed. */
export function World({ pins, lines, look, onPick }: { pins: Pin[]; lines: Way[]; look: Look; onPick: (id: string) => void }) {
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
  useEffect(() => { globe.current?.setLines(lines); }, [lines]);
  useEffect(() => { globe.current?.goTo(look); }, [look]);
  return <div className="canvas world" ref={host}>{broken && <p className="broken">{t("noGlobe")}</p>}</div>;
}
