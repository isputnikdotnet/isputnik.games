import { useEffect, useRef } from "react";
import { t } from "./text";

/** Asks before service changes that aren't saved are lost. Escape keeps them. */
export function LeaveAsk({ onLeave, onStay }: { onLeave: () => void; onStay: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="leave-ask" aria-labelledby="leave-title" aria-describedby="leave-text" onClose={onStay}>
      <h2 id="leave-title">{t("board.unsaved")}</h2>
      <p id="leave-text">{t("board.unsavedText")}</p>
      <div className="go"><button type="button" className="plain bordered" onClick={onStay}>{t("board.stay")}</button><button type="button" className="danger" onClick={onLeave}>{t("board.discard")}</button></div>
    </dialog>
  );
}
