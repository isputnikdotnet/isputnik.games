// Pictures one at a time (docs/football-plan.md › The library, step 3): the
// career's owner sets or removes a club's logo, its ground's photo or a
// player's photo. In a career from a library item they may change, the
// picture goes to the item, and so to every career started from it.
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImagePlus, Images, Trash2 } from "lucide-react";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, picturesApi, type PictureBoard, type PictureTarget } from "./api";
import { useLoad } from "./FootballPage";
import { DrawnCrest, useClubName } from "./parts";
import { PlayerFace, faceFor } from "./face";
import { base64Of } from "./roster";

const PICTURE_MAX = 256 * 1024;
const GROUND_PICTURE_MAX = 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

export function PicturesDialog({ worldId, clubId, onClose, onChanged }: { worldId: string; clubId: number; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const name = useClubName();
  const [club, setClub] = useState(clubId);
  /** Bumped after each change: asks again, and past the browser's copy of a changed picture. */
  const [version, setVersion] = useState(0);
  const { data: clubs } = useLoad(() => footballApi.competitions(worldId), [worldId]);
  const { data, error } = useLoad(() => picturesApi.board(worldId, club), [worldId, club, version]);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<PictureTarget | null>(null);
  const url = (picture: string | null) => (picture ? `${footballApi.pictureUrl(worldId, picture)}?v=${version}` : null);
  const keyOf = (target: PictureTarget) => (target.kind === "player" ? `p${target.player}` : `${target.kind}${target.club}`);

  const choose = (target: PictureTarget) => {
    pending.current = target;
    setFailure(null);
    input.current?.click();
  };

  const run = async (target: PictureTarget, change: () => Promise<unknown>) => {
    setBusy(keyOf(target));
    setFailure(null);
    try {
      await change();
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const picked = async (file: File | undefined) => {
    const target = pending.current;
    if (input.current) input.current.value = "";
    if (!file || !target) return;
    const max = target.kind === "ground" ? GROUND_PICTURE_MAX : PICTURE_MAX;
    if (!TYPES.includes(file.type)) return setFailure(t("football.pictures.wrongType"));
    if (file.size > max) return setFailure(t("football.pictures.tooBig", { size: Math.round(max / 1024) }));
    await run(target, async () => picturesApi.set(worldId, target, await base64Of(file)));
  };

  const actions = (target: PictureTarget, has: boolean, label: string) => (
    <span className="fb-pictures-actions">
      <Button variant="secondary" disabled={busy !== null} onClick={() => choose(target)}>
        <ImagePlus size={14} aria-hidden="true" /> {busy === keyOf(target) ? t("football.pictures.saving") : has ? t("football.pictures.replace") : t("football.pictures.add")}
      </Button>
      {has && (
        <Button variant="icon" disabled={busy !== null} aria-label={t("football.pictures.remove", { name: label })} title={t("football.pictures.remove", { name: label })}
          onClick={() => run(target, () => picturesApi.clear(worldId, target))}>
          <Trash2 size={14} aria-hidden="true" />
        </Button>
      )}
    </span>
  );

  const board: PictureBoard | undefined = data?.club.id === club ? data : undefined;
  const sorted = clubs ? [...clubs.clubs].sort((a, b) => name(a.name).localeCompare(name(b.name))) : [];

  return (
    <Dialog
      wide
      icon={<Images size={20} aria-hidden="true" />}
      title={t("football.pictures.title")}
      lead={board?.item ? t("football.pictures.leadShared", { name: board.item.name }) : t("football.pictures.leadOwn")}
      onClose={onClose}
      closeLabel={t("football.pictures.done")}
    >
      <input ref={input} type="file" accept={TYPES.join(",")} hidden onChange={(event) => picked(event.target.files?.[0])} />
      <label className="fb-pictures-club">
        <span>{t("football.pictures.club")}</span>
        <select value={club} onChange={(event) => setClub(Number(event.target.value))} disabled={busy !== null}>
          {sorted.length === 0 && <option value={club}>…</option>}
          {sorted.map((c) => <option key={c.id} value={c.id}>{name(c.name)}</option>)}
        </select>
      </label>
      {(error || failure) && <MessageBox tone="error" title={t("football.pictures.failed")}>{failure ?? error}</MessageBox>}
      {board && (
        <>
          <ul className="fb-pictures-list">
            <li>
              {board.club.logo ? <img className="fb-pictures-thumb" src={url(board.club.logo)!} alt="" /> : <DrawnCrest crest={board.club.crest} size={40} />}
              <span><strong>{t("football.pictures.logo")}</strong><span className="muted">{name(board.club.name)}</span></span>
              {actions({ kind: "logo", club }, board.club.logo !== null, t("football.pictures.logo"))}
            </li>
            <li>
              {board.club.ground ? <img className="fb-pictures-thumb is-wide" src={url(board.club.ground)!} alt="" /> : <span className="fb-pictures-thumb is-wide is-empty" aria-hidden="true" />}
              <span><strong>{t("football.pictures.ground")}</strong><span className="muted">{name(board.club.groundName)}</span></span>
              {actions({ kind: "ground", club }, board.club.ground !== null, t("football.pictures.ground"))}
            </li>
          </ul>
          <h3 className="fb-pictures-head">{t("football.pictures.players", { count: board.players.length })}</h3>
          <ul className="fb-pictures-list">
            {board.players.map((player) => {
              const full = [player.first, player.last].filter(Boolean).join(" ");
              return (
                <li key={player.id}>
                  {player.photo ? <img className="fb-pictures-thumb is-round" src={url(player.photo)!} alt="" /> : <PlayerFace look={faceFor(worldId, player.id, player.age)} size={40} />}
                  <span><strong>{full}</strong><span className="muted">{t("football.pictures.age", { count: player.age })}</span></span>
                  {actions({ kind: "player", player: player.id }, player.photo !== null, full)}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Dialog>
  );
}
