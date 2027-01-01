import { Check, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import { PaintedAircraft } from "./Hangar";
import { t } from "./text";

type Paint = Airline["paint"];
type Part = keyof Paint;

/** Ready sets: tail, stripe, body and underside go together. */
export const PAINTS: Paint[] = [
  { base: "#f4f6f8", accent: "#1fb5c4", tail: "#1b2a6b", belly: "#d5dae0" },
  { base: "#fbf7ef", accent: "#f2a33a", tail: "#a3262f", belly: "#e0d8ca" },
  { base: "#f4f8f4", accent: "#a7d129", tail: "#14532d", belly: "#cddccb" },
  { base: "#f7f5f0", accent: "#d4af37", tail: "#3a1d5c", belly: "#d9d2e3" },
  { base: "#eef0f3", accent: "#e63946", tail: "#22252f", belly: "#c5c9d2" },
  { base: "#f7f9fa", accent: "#f6c928", tail: "#1565c0", belly: "#cfd6dc" },
  { base: "#f7f9fa", accent: "#22252f", tail: "#f2812b", belly: "#d9dde1" },
  { base: "#fdf6f7", accent: "#8e1b2f", tail: "#ec6aa8", belly: "#f0d3dc" },
  { base: "#cfe6f3", accent: "#f7f9fa", tail: "#0f766e", belly: "#a9cadb" },
  { base: "#f6ecd6", accent: "#3a9d4b", tail: "#6b4a34", belly: "#dccba6" },
  { base: "#cfd6dc", accent: "#d32f3a", tail: "#1b2a6b", belly: "#9aa5af" },
  { base: "#f6c928", accent: "#d32f3a", tail: "#22252f", belly: "#f7f9fa" },
  { base: "#1f4fa3", accent: "#f6c928", tail: "#f7f9fa", belly: "#163a7a" },
  { base: "#c92f3a", accent: "#f7f9fa", tail: "#8e1b2f", belly: "#f7f9fa" },
  { base: "#2a2e38", accent: "#d4af37", tail: "#14161c", belly: "#1b1e26" }
];

const BRIGHT = {
  navy: "#1b2a6b", blue: "#1565c0", sky: "#3fa7e0", turquoise: "#1fb5c4", teal: "#0f766e", forest: "#14532d", green: "#3a9d4b", lime: "#a7d129", yellow: "#f6c928", gold: "#d4af37",
  orange: "#f2812b", coral: "#ff7a59", red: "#d32f3a", wine: "#8e1b2f", pink: "#ec6aa8", purple: "#6a3fa0", brown: "#6b4a34", grey: "#7d8792", black: "#22252f", white: "#f7f9fa"
} as const;
const SOFT = {
  white: "#f4f6f8", cream: "#f6ecd6", sand: "#dcc79a", silver: "#cfd6dc", grey: "#9aa5af", ice: "#cfe6f3", mint: "#cfeadb", rose: "#f0d3dc", lilac: "#d9d2e3", yellow: "#f6c928",
  orange: "#f58a3c", red: "#c92f3a", sky: "#5bb5e6", blue: "#1f4fa3", navy: "#1b2a6b", green: "#2f8f5b", teal: "#0f766e", purple: "#5e3a94", brown: "#6b4a34", black: "#2a2e38"
} as const;
const PARTS: [Part, Partial<Record<keyof typeof BRIGHT | keyof typeof SOFT, string>>][] = [["tail", BRIGHT], ["accent", BRIGHT], ["base", SOFT], ["belly", SOFT]];
const KEYS: Part[] = ["tail", "accent", "base", "belly"];
const same = (one: Paint, two: Paint): boolean => KEYS.every((key) => one[key] === two[key]);

/** An airline's colours: a ready set, a colour for each part, or any colour at all. */
export function PaintPicker({ paint, onPaint }: { paint: Paint; onPaint: (paint: Paint) => void }) {
  return (
    <>
      <div className="field"><span id="paints">{t("paints.ready")}</span>
        <div className="paints" role="group" aria-labelledby="paints">{PAINTS.map((each, index) => <button key={index} type="button" aria-label={t("founding.coloursNo", { number: index + 1 })} aria-pressed={same(each, paint)} onClick={() => onPaint(each)} style={{ background: `linear-gradient(115deg, ${each.tail} 50%, ${each.accent} 50% 70%, ${each.base} 70%)` }} />)}</div>
      </div>
      {PARTS.map(([key, colours]) => (
        <div key={key} className="field"><span id={`paint-${key}`}>{t(`founding.paint.${key}`)}</span>
          <div className="swatches" role="group" aria-labelledby={`paint-${key}`}>
            {(Object.keys(colours) as (keyof typeof colours)[]).map((name) => <button key={name} type="button" title={t(`paints.${name}`)} aria-label={t(`paints.${name}`)} aria-pressed={paint[key] === colours[name]} onClick={() => onPaint({ ...paint, [key]: colours[name]! })} style={{ background: colours[name] }} />)}
            <label title={t("paints.any")}><input type="color" aria-label={`${t(`founding.paint.${key}`)}: ${t("paints.any")}`} value={paint[key]} onChange={(event) => onPaint({ ...paint, [key]: event.target.value })} />{t("paints.any")}</label>
          </div>
        </div>
      ))}
    </>
  );
}

/** The airline's name and colours, changed whenever the player likes. */
export function LookPage({ name, paint, onSave, onDirty }: { name: string; paint: Paint; onSave: (look: { name: string; paint: Paint }) => Promise<boolean>; onDirty: (dirty: boolean) => void }) {
  const [title, setTitle] = useState(name);
  const [mine, setMine] = useState(paint);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<"saved" | "unable" | null>(null);
  const changed = title.trim() !== name || !same(mine, paint);
  useEffect(() => {
    onDirty(changed);
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    if (changed) window.addEventListener("beforeunload", warn);
    return () => { onDirty(false); window.removeEventListener("beforeunload", warn); };
  }, [changed, onDirty]);
  const save = (): void => {
    if (busy || !changed || !title.trim()) return;
    setBusy(true);
    void onSave({ name: title.trim(), paint: mine }).then((done) => { setBusy(false); setSaid(done ? "saved" : "unable"); if (done) setTitle(title.trim()); });
  };
  return (
    <div className="look-page">
      <div className="look-view"><PaintedAircraft name={title.trim() || name} paint={mine} /></div>
      <div className="look-form">
        <label className="field">{t("founding.name")}<input type="text" value={title} maxLength={24} placeholder={t("founding.typeName")} autoComplete="off" onChange={(event) => { setTitle(event.target.value); setSaid(null); }} onKeyDown={(event) => { if (event.key === "Enter") save(); }} /></label>
        <PaintPicker paint={mine} onPaint={(next) => { setMine(next); setSaid(null); }} />
        <div className="look-save">
          <button type="button" className="save" disabled={busy || !changed || !title.trim()} onClick={save}><Check aria-hidden />{t(busy ? "paints.saving" : "paints.save")}</button>
          <button type="button" className="plain bordered" disabled={busy || !changed} onClick={() => { setTitle(name); setMine(paint); setSaid(null); }}><Undo2 aria-hidden />{t("studio.again")}</button>
          <span role="status">{said && !changed && said === "saved" ? t("paints.saved") : said === "unable" ? t("paints.unable") : ""}</span>
        </div>
      </div>
    </div>
  );
}
