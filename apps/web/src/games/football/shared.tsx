import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Clock, Play, UserPlus, Users } from "lucide-react";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { fetchMembers, type Member } from "../../api";
import { footballHref, navigate } from "../../router";
import { footballApi, type DateView, type Invitation, type Overview } from "./api";
import { useClubName } from "./parts";
import { tellFrom } from "./MatchPage";

// Shared worlds (docs/football-plan.md › Shared worlds): several members in
// one world, one club each. A date plays when everyone with a club has pressed
// Ready, when the owner plays it, or at the owner's time each day; every match
// runs straight through, and each member watches theirs afterwards.

/** How often a shared world's page asks who is ready and whether the date has played. */
const POLL_MS = 15_000;

/** Worlds the member has been asked into, on the worlds list. */
export function Invitations({ invitations, onAnswered }: { invitations: Invitation[]; onAnswered: (joined: string | null) => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  if (!invitations.length) return null;
  const answer = async (invitation: Invitation, join: boolean) => {
    setBusy(invitation.id);
    setFailure(null);
    try {
      if (join) await footballApi.join(invitation.id);
      else await footballApi.decline(invitation.id);
      onAnswered(join ? invitation.id : null);
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="fb-invitations" aria-label={t("football.shared.invitations")}>
      <h2>{t("football.shared.invitations")}</h2>
      {failure && <MessageBox tone="error" title={t("football.shared.failed")}>{failure}</MessageBox>}
      <ul className="fb-worlds">
        {invitations.map((invitation) => (
          <li key={invitation.id} className="fb-world">
            <div className="fb-world-main">
              <span className="fb-observer-mark" aria-hidden="true"><Users size={20} /></span>
              <span>
                <strong>{t("football.shared.invitedBy", { name: invitation.from.name })}</strong>
                <span className="muted">
                  {t("football.season", { season: invitation.season })} · {t("football.shared.memberCount", { count: invitation.members })}
                  {invitation.roster?.name ? ` · ${invitation.roster.name}` : ""}
                </span>
              </span>
              <span className="fb-world-actions">
                <Button variant="secondary" onClick={() => answer(invitation, false)} disabled={busy !== null}>{t("football.shared.decline")}</Button>
                <Button variant="primary" onClick={() => answer(invitation, true)} disabled={busy !== null}>
                  {busy === invitation.id ? t("football.shared.joining") : t("football.shared.join")}
                </Button>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A shared world's page asks again every little while: who is ready, and
 *  whether the date has played (then every section loads again). */
export function useSharedPoll(id: string, overview: Overview | null, setData: (value: Overview) => void, refresh: () => void, onMoved?: (fresh: Overview, before: { season: number; date: number }) => void) {
  const shared = !!overview?.world.shared;
  const at = overview ? `${overview.world.season}:${overview.world.date}` : "";
  const moved = useRef(onMoved);
  useEffect(() => {
    moved.current = onMoved;
  });
  useEffect(() => {
    if (!shared) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      footballApi.overview(id).then((fresh) => {
        if (`${fresh.world.season}:${fresh.world.date}` !== at) {
          // Someone else's Ready (or the schedule) played the date.
          const [season, date] = at.split(":").map(Number);
          moved.current?.(fresh, { season, date });
          refresh();
        }
        else setData(fresh);
      }, () => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [id, shared, at, setData, refresh]);
}

/** Ready in place of Play: the member's mark, who else is ready, and for the
 *  owner the date played now. */
export function SharedPlayBar({ id, overview, onPlayed, onMembers }: {
  id: string;
  overview: Overview;
  /** The date played (or null: only the member's mark changed). */
  onPlayed: (result: DateView | null) => void;
  onMembers: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const world = overview.world;
  const shared = world.shared!;
  const at = { season: world.season, date: world.date };
  const me = shared.members.find((m) => m.id === shared.me);
  const waiting = shared.members.filter((m) => m.playing);
  const ready = waiting.filter((m) => m.ready).length;
  const finished = world.phase === "finished";

  const run = async (kind: string, action: () => Promise<DateView | null>) => {
    setBusy(kind);
    setFailure(null);
    try {
      onPlayed(await action());
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="fb-play-bar">
        {me?.ready ? (
          <Button variant="secondary" onClick={() => run("ready", async () => (await footballApi.ready(id, at, false)).played)} disabled={busy !== null}>
            <Check size={16} aria-hidden="true" /> {t("football.shared.notReady")}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => run("ready", async () => (await footballApi.ready(id, at, true)).played)} disabled={busy !== null || finished}>
            <Play size={16} aria-hidden="true" /> {busy === "ready" ? t("football.play.playing") : t("football.shared.ready")}
          </Button>
        )}
        {shared.isOwner && (
          <Button variant="secondary" onClick={() => run("now", async () => (await footballApi.playNow(id, at)).played)} disabled={busy !== null || finished}>
            {busy === "now" ? t("football.play.playing") : t("football.shared.playNow")}
          </Button>
        )}
        <Button variant="secondary" onClick={onMembers}>
          <Users size={16} aria-hidden="true" /> {t("football.shared.readyCount", { ready, count: waiting.length })}
        </Button>
      </div>
      {shared.schedule && (
        <p className="muted fb-shared-due">
          <Clock size={14} aria-hidden="true" /> {t("football.shared.due", { time: new Date(shared.schedule.due).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" }) })}
        </p>
      )}
      {failure && <MessageBox tone="error" title={t("football.play.failed")}>{failure}</MessageBox>}
    </>
  );
}

/** After a shared date: the member's own match is waiting to be watched. */
export function watchPlayed(id: string, played: DateView) {
  if (!played.fixture) return false;
  tellFrom.set(played.fixture.id, 0);
  navigate(footballHref(id, "match", played.fixture.id));
  return true;
}

/** Who is in the world: members, invitations, the schedule; inviting is the
 *  owner's, and so is the schedule. A member can leave. */
export function MembersDialog({ id, overview, onClose, onChanged }: { id: string; overview: Overview; onClose: () => void; onChanged: (left?: boolean) => void }) {
  const { t } = useTranslation();
  const name = useClubName();
  const world = overview.world;
  const shared = world.shared;
  const isOwner = shared ? shared.isOwner : true;
  const clubs = new Map(overview.clubs.map((c) => [c.id, c]));
  const [family, setFamily] = useState<Member[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [time, setTime] = useState(shared?.schedule?.at ?? "20:00");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!isOwner) return;
    fetchMembers().then(setFamily, (err: Error) => setFailure(err.message));
  }, [isOwner]);

  const inWorld = new Set([...(shared?.members ?? []).map((m) => m.id), ...(shared?.invited ?? []).map((m) => m.id), shared?.owner.id ?? ""]);
  const askable = (family ?? []).filter((m) => !m.guest && !inWorld.has(m.id) && m.id !== world.me);

  const run = async (kind: string, action: () => Promise<unknown>, after?: () => void) => {
    setBusy(kind);
    setFailure(null);
    try {
      await action();
      if (after) after();
      else onChanged();
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <Dialog wide title={t("football.shared.membersTitle")} lead={shared ? t("football.shared.membersLead") : t("football.shared.shareLead")} onClose={onClose} closeLabel={t("football.shared.close")} busy={busy !== null} footer={<Button variant="secondary" onClick={onClose}>{t("football.shared.close")}</Button>}>
      {failure && <MessageBox tone="error" title={t("football.shared.failed")}>{failure}</MessageBox>}
      {shared && (
        <ul className="fb-members">
          {shared.members.map((m) => {
            const club = m.club === null ? null : clubs.get(m.club);
            return (
              <li key={m.id}>
                <span>
                  <strong>{m.name}</strong>
                  {m.id === shared.owner.id && <span className="fb-member-tag">{t("football.shared.owner")}</span>}
                  <span className="muted"> · {club ? name(club.name) : m.observer ? t("football.observer.short") : t("football.shared.choosing")}</span>
                </span>
                <span className="fb-member-state">
                  {m.playing ? (m.ready ? <><Check size={14} aria-hidden="true" /> {t("football.shared.isReady")}</> : t("football.shared.notYet")) : ""}
                  {isOwner && m.id !== shared.owner.id && (
                    <Button variant="text" onClick={() => run(`remove:${m.id}`, () => footballApi.removeMember(id, m.id))} disabled={busy !== null}>{t("football.shared.remove")}</Button>
                  )}
                </span>
              </li>
            );
          })}
          {shared.invited.map((m) => (
            <li key={m.id}>
              <span><strong>{m.name}</strong><span className="muted"> · {t("football.shared.invited")}</span></span>
              {isOwner && <Button variant="text" onClick={() => run(`remove:${m.id}`, () => footballApi.removeMember(id, m.id))} disabled={busy !== null}>{t("football.shared.withdraw")}</Button>}
            </li>
          ))}
        </ul>
      )}
      {isOwner && (
        <section className="fb-members-invite">
          <h3>{t("football.shared.invite")}</h3>
          {family === null ? (
            <p className="muted">{t("app.loading")}</p>
          ) : askable.length === 0 ? (
            <p className="muted">{t("football.shared.nobodyToAsk")}</p>
          ) : (
            <>
              <div className="fb-members-pick">
                {askable.map((m) => (
                  <label key={m.id} className="fb-check">
                    <input type="checkbox" checked={picked.has(m.id)} onChange={(event) => {
                      const next = new Set(picked);
                      if (event.target.checked) next.add(m.id);
                      else next.delete(m.id);
                      setPicked(next);
                    }} /> {m.name}
                  </label>
                ))}
              </div>
              <Button variant="primary" onClick={() => run("invite", () => footballApi.invite(id, [...picked]), () => {
                setPicked(new Set());
                onChanged();
              })} disabled={busy !== null || picked.size === 0}>
                <UserPlus size={14} aria-hidden="true" /> {busy === "invite" ? t("football.shared.inviting") : picked.size ? t("football.shared.inviteButton", { count: picked.size }) : t("football.shared.invite")}
              </Button>
            </>
          )}
        </section>
      )}
      {isOwner && shared && (
        <section className="fb-members-invite">
          <h3>{t("football.shared.schedule")}</h3>
          <p className="muted">{shared.schedule ? t("football.shared.scheduleOn", { time: shared.schedule.at, zone: shared.schedule.timeZone }) : t("football.shared.scheduleOff")}</p>
          <div className="fb-members-schedule">
            <label>
              {t("football.shared.scheduleAt")} <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </label>
            <Button variant="secondary" onClick={() => run("schedule", () => footballApi.schedule(id, time, zone))} disabled={busy !== null || !/^\d\d:\d\d$/.test(time)}>
              {t("football.shared.scheduleSet")}
            </Button>
            {shared.schedule && (
              <Button variant="text" onClick={() => run("schedule", () => footballApi.schedule(id, null, zone))} disabled={busy !== null}>
                {t("football.shared.scheduleOffButton")}
              </Button>
            )}
          </div>
        </section>
      )}
      {shared && !isOwner && (
        <section className="fb-members-invite">
          <Button variant="danger" onClick={() => setLeaving(true)} disabled={busy !== null}>{t("football.shared.leave")}</Button>
        </section>
      )}
      {leaving && shared && (
        <Dialog
          title={t("football.shared.leaveTitle")}
          danger
          confirmLabel={t("football.shared.leave")}
          cancelLabel={t("football.cancel")}
          busy={busy !== null}
          onClose={() => setLeaving(false)}
          onConfirm={() => run("leave", () => footballApi.removeMember(id, shared.me), () => onChanged(true))}
        >
          <p>{t("football.shared.leaveBody")}</p>
        </Dialog>
      )}
    </Dialog>
  );
}
