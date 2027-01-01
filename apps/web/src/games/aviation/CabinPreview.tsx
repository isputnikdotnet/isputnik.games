import { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Cabin, CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import { RowPicture } from "./CabinPicture";
import type { Trim } from "./scene/trim";
import { t } from "./text";

/** Reuses the card renderer and its cache: no permanent WebGL loop on the page. */
export function CabinPreview({ cabin, classes, colour }: { cabin: Cabin; classes: CabinClass[]; colour: (kind: CabinClass) => Trim }) {
  const [picked, setPicked] = useState<CabinClass>("economy");
  const [angle, setAngle] = useState(0);
  const [aisle, setAisle] = useState(false);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const turnTo = (x: number): void => {
    if (!drag.current) return;
    const delta = Math.round((x - drag.current.x) / 12) * 5;
    setAngle(Math.max(-25, Math.min(25, drag.current.angle + delta)));
  };
  const kind = classes.includes(picked) ? picked : classes[0] ?? "economy";
  return (
    <section className="cabin-preview" aria-label={t("studio.preview.title")}>
      <header>
        <h2>{t("studio.preview.title")}</h2>
        <div className="chips" role="group" aria-label={t("board.class")}>
          {classes.map((each) => <button key={each} type="button" aria-pressed={kind === each} onClick={() => setPicked(each)}>{t(`studio.class.${each}`)}</button>)}
        </div>
      </header>
      <div className={aisle ? "preview-image" : "preview-image can-turn"}
        onPointerDown={(event) => { if (aisle || !event.isPrimary || event.button !== 0) return; drag.current = { x: event.clientX, angle }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={(event) => turnTo(event.clientX)}
        onPointerUp={(event) => { turnTo(event.clientX); drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}>
        <RowPicture cabin={cabin} kind={kind} colour={colour(kind)} light={aisle} angle={angle} />
        <span className="preview-caption">{t("studio.preview.live")}</span>
      </div>
      <div className="preview-controls">
        <div className="chips" role="group" aria-label={t("studio.preview.view")}>
          <button type="button" aria-pressed={!aisle} onClick={() => setAisle(false)}>{t("studio.preview.seats")}</button>
          <button type="button" aria-pressed={aisle} onClick={() => setAisle(true)}>{t("studio.preview.aisle")}</button>
        </div>
        {!aisle && <label className="preview-angle"><span>{t("studio.preview.turn")}</span><input type="range" min={-25} max={25} step={5} value={angle} onChange={(event) => setAngle(Number(event.target.value))} /></label>}
        <button type="button" className="plain square" disabled={angle === 0 && !aisle} aria-label={t("studio.preview.reset")} title={t("studio.preview.reset")} onClick={() => { setAngle(0); setAisle(false); }}><RotateCcw aria-hidden /></button>
      </div>
    </section>
  );
}
