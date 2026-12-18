import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight, Building2, Images, Library, CalendarDays, ChevronLeft, Dumbbell, Eye, FastForward, House, Landmark, Play, Plus, Shield, Target, Trash2, Trophy, Users } from "lucide-react";
import { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { FOOTBALL_SECTIONS, follow, footballHref, navigate, type FootballSection } from "../../router";
import { footballApi, type Offer, type Overview, type WorldMeta } from "./api";
import { Crest, PictureWorld, money, useClubName, useTierName } from "./parts";
import { ClubSection, CompetitionsSection, FinancesSection, FixturesSection, SquadSection, TacticsSection } from "./sections";
import { MatchPage, tellFrom } from "./MatchPage";
import { TransfersSection } from "./transfers";
import { BoardSection } from "./board";
import { TrainingSection } from "./training";
import { GroundSection } from "./ground";
import { Stadium } from "./Stadium";
import { RosterButton } from "./roster";
import { LibraryPage } from "./library";
import { PicturesDialog } from "./pictures";
import { Invitations, MembersDialog, SharedPlayBar, useSharedPoll } from "./shared";
import type { DateView } from "./api";

// Football Dynasty (docs/football-plan.md): the member's worlds, and inside one
// the club's pages under a row of tabs, with Play on every page. The server
// owns the world; each page asks it for what it shows.

export function FootballPage({ world, section, fixture }: { world: string | null; section: FootballSection; fixture: number | null }) {
  if (!world) return section === "library" ? <LibraryPage /> : <WorldsPage />;
  return (
    <PictureWorld.Provider value={world}>
      <WorldPage id={world} section={section} fixture={fixture} />
    </PictureWorld.Provider>
  );
}

/** Asks the server again whenever `key` changes (a world, a section, a date
 *  played), and on reload(). */
function useLoad<T>(load: () => Promise<T>, key: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState(0);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  const stamp = JSON.stringify(key);
  useEffect(() => {
    let live = true;
    latest.current().then(
      (value) => {
        if (!live) return;
        setData(value);
        setError(null);
      },
      (err: Error) => {
        if (live) setError(err.message);
      }
    );
    return () => {
      live = false;
    };
  }, [stamp, asked]);
  const reload = useCallback(() => setAsked((n) => n + 1), []);
  return { data, error, reload, setData };
}

export { useLoad };

// ── The member's worlds ──────────────────────────────────────────────────

function WorldsPage() {
  const { t } = useTranslation();
  const name = useClubName();
  const tierName = useTierName();
  const { data, error, reload } = useLoad(() => footballApi.worlds(), []);
  const worlds = data?.worlds;
  const [offers, setOffers] = useState<{ id: string; offers: Offer[]; dismissed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<WorldMeta | null>(null);

  const sharedNote = (world: WorldMeta) =>
    world.shared ? ` · ${world.shared.isOwner ? t("football.shared.memberCount", { count: world.shared.members.length }) : t("football.shared.ownersWorld", { name: world.shared.owner.name })}` : "";

  const create = async () => {
    setBusy(true);
    setFailure(null);
    try {
      setOffers({ ...(await footballApi.create()), dismissed: false });
      reload();
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const chooseFor = async (world: WorldMeta) => {
    try {
      setOffers({ id: world.id, offers: await footballApi.offers(world.id), dismissed: world.dismissed });
    } catch (err) {
      setFailure((err as Error).message);
    }
  };

  return (
    <section className="fb-page">
      <header className="page-head fb-head fb-lobby-hero">
        <Stadium />
        <div className="fb-head-row">
          <div>
            <span className="fb-eyebrow">{t("football.visual.career")}</span>
            <h1>{t("games.football.name")}</h1>
            <p className="muted">{t("football.worlds.lead")}</p>
          </div>
          <div className="fb-head-actions">
            <Button variant="secondary" onClick={() => navigate(footballHref(undefined, "library"))}>
              <Library size={16} aria-hidden="true" /> {t("football.library.button")}
            </Button>
            <RosterButton disabled={busy} onMade={(made) => {
              setOffers({ ...made, dismissed: false });
              reload();
            }} />
            <Button variant="primary" onClick={create} disabled={busy}>
              <Plus size={16} aria-hidden="true" /> {busy ? t("football.worlds.creating") : t("football.worlds.create")}
            </Button>
          </div>
        </div>
      </header>
      {(error || failure) && <MessageBox tone="error" title={t("football.worlds.failed")}>{error ?? failure}</MessageBox>}
      {data && <Invitations invitations={data.invitations} onAnswered={reload} />}
      {worlds && worlds.length === 0 && !data?.invitations.length && <MessageBox tone="info" title={t("football.worlds.emptyTitle")}>{t("football.worlds.emptyBody")}</MessageBox>}
      <ul className="fb-worlds">
        {worlds?.map((world) => (
          <li key={world.id} className="fb-world">
            {world.observer ? (
              <a className="fb-world-main" href={footballHref(world.id)} onClick={(event) => follow(event, footballHref(world.id))}>
                <span className="fb-observer-mark" aria-hidden="true"><Eye size={20} /></span>
                <span>
                  <strong>{t("football.observer.title")}</strong>
                  <span className="muted">{t("football.season", { season: world.season })} · {t("football.observer.short")}{world.roster?.name ? ` · ${world.roster.name}` : ""}{sharedNote(world)}</span>
                </span>
              </a>
            ) : world.club ? (
              <a className="fb-world-main" href={footballHref(world.id)} onClick={(event) => follow(event, footballHref(world.id))}>
                <Crest crest={world.club.crest} size={36} />
                <span>
                  <strong>{name(world.club.name)}</strong>
                  <span className="muted">
                    {t("football.season", { season: world.season })} · {tierName(world.club.tier)}
                    {world.position ? ` · ${t("football.place", { place: world.position })}` : ""}
                    {world.roster?.name ? ` · ${world.roster.name}` : ""}
                    {sharedNote(world)}
                  </span>
                </span>
              </a>
            ) : (
              <div className="fb-world-main">
                <span>
                  <strong>{world.dismissed ? t("football.worlds.outOfWork") : t("football.worlds.noClub")}{world.roster?.name ? ` · ${world.roster.name}` : ""}</strong>
                  <span className="muted">{world.dismissed ? t("football.worlds.outOfWorkLead", { season: world.season }) : t("football.worlds.noClubLead")}</span>
                </span>
                <span className="fb-world-actions">
                  {!world.dismissed && (
                    <Button variant="secondary" onClick={async () => {
                      try {
                        await footballApi.observe(world.id);
                        navigate(footballHref(world.id));
                      } catch (err) {
                        setFailure((err as Error).message);
                      }
                    }}>
                      <Eye size={14} aria-hidden="true" /> {t("football.observer.watch")}
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => chooseFor(world)}>{world.dismissed ? t("football.worlds.jobOffers") : t("football.worlds.chooseClub")}</Button>
                </span>
              </div>
            )}
            {(!world.shared || world.shared.isOwner) && (
              <Button variant="icon" aria-label={t("football.worlds.delete")} title={t("football.worlds.delete")} onClick={() => setDeleting(world)}>
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {offers && <OffersDialog worldId={offers.id} offers={offers.offers} dismissed={offers.dismissed} onClose={() => setOffers(null)} />}
      {deleting && (
        <Dialog
          title={t("football.worlds.deleteTitle", { name: deleting.club ? name(deleting.club.name) : deleting.observer ? t("football.observer.title") : t("football.worlds.noClub") })}
          danger
          confirmLabel={t("football.worlds.deleteConfirm")}
          cancelLabel={t("football.cancel")}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await footballApi.remove(deleting.id);
            setDeleting(null);
            reload();
          }}
        >
          <p>{t("football.worlds.deleteBody")}</p>
        </Dialog>
      )}
    </section>
  );
}

export function OffersDialog({ worldId, offers, dismissed, onClose, onTaken }: { worldId: string; offers: Offer[]; dismissed: boolean; onClose: () => void; onTaken?: () => void }) {
  const tierName = useTierName();
  const { t } = useTranslation();
  const name = useClubName();
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const take = async () => {
    if (picked === null) return;
    setBusy(true);
    try {
      await footballApi.choose(worldId, picked);
      // Already on the world's page (out of work): load it again; else go there.
      if (onTaken) onTaken();
      else navigate(footballHref(worldId));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      wide
      title={dismissed ? t("football.offers.jobsTitle") : t("football.offers.title")}
      lead={dismissed ? t("football.offers.jobsLead") : t("football.offers.lead")}
      onClose={onClose}
      busy={busy}
      confirmLabel={busy ? t("football.offers.taking") : t("football.offers.take")}
      cancelLabel={t("football.offers.later")}
      onConfirm={picked === null ? undefined : take}
    >
      {error && <MessageBox tone="error" title={t("football.offers.failed")}>{error}</MessageBox>}
      <div className="fb-offers" role="radiogroup" aria-label={t("football.offers.title")}>
        {offers.map((offer) => (
          <Button key={offer.id} variant="bare" className={`fb-offer${picked === offer.id ? " is-selected" : ""}`} role="radio" aria-checked={picked === offer.id} onClick={() => setPicked(offer.id)}>
            <Crest crest={offer.crest} size={40} />
            <span className="fb-offer-text">
              <strong>{name(offer.name)}</strong>
              <span className="muted">{dismissed ? `${tierName(offer.tier)} · ` : ""}{name(offer.ground.name)} · {t("football.offers.capacity", { count: offer.ground.capacity })}</span>
              <span className="fb-offer-facts">
                <span>{t("football.offers.strength", { level: offer.strength.toFixed(1) })}</span>
                <span>{t("football.offers.cash", { cash: money(offer.cash) })}</span>
                <span>{t("football.offers.squad", { count: offer.squad })}</span>
              </span>
            </span>
          </Button>
        ))}
      </div>
    </Dialog>
  );
}

// ── One world ────────────────────────────────────────────────────────────

const SECTION_KEYS = {
  club: "football.sections.club",
  squad: "football.sections.squad",
  tactics: "football.sections.tactics",
  training: "football.sections.training",
  transfers: "football.sections.transfers",
  fixtures: "football.sections.fixtures",
  competitions: "football.sections.competitions",
  finances: "football.sections.finances",
  ground: "football.sections.ground",
  board: "football.sections.board"
} as const;

const SECTION_ICONS = { club: House, squad: Users, tactics: Target, training: Dumbbell, transfers: ArrowLeftRight, fixtures: CalendarDays, competitions: Trophy, finances: Landmark, ground: Building2, board: Shield };

function WorldPage({ id, section, fixture }: { id: string; section: FootballSection; fixture: number | null }) {
  const { t } = useTranslation();
  const name = useClubName();
  const tierName = useTierName();
  const dateLabel = useDateLabel();
  /** Bumped after every date played, so each page asks again. */
  const [version, setVersion] = useState(0);
  const { data: overview, error, setData } = useLoad(() => footballApi.overview(id), [id, version]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [members, setMembers] = useState(false);
  const [pictures, setPictures] = useState(false);
  const [watch, setWatch] = useState<number | null>(null);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useSharedPoll(id, overview, setData, refresh, (fresh, before) => {
    // The member's match on the date just played, if they had one.
    const mine = fresh.club ? fresh.recent.find((f) => f.season === before.season && f.date === before.date) : undefined;
    if (mine?.score && fresh.club) {
      const home = mine.home === fresh.club.id;
      const [ours, theirs] = home ? mine.score : [mine.score[1], mine.score[0]];
      setNotice(t(ours > theirs ? "football.play.won" : ours < theirs ? "football.play.lost" : "football.play.drew", { score: `${ours}–${theirs}` }));
      setWatch(mine.id);
    } else {
      setNotice(t("football.shared.played"));
      setWatch(null);
    }
  });
  const membersDialog = members && overview && (
    <MembersDialog id={id} overview={overview} onClose={() => setMembers(false)} onChanged={(left) => {
      if (left) navigate(footballHref());
      else refresh();
    }} />
  );
  /** A shared date played: what became of the member's match, to watch. */
  const sharedPlayed = (result: DateView | null, clubId: number | null) => {
    setNotice(null);
    if (result?.fixture?.score && clubId !== null) {
      const home = result.fixture.home === clubId;
      const [ours, theirs] = home ? result.fixture.score : [result.fixture.score[1], result.fixture.score[0]];
      setNotice(t(ours > theirs ? "football.play.won" : ours < theirs ? "football.play.lost" : "football.play.drew", { score: `${ours}–${theirs}` }));
      setWatch(result.fixture.id);
    } else if (result?.record) {
      setNotice(t("football.play.seasonOver", { season: result.record.season }));
    }
    refresh();
  };

  if (error) {
    return (
      <section className="fb-page">
        <MessageBox tone="error" title={t("football.world.failed")}>{error}</MessageBox>
        <a className="text-link" href={footballHref()} onClick={(event) => follow(event, footballHref())}><ChevronLeft size={14} aria-hidden="true" /> {t("football.world.allWorlds")}</a>
      </section>
    );
  }
  if (!overview) return <p className="app-status muted">{t("app.loading")}</p>;
  const club = overview.club;
  const world = overview.world;
  if (!club && world.observer) {
    return (
      <>
        <ObserverPage id={id} section={section} fixture={fixture} overview={overview} version={version} refresh={refresh} setData={setData} onMembers={() => setMembers(true)} />
        {membersDialog}
      </>
    );
  }
  if (!club) {
    return (
      <section className="fb-page">
        {world.dismissed ? (
          <DismissedNotice worldId={id} season={world.season} onTaken={refresh} />
        ) : (
          <MessageBox tone="info" title={t("football.worlds.noClub")}>{t("football.worlds.noClubLead")}</MessageBox>
        )}
        <a className="text-link" href={footballHref()} onClick={(event) => follow(event, footballHref())}><ChevronLeft size={14} aria-hidden="true" /> {t("football.world.allWorlds")}</a>
      </section>
    );
  }

  const at = { season: world.season, date: world.date };
  const plays = overview.next?.today ?? false;

  const play = async (watch: boolean) => {
    setBusy("play");
    setFailure(null);
    setNotice(null);
    // No match of ours today: on to the day before the next one, in one go.
    const ahead = overview.next && !plays && overview.next.season === world.season && overview.next.date > world.date + 1 ? overview.next.date - 1 : null;
    if (ahead !== null) {
      try {
        const result = await footballApi.playTo(id, at, ahead);
        setData(result.overview);
        setNotice(t(result.stop === "injury" ? "football.play.stoppedInjury" : "football.play.played", { count: result.played }));
        refresh();
      } catch (err) {
        setFailure((err as Error).message);
        refresh();
      } finally {
        setBusy(null);
      }
      return;
    }
    try {
      const result = await footballApi.play(id, at, watch);
      if (result.paused) {
        tellFrom.set(result.paused, 0);
        navigate(footballHref(id, "match", result.paused));
      } else if (result.fixture?.score) {
        const home = result.fixture.home === club.id;
        const [ours, theirs] = home ? result.fixture.score : [result.fixture.score[1], result.fixture.score[0]];
        setNotice(t(ours > theirs ? "football.play.won" : ours < theirs ? "football.play.lost" : "football.play.drew", { score: `${ours}–${theirs}` }));
      } else if (result.record) {
        setNotice(t("football.play.seasonOver", { season: result.record.season }));
      }
      refresh();
    } catch (err) {
      setFailure((err as Error).message);
      refresh();
    } finally {
      setBusy(null);
    }
  };

  const playTo = async () => {
    setBusy("playTo");
    setFailure(null);
    setNotice(null);
    try {
      const result = await footballApi.playTo(id, at, "season");
      setData(result.overview);
      setNotice(t(result.stop === "injury" ? "football.play.stoppedInjury" : "football.play.played", { count: result.played }));
      refresh();
    } catch (err) {
      setFailure((err as Error).message);
      refresh();
    } finally {
      setBusy(null);
    }
  };

  const paused = world.paused;
  const finished = world.phase === "finished";

  return (
    <section className="fb-page fb-career">
      <header className="fb-world-head">
        <a className="text-link" href={footballHref()} onClick={(event) => follow(event, footballHref())}><ChevronLeft size={14} aria-hidden="true" /> {t("football.world.allWorlds")}</a>
        <div className="fb-world-title">
          <Crest crest={club.crest} size={64} />
          <div>
            <span className="fb-eyebrow">{t("games.football.name")}</span>
            <h1>{name(club.name)}</h1>
            <p className="muted">
              {tierName(club.tier)} · {t("football.season", { season: world.season })} · {dateLabel(world)}{world.roster?.name ? ` · ${world.roster.name}` : ""}
            </p>
          </div>
        </div>
        {world.shared && !paused ? (
          <SharedPlayBar id={id} overview={overview} onPlayed={(result) => sharedPlayed(result, club.id)} onMembers={() => setMembers(true)} />
        ) : (
        <div className="fb-play-bar" hidden={paused !== null && section === "match"}>
          {paused ? (
            <Button variant="primary" onClick={() => navigate(footballHref(id, "match", paused))}>
              <Play size={16} aria-hidden="true" /> {world.pausedSecond ? t("football.play.toMatch") : t("football.play.toHalfTime")}
            </Button>
          ) : (
            <>
              <Button variant="primary" onClick={() => play(plays)} disabled={busy !== null || finished}>
                <Play size={16} aria-hidden="true" /> {busy === "play" ? t("football.play.playing") : plays ? t("football.play.playMatch") : t("football.play.next")}
              </Button>
              {plays && (
                <Button variant="secondary" onClick={() => play(false)} disabled={busy !== null}>
                  {t("football.play.result")}
                </Button>
              )}
              <Button variant="secondary" onClick={playTo} disabled={busy !== null || finished}>
                <FastForward size={16} aria-hidden="true" /> {busy === "playTo" ? t("football.play.playing") : t("football.play.toSeasonEnd")}
              </Button>
              <Button variant="secondary" onClick={() => setMembers(true)} disabled={busy !== null}>
                <Users size={16} aria-hidden="true" /> {t("football.shared.share")}
              </Button>
              {(!world.shared || world.shared.isOwner) && (
                <Button variant="secondary" onClick={() => setPictures(true)} disabled={busy !== null}>
                  <Images size={16} aria-hidden="true" /> {t("football.pictures.button")}
                </Button>
              )}
            </>
          )}
        </div>
        )}
      </header>
      {pictures && <PicturesDialog worldId={id} clubId={club.id} onClose={() => setPictures(false)} onChanged={refresh} />}
      {notice && (
        <MessageBox tone="success" title={notice}>
          {watch !== null && world.shared && (
            <Button variant="secondary" onClick={() => {
              tellFrom.set(watch, 0);
              setNotice(null);
              navigate(footballHref(id, "match", watch));
            }}>
              <Play size={14} aria-hidden="true" /> {t("football.shared.watch")}
            </Button>
          )}
        </MessageBox>
      )}
      {world.jobOffers > 0 && section !== "board" && (
        <MessageBox tone="info" title={t("football.board.offersWaiting", { count: world.jobOffers })}>
          <a className="text-link" href={footballHref(id, "board")} onClick={(event) => follow(event, footballHref(id, "board"))}>{t("football.board.seeOffers")}</a>
        </MessageBox>
      )}
      {failure && <MessageBox tone="error" title={t("football.play.failed")}>{failure}</MessageBox>}
      <div className="fb-workspace">
        <nav className="fb-tabs" aria-label={t("football.sections.label")}>
          <span className="fb-nav-label">{t("football.visual.career")}</span>
          {FOOTBALL_SECTIONS.map((key) => {
            const Icon = SECTION_ICONS[key];
            return <a key={key} aria-current={section === key ? "page" : undefined} className={`fb-tab${section === key ? " is-selected" : ""}`} href={footballHref(id, key)} onClick={(event) => follow(event, footballHref(id, key))}>
              <Icon size={18} aria-hidden="true" /> {t(SECTION_KEYS[key])}
            </a>;
          })}
        </nav>
      <div className="fb-body">
        {section === "club" && <ClubSection worldId={id} overview={overview} />}
        {section === "squad" && <SquadSection worldId={id} version={version} />}
        {section === "tactics" && <TacticsSection worldId={id} version={version} />}
        {section === "fixtures" && <FixturesSection worldId={id} version={version} clubId={club.id} />}
        {section === "competitions" && <CompetitionsSection worldId={id} version={version} clubId={club.id} />}
        {section === "transfers" && <TransfersSection worldId={id} version={version} onChanged={refresh} />}
        {section === "finances" && <FinancesSection worldId={id} version={version} />}
        {section === "ground" && <GroundSection worldId={id} version={version} onChanged={refresh} />}
        {section === "training" && <TrainingSection worldId={id} version={version} onChanged={refresh} />}
        {section === "board" && <BoardSection worldId={id} version={version} onChanged={refresh} />}
        {section === "match" && fixture !== null && <MatchPage worldId={id} fixture={fixture} at={at} clubId={club.id} onPlayed={refresh} />}
      </div>
      </div>
      {membersDialog}
    </section>
  );
}

/** Observer mode: the world plays on without a club of the member's; each
 *  date's match of the day can be watched (docs/football-plan.md › Observer mode). */
const OBSERVER_SECTIONS = ["competitions", "fixtures"] as const;

function ObserverPage({ id, section, fixture, overview, version, refresh, setData, onMembers }: {
  id: string;
  section: FootballSection;
  fixture: number | null;
  overview: Overview;
  version: number;
  refresh: () => void;
  setData: (value: Overview) => void;
  onMembers: () => void;
}) {
  const { t } = useTranslation();
  const name = useClubName();
  const dateLabel = useDateLabel();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const world = overview.world;
  const at = { season: world.season, date: world.date };
  const next = overview.next;
  const today = next?.today ? next : null;
  const finished = world.phase === "finished";
  const clubs = new Map(overview.clubs.map((c) => [c.id, c]));

  const run = async (kind: string, action: () => Promise<void>) => {
    setBusy(kind);
    setFailure(null);
    try {
      await action();
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(null);
      refresh();
    }
  };
  const play = (watch: boolean) => run(watch ? "watch" : "play", async () => {
    const result = await footballApi.play(id, at, false);
    if (watch && result.featured) {
      tellFrom.set(result.featured, 0);
      navigate(footballHref(id, "match", result.featured));
    }
  });
  const playTo = () => run("playTo", async () => {
    const result = await footballApi.playTo(id, at, "season");
    setData(result.overview);
  });
  const shown = section === "fixtures" || section === "match" ? section : "competitions";

  return (
    <section className="fb-page fb-career">
      <header className="fb-world-head">
        <a className="text-link" href={footballHref()} onClick={(event) => follow(event, footballHref())}><ChevronLeft size={14} aria-hidden="true" /> {t("football.world.allWorlds")}</a>
        <div className="fb-world-title">
          <span className="fb-observer-mark is-large" aria-hidden="true"><Eye size={32} /></span>
          <div>
            <span className="fb-eyebrow">{t("games.football.name")}</span>
            <h1>{t("football.observer.title")}</h1>
            <p className="muted">{t("football.season", { season: world.season })} · {dateLabel(world)}{world.roster?.name ? ` · ${world.roster.name}` : ""}</p>
            {today && (
              <p className="muted">
                {t("football.observer.today", { home: clubs.get(today.home) ? name(clubs.get(today.home)!.name) : "", away: clubs.get(today.away) ? name(clubs.get(today.away)!.name) : "" })}
              </p>
            )}
          </div>
        </div>
        {world.shared ? (
          <div className="fb-play-bar">
            <SharedPlayBar id={id} overview={overview} onPlayed={() => refresh()} onMembers={onMembers} />
            <Button variant="secondary" onClick={() => run("offers", async () => setOffers(await footballApi.offers(id)))} disabled={busy !== null}>
              {t("football.observer.takeClub")}
            </Button>
          </div>
        ) : (
        <div className="fb-play-bar">
          {today && (
            <Button variant="primary" onClick={() => play(true)} disabled={busy !== null}>
              <Play size={16} aria-hidden="true" /> {busy === "watch" ? t("football.play.playing") : t("football.observer.watchToday")}
            </Button>
          )}
          <Button variant={today ? "secondary" : "primary"} onClick={() => play(false)} disabled={busy !== null || finished}>
            {!today && <Play size={16} aria-hidden="true" />} {busy === "play" ? t("football.play.playing") : t("football.play.next")}
          </Button>
          <Button variant="secondary" onClick={playTo} disabled={busy !== null || finished}>
            <FastForward size={16} aria-hidden="true" /> {busy === "playTo" ? t("football.play.playing") : t("football.play.toSeasonEnd")}
          </Button>
          <Button variant="secondary" onClick={() => run("offers", async () => setOffers(await footballApi.offers(id)))} disabled={busy !== null}>
            {t("football.observer.takeClub")}
          </Button>
          <Button variant="secondary" onClick={onMembers} disabled={busy !== null}>
            <Users size={16} aria-hidden="true" /> {t("football.shared.share")}
          </Button>
        </div>
        )}
      </header>
      {failure && <MessageBox tone="error" title={t("football.play.failed")}>{failure}</MessageBox>}
      <div className="fb-workspace">
        <nav className="fb-tabs" aria-label={t("football.sections.label")}>
          <span className="fb-nav-label">{t("football.observer.short")}</span>
          {OBSERVER_SECTIONS.map((key) => {
            const Icon = SECTION_ICONS[key];
            return <a key={key} aria-current={shown === key ? "page" : undefined} className={`fb-tab${shown === key ? " is-selected" : ""}`} href={footballHref(id, key)} onClick={(event) => follow(event, footballHref(id, key))}>
              <Icon size={18} aria-hidden="true" /> {t(key === "fixtures" ? "football.observer.matches" : SECTION_KEYS[key])}
            </a>;
          })}
        </nav>
        <div className="fb-body">
          {shown === "competitions" && <CompetitionsSection worldId={id} version={version} clubId={-1} />}
          {shown === "fixtures" && <FixturesSection worldId={id} version={version} clubId={-1} />}
          {shown === "match" && fixture !== null && <MatchPage worldId={id} fixture={fixture} at={at} clubId={-1} onPlayed={refresh} />}
        </div>
      </div>
      {offers && <OffersDialog worldId={id} offers={offers} dismissed={false} onClose={() => setOffers(null)} onTaken={refresh} />}
    </section>
  );
}

/** Where the season stands: a league date, a playoff round, or the summer. */
export function useDateLabel() {
  const { t } = useTranslation();
  return (world: Pick<Overview["world"], "date" | "phase">): string => {
    if (world.phase === "finished") return t("football.dates.summer");
    const kind = Football.dateKind(world.date);
    if (kind.kind === "playoff") return t("football.dates.playoff", { round: kind.leg + 1 });
    if (kind.kind === "cup") return t("football.dates.cup", { cup: t(`football.cups.${kind.cup}`), round: t(`football.cups.rounds.${Football.CUP_ROUNDS[kind.cup][kind.round] as "r1"}`) });
    return t("football.dates.league", { date: kind.round + 1, total: Football.LEAGUE_DATES });
  };
}

/** Out of work: the board has let the member go, and other clubs are offering. */
function DismissedNotice({ worldId, season, onTaken }: { worldId: string; season: number; onTaken: () => void }) {
  const { t } = useTranslation();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <>
      <MessageBox tone="warning" title={t("football.worlds.outOfWork")}>
        <p>{t("football.worlds.outOfWorkLead", { season })}</p>
        <Button variant="primary" onClick={async () => {
          try {
            setOffers(await footballApi.offers(worldId));
          } catch (err) {
            setFailure((err as Error).message);
          }
        }}>{t("football.worlds.jobOffers")}</Button>
      </MessageBox>
      {failure && <MessageBox tone="error" title={t("football.offers.failed")}>{failure}</MessageBox>}
      {offers && <OffersDialog worldId={worldId} offers={offers} dismissed onClose={() => setOffers(null)} onTaken={onTaken} />}
    </>
  );
}
