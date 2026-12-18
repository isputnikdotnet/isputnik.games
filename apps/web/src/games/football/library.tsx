// The library (docs/football-plan.md › The library): rosters the family has
// added, with their pictures, to start careers from. Whoever added an item,
// or an admin, replaces its file, adds pictures or deletes it; everyone can
// start a career from it. A career keeps the roster it started with.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Copy, FileUp, Images, Library, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { follow, footballHref, navigate } from "../../router";
import { libraryApi, type LibraryItem, type Offer } from "./api";
import { useLoad, OffersDialog } from "./FootballPage";
import { PicturePicker, RosterReadNotice, downloadSample, pictureNames, readRosterFile, sendPictures, usablePictures, type RosterRead } from "./roster";

type Open =
  | { kind: "add" }
  | { kind: "replace"; item: LibraryItem }
  | { kind: "pictures"; item: LibraryItem }
  | { kind: "delete"; item: LibraryItem }
  | { kind: "offers"; world: string; offers: Offer[] };

export function LibraryPage() {
  const { t } = useTranslation();
  const [version, setVersion] = useState(0);
  const { data, error } = useLoad(() => libraryApi.list(), [version]);
  const [open, setOpen] = useState<Open | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const reload = () => setVersion((v) => v + 1);
  const close = () => setOpen(null);

  const copy = async (item: LibraryItem) => {
    setStarting(`copy:${item.id}`);
    setFailure(null);
    try {
      await libraryApi.copy(item.id);
      reload();
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setStarting(null);
    }
  };

  const start = async (item: LibraryItem) => {
    setStarting(item.id);
    setFailure(null);
    try {
      const made = await libraryApi.start(item.id);
      setOpen({ kind: "offers", world: made.id, offers: made.offers });
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setStarting(null);
    }
  };

  return (
    <section className="fb-page">
      <header className="page-head fb-head">
        <a className="text-link" href={footballHref()} onClick={(event) => follow(event, footballHref())}><ChevronLeft size={14} aria-hidden="true" /> {t("football.world.allWorlds")}</a>
        <div className="fb-head-row">
          <div>
            <span className="fb-eyebrow">{t("games.football.name")}</span>
            <h1>{t("football.library.title")}</h1>
            <p className="muted">{t("football.library.lead")}</p>
          </div>
          <div className="fb-head-actions">
            <Button variant="primary" onClick={() => setOpen({ kind: "add" })}>
              <Plus size={16} aria-hidden="true" /> {t("football.library.add")}
            </Button>
          </div>
        </div>
      </header>
      {(error || failure) && <MessageBox tone="error" title={t("football.library.failed")}>{error ?? failure}</MessageBox>}
      {data && data.items.length === 0 && <MessageBox tone="info" title={t("football.library.emptyTitle")}>{t("football.library.emptyBody")}</MessageBox>}
      <ul className="fb-worlds fb-library">
        {data?.items.map((item) => (
          <li key={item.id} className="fb-world">
            <div className="fb-world-main">
              <span className="fb-library-mark" aria-hidden="true"><Library size={20} /></span>
              <span>
                <strong>{item.name}</strong>
                <span className="muted">
                  {t("football.library.by", { name: item.owner.name })} · {t("football.library.clubs", { count: item.clubs })} · {t("football.library.players", { count: item.players })}
                  {item.pictures.named > 0 && ` · ${t("football.library.pictures", { count: item.pictures.named, kept: item.pictures.kept })}`}
                  {item.careers > 0 && ` · ${t("football.library.careers", { count: item.careers })}`}
                </span>
              </span>
              <span className="fb-world-actions">
                {item.canEdit && (
                  <>
                    {item.pictures.named > 0 && (
                      <Button variant="secondary" onClick={() => setOpen({ kind: "pictures", item })}>
                        <Images size={14} aria-hidden="true" /> {t("football.library.addPictures")}
                      </Button>
                    )}
                    <Button variant="secondary" onClick={() => setOpen({ kind: "replace", item })}>
                      <FileUp size={14} aria-hidden="true" /> {t("football.library.replace")}
                    </Button>
                  </>
                )}
                {!item.canEdit && (
                  <Button variant="secondary" disabled={starting !== null} onClick={() => copy(item)} title={t("football.library.copyHint")}>
                    <Copy size={14} aria-hidden="true" /> {starting === `copy:${item.id}` ? t("football.library.copying") : t("football.library.copy")}
                  </Button>
                )}
                <Button variant="primary" disabled={starting !== null} onClick={() => start(item)}>
                  <Play size={14} aria-hidden="true" /> {starting === item.id ? t("football.worlds.creating") : t("football.library.start")}
                </Button>
              </span>
            </div>
            {item.canEdit && (
              <Button variant="icon" aria-label={t("football.library.delete")} title={t("football.library.delete")} onClick={() => setOpen({ kind: "delete", item })}>
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>

      {(open?.kind === "add" || open?.kind === "replace") && (
        <RosterItemDialog item={open.kind === "replace" ? open.item : null} onClose={close} onDone={() => { close(); reload(); }} />
      )}
      {open?.kind === "pictures" && <PicturesDialog item={open.item} onClose={close} onDone={() => { close(); reload(); }} />}
      {open?.kind === "delete" && <DeleteDialog item={open.item} onClose={close} onDone={() => { close(); reload(); }} />}
      {open?.kind === "offers" && <OffersDialog worldId={open.world} offers={open.offers} dismissed={false} onClose={() => navigate(footballHref())} />}
    </section>
  );
}

/** Adds a roster (with its pictures), or puts a new file over an item. */
function RosterItemDialog({ item, onClose, onDone }: { item: LibraryItem | null; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [read, setRead] = useState<RosterRead | null>(null);
  const [pictures, setPictures] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const named = read?.kind === "ok" && !item ? pictureNames(read.roster) : new Map<string, number>();
  const usable = usablePictures(pictures, named);

  const save = async () => {
    if (read?.kind !== "ok") return;
    setBusy(true);
    setFailure(null);
    try {
      if (item) {
        await libraryApi.replace(item.id, read.roster);
      } else {
        const { id } = await libraryApi.add(read.roster);
        setProgress({ done: 0, total: usable.length });
        const failed = await sendPictures(usable, (batch) => libraryApi.uploadPictures(id, batch), (done) => setProgress({ done, total: usable.length }));
        if (failed) {
          setFailure(t("football.roster.photosFailed", { count: failed }));
          setBusy(false);
          return;
        }
      }
      onDone();
    } catch (err) {
      setFailure((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      wide
      icon={<FileUp size={20} aria-hidden="true" />}
      title={item ? t("football.library.replaceTitle", { name: item.name }) : t("football.library.addTitle")}
      lead={item ? t("football.library.replaceLead") : t("football.library.addLead")}
      onClose={onClose}
      busy={busy}
      cancelLabel={t("football.cancel")}
      confirmLabel={busy ? (progress ? t("football.roster.uploading", progress) : t("football.library.saving")) : item ? t("football.library.replaceConfirm") : t("football.library.addConfirm")}
      onConfirm={read?.kind === "ok" ? save : undefined}
    >
      <p className="muted">{t("football.roster.how")}</p>
      <p>
        <Button variant="text" onClick={downloadSample}>{t("football.roster.sample")}</Button>
      </p>
      <label className="fb-roster-file">
        <span>{t("football.roster.file")}</span>
        <input type="file" accept="application/json,.json" onChange={async (event) => {
          const file = event.target.files?.[0];
          setFailure(null);
          if (file) setRead(await readRosterFile(file));
        }} disabled={busy} />
      </label>
      {read && <RosterReadNotice read={read} />}
      {read?.kind === "ok" && named.size > 0 && <PicturePicker named={named} files={pictures} onFiles={setPictures} busy={busy} />}
      {failure && <MessageBox tone="error" title={t("football.library.saveFailed")}>{failure}</MessageBox>}
    </Dialog>
  );
}

/** Pictures for an item: only the names its roster gives are sent. */
function PicturesDialog({ item, onClose, onDone }: { item: LibraryItem; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { data, error } = useLoad(() => libraryApi.names(item.id), [item.id]);
  const [pictures, setPictures] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const named = new Map(Object.entries(data?.names ?? {}));
  const usable = usablePictures(pictures, named);

  const save = async () => {
    setBusy(true);
    setFailure(null);
    setProgress({ done: 0, total: usable.length });
    const failed = await sendPictures(usable, (batch) => libraryApi.uploadPictures(item.id, batch), (done) => setProgress({ done, total: usable.length }));
    if (failed) {
      setFailure(t("football.roster.photosFailed", { count: failed }));
      setBusy(false);
      return;
    }
    onDone();
  };

  return (
    <Dialog
      wide
      icon={<Images size={20} aria-hidden="true" />}
      title={t("football.library.picturesTitle", { name: item.name })}
      lead={t("football.library.picturesLead", { count: item.pictures.named, kept: item.pictures.kept })}
      onClose={onClose}
      busy={busy}
      cancelLabel={t("football.cancel")}
      confirmLabel={busy && progress ? t("football.roster.uploading", progress) : t("football.library.picturesConfirm")}
      onConfirm={usable.length ? save : undefined}
    >
      {error && <MessageBox tone="error" title={t("football.library.failed")}>{error}</MessageBox>}
      {data && <PicturePicker named={named} files={pictures} onFiles={setPictures} busy={busy} />}
      {failure && <MessageBox tone="error" title={t("football.library.saveFailed")}>{failure}</MessageBox>}
    </Dialog>
  );
}

function DeleteDialog({ item, onClose, onDone }: { item: LibraryItem; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <Dialog
      title={t("football.library.deleteTitle", { name: item.name })}
      danger
      busy={busy}
      confirmLabel={busy ? t("football.library.deleting") : t("football.library.deleteConfirm")}
      cancelLabel={t("football.cancel")}
      onClose={onClose}
      onConfirm={async () => {
        setBusy(true);
        try {
          await libraryApi.remove(item.id);
          onDone();
        } catch (err) {
          setFailure((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <p>{t("football.library.deleteBody", { count: item.careers })}</p>
      {failure && <MessageBox tone="error" title={t("football.library.failed")}>{failure}</MessageBox>}
    </Dialog>
  );
}
