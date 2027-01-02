import { useEffect, useState } from "react";
import { t } from "./text";

/** One after another, so that the page answers between them. */
let line: Promise<unknown> = Promise.resolve();
/** A picture made by the 3D part, which is large and comes only when somebody looks. `shot` is what it
 *  shows, as JSON; the picture before stays until the new one is ready. */
export function StagePhoto({ shot, take }: { shot: string; take: (shot: string) => Promise<string> }) {
  const [picture, setPicture] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    line = line.then(async () => {
      if (gone) return;
      await new Promise((next) => { window.setTimeout(next, 20); });
      const made = gone ? null : await take(shot);
      if (made && !gone) { setPicture(made); setFailed(false); }
    }).catch((error: unknown) => { console.error(error); if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [shot, take]);
  return <span className="advert-photo" aria-busy={!picture && !failed}>{picture ? <img src={picture} alt="" width={1120} height={600} /> : failed && <small>{t("studio.preview.unavailable")}</small>}</span>;
}
