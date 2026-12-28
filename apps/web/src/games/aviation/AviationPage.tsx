import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../../session";
import { Game } from "./Game";
import { loadOwn, type Own } from "./server";
import { t } from "./text";
import "../../styles/aviation.css";

/** Aviation Dynasty (docs/aviation-plan.md). Loaded only when it is opened: it
 *  brings its own 3D scenes, pictures and texts. */
export default function AviationPage({ designer }: { designer: boolean }) {
  const { i18n } = useTranslation();
  const session = useSession();
  const [own, setOwn] = useState<Own | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  // The language too: the page is drawn anew in it, from what the server has.
  const language = i18n.language;
  const [shown, setShown] = useState(language);
  if (shown !== language) {
    setShown(language);
    setOwn(null);
  }
  useEffect(() => {
    let live = true;
    loadOwn().then((answer) => { if (live) setOwn(answer); }, (error: unknown) => { console.error(error); if (live) setFailed(true); });
    return () => { live = false; };
  }, [tries, language]);
  return (
    <div className="aviation">
      {own ? <Game key={language} first={own} designer={designer} member={session.status === "ready" ? session.user.id : ""} />
        : failed ? (
          <div className="opening">
            <div className="check error" role="alert"><p>{t("unableLoad")}</p><p className="hint">{t("unableLoadHint")}</p></div>
            <button type="button" className="save" onClick={() => { setFailed(false); setTries(tries + 1); }}>{t("tryAgain")}</button>
          </div>
        ) : <p className="hint waiting" role="status">{t("loading")}</p>}
    </div>
  );
}
