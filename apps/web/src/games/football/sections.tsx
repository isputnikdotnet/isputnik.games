import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Ambulance, ArrowRight, ArrowLeftRight, Ban, CalendarDays, Landmark, Shield, Star, Trophy } from "lucide-react";
import { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { follow, footballHref } from "../../router";
import { footballApi, type Competitions, type FixtureView, type Lineup, type BoardStanding, type NewsItem, type Overview, type PlayerView, type SquadView } from "./api";
import { ClubLabel, LeagueTable, clubMap, levelText, money, useClubName, useCompetitionName, useNationName, useTierName, PlayerPhoto } from "./parts";
import { GroundPicture, Stadium } from "./Stadium";
import { useDateLabel, useLoad } from "./FootballPage";

// The pages inside a world: Club, Squad, Tactics, Fixtures, Competitions and
// Finances (docs/football-plan.md › Interface).

// ── Club ────────────────────────────────────────────────────────────────

export function ClubSection({ worldId, overview }: { worldId: string; overview: Overview }) {
  const { t } = useTranslation();
  const name = useClubName();
  const dateLabel = useDateLabel();
  const clubs = useMemo(() => clubMap(overview.clubs), [overview.clubs]);
  const club = overview.club!;
  const next = overview.next;
  const tierName = useTierName();
  const competitionName = useCompetitionName();
  const position = overview.table.findIndex((row) => row.club === club.id) + 1;
  return (
    <>
    <div className="fb-metrics">
      {[
        { icon: Landmark, label: t("football.money.cash"), value: money(club.cash), bad: club.cash < 0 },
        { icon: Trophy, label: t("football.visual.position"), value: position ? `#${position}` : "–" },
        { icon: ArrowLeftRight, label: t("football.money.transferBudget"), value: money(club.transferBudget) },
        { icon: Shield, label: t("football.sections.competitions"), value: tierName(club.tier) }
      ].map(({ icon: Icon, label, value, bad }) => <div className="fb-metric" key={label}>
        <Icon size={21} aria-hidden="true" /><div><span>{label}</span><strong className={bad ? "is-bad" : undefined}>{value}</strong></div>
      </div>)}
    </div>
    <div className="fb-grid fb-overview-grid">
      <article className="fb-card fb-match-preview">
        <h2><CalendarDays size={19} aria-hidden="true" />{t("football.club.next")}</h2>
        <div className="fb-ground-art">
          {next ? <GroundPicture stage={next.ground.stage} photo={next.ground.photo} /> : <Stadium />}
          <span>{next ? `${name(next.ground.name)} · ${competitionName(next)}` : name(club.ground.name)}</span>
        </div>
        {next ? (
          <div className="fb-next">
            <div className="fb-versus"><ClubLabel club={clubs.get(next.home)} size={46} /><span className="fb-vs">VS</span><ClubLabel club={clubs.get(next.away)} size={46} /></div>
            <p className="muted">{next.today ? t("football.club.today") : dateLabel({ date: next.date, phase: "season" })} · {next.home === club.id ? t("football.home") : t("football.away")}</p>
            <a className="fb-prepare" href={footballHref(worldId, "tactics")} onClick={(event) => follow(event, footballHref(worldId, "tactics"))}>{t("football.visual.prepare")}<ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        ) : (
          <p className="muted">{t("football.club.noNext")}</p>
        )}
        <h3>{t("football.club.recent")}</h3>
        {overview.recent.length === 0 && <p className="muted">{t("football.club.noRecent")}</p>}
        <ul className="fb-list">
          {overview.recent.map((f) => (
            <li key={f.id}>
              <a href={footballHref(worldId, "match", f.id)} onClick={(event) => follow(event, footballHref(worldId, "match", f.id))}>
                <FixtureLine fixture={f} clubs={clubs} mine={club.id} />
              </a>
            </li>
          ))}
        </ul>
      </article>
      <article className="fb-card fb-standings">
        <h2><Trophy size={19} aria-hidden="true" />{t("football.club.table")}</h2>
        <LeagueTable rows={overview.table} clubs={clubs} mine={club.id} tier={club.tier} compact />
      </article>
      <article className="fb-card">
        <h2>{t("football.board.objective")}</h2>
        <Objective standing={club.board} />
        <a className="text-link" href={footballHref(worldId, "board")} onClick={(event) => follow(event, footballHref(worldId, "board"))}>{t("football.board.open")}</a>
      </article>
      <article className="fb-card">
        <h2>{t("football.club.money")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.money.cash")}</dt>
          <dd className={club.cash < 0 ? "is-bad" : ""}>{money(club.cash)}</dd>
          <dt>{t("football.money.wages")}</dt>
          <dd className={club.wages > club.wageBudget ? "is-bad" : ""}>{t("football.money.perWeek", { amount: money(club.wages) })} / {money(club.wageBudget)}</dd>
          <dt>{t("football.money.transferBudget")}</dt>
          <dd>{money(club.transferBudget)}</dd>
          {club.boardLoan > 0 && (
            <>
              <dt>{t("football.money.boardLoan")}</dt>
              <dd className="is-bad">{money(club.boardLoan)}</dd>
            </>
          )}
        </dl>
        {club.transferBan && <MessageBox tone="warning" title={t("football.money.banTitle")}>{t("football.money.banBody")}</MessageBox>}
        <h3>{t("football.club.ground")}</h3>
        <p>{name(club.ground.name)} · {t("football.offers.capacity", { count: club.ground.capacity })}</p>
      </article>
      <article className="fb-card">
        <h2>{t("football.club.news")}</h2>
        {overview.news.length === 0 && <p className="muted">{t("football.club.noNews")}</p>}
        <ul className="fb-news">
          {overview.news.map((item, index) => (
            <li key={index}>
              <NewsLine item={item} clubs={clubs} />
            </li>
          ))}
        </ul>
      </article>
    </div>
    <div className="fb-career-path">
      <div><Trophy size={22} aria-hidden="true" /><strong>{t("football.visual.pyramid")}</strong></div>
      <ol>{[4, 3, 2, 1].map((tier) => <li key={tier} className={tier === club.tier ? "is-current" : undefined} aria-current={tier === club.tier ? "step" : undefined}><span>{tierName(tier)}</span>{tier === club.tier && <small>{t("football.visual.current")}</small>}</li>)}</ol>
    </div>
    </>
  );
}

export function NewsLine({ item, clubs }: { item: NewsItem; clubs: Map<number, Overview["clubs"][number]> }) {
  const { t } = useTranslation();
  const name = useClubName();
  const club = clubs.get(item.club);
  const clubName = club ? name(club.name) : "";
  const amount = item.amount !== undefined ? money(item.amount) : "";
  return (
    <span>
      <span className="muted">{t("football.season", { season: item.season })} · </span>
      {t(`football.news.${item.kind}`, {
        club: clubName, amount, count: item.amount ?? 0, player: item.playerName ?? "", other: item.otherName ? name(item.otherName) : "", manager: item.managerName ?? "",
        cup: item.cup ? t(`football.cups.${item.cup}`) : "", round: item.round ? t(`football.cups.rounds.${item.round as "r1"}`) : ""
      })}
    </span>
  );
}

export function FixtureLine({ fixture, clubs, mine }: { fixture: FixtureView; clubs: Map<number, Overview["clubs"][number]>; mine: number }) {
  const ours = fixture.home === mine ? 0 : 1;
  const result = fixture.score ? (fixture.score[ours] > fixture.score[1 - ours] ? "is-won" : fixture.score[ours] < fixture.score[1 - ours] ? "is-lost" : "is-drawn") : "";
  return (
    <span className={`fb-fixture ${result}`}>
      <span className="fb-fixture-home"><ClubLabel club={clubs.get(fixture.home)} size={18} /></span>
      <span className="fb-fixture-score">
        {fixture.score ? `${fixture.score[0]}–${fixture.score[1]}` : "v"}
        {fixture.shootout ? ` (${fixture.shootout[0]}–${fixture.shootout[1]})` : ""}
      </span>
      <span className="fb-fixture-away"><ClubLabel club={clubs.get(fixture.away)} size={18} /></span>
    </span>
  );
}

// ── Squad ───────────────────────────────────────────────────────────────

const GROUP_ORDER: Football.Position[] = ["GK", "CB", "FB", "DM", "CM", "WM", "AM", "W", "ST"];

export function SquadSection({ worldId, version }: { worldId: string; version: number }) {
  const { t } = useTranslation();
  const { data, error } = useLoad(() => footballApi.squad(worldId), [worldId, version]);
  const [open, setOpen] = useState<PlayerView | null>(null);
  if (error) return <MessageBox tone="error" title={t("football.squad.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const starting = new Set(data.lineup.eleven);
  const bench = new Set(data.lineup.bench);
  const players = [...data.players].sort((a, b) => GROUP_ORDER.indexOf(a.position) - GROUP_ORDER.indexOf(b.position) || b.level - a.level);
  // Shirt numbers come only from an imported roster.
  const shirts = players.some((p) => p.number !== null);
  return (
    <div className="fb-card fb-scroll">
      <table className="fb-table fb-squad">
        <thead>
          <tr>
            {shirts && <th className="num">{t("football.squad.number")}</th>}
            <th>{t("football.squad.pos")}</th>
            <th>{t("football.squad.name")}</th>
            <th className="num">{t("football.squad.age")}</th>
            <th className="num">{t("football.squad.level")}</th>
            <th className="num">{t("football.squad.fitness")}</th>
            <th className="num">{t("football.squad.morale")}</th>
            <th className="num">{t("football.squad.apps")}</th>
            <th className="num">{t("football.squad.goals")}</th>
            <th className="num">{t("football.squad.rating")}</th>
            <th className="num">{t("football.squad.wage")}</th>
            <th className="num">{t("football.squad.until")}</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id} className={starting.has(p.id) ? "is-starting" : bench.has(p.id) ? "is-bench" : ""}>
              {shirts && <td className="num muted">{p.number ?? ""}</td>}
              <td><span className={`fb-pos is-${p.position}`}>{t(`football.positions.${p.position}`)}</span></td>
              <td>
                <Button variant="text" className="fb-player-link" onClick={() => setOpen(p)}>
                  <PlayerPhoto worldId={worldId} player={p} size={24} />
                  {p.first} {p.last}
                </Button>
                {p.injury > 0 && <span className="fb-flag is-bad" title={t("football.squad.injured", { count: p.injury })}><Ambulance size={13} aria-label={t("football.squad.injured", { count: p.injury })} /></span>}
                {p.suspension > 0 && <span className="fb-flag is-bad" title={t("football.squad.suspended", { count: p.suspension })}><Ban size={13} aria-label={t("football.squad.suspended", { count: p.suspension })} /></span>}
              </td>
              <td className="num">{p.age}</td>
              <td className="num strong">{p.level.toFixed(1)}</td>
              <td className={`num${p.fitness < 75 ? " is-bad" : ""}`}>{p.fitness}</td>
              <td className="num">{p.morale}</td>
              <td className="num">{p.stats.apps}</td>
              <td className="num">{p.stats.goals}</td>
              <td className="num">{p.stats.rating?.toFixed(1) ?? "–"}</td>
              <td className="num">{money(p.contract.wage)}</td>
              <td className="num">{p.contract.until}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && <PlayerDialog worldId={worldId} player={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

const ATTR_GROUPS: { key: "physical" | "technical" | "mental" | "keeping"; attrs: Football.Attribute[] }[] = [
  { key: "physical", attrs: ["pace", "stamina", "strength"] },
  { key: "technical", attrs: ["passing", "crossing", "dribbling", "shooting", "tackling", "heading"] },
  { key: "mental", attrs: ["vision", "positioning", "composure", "workRate"] },
  { key: "keeping", attrs: ["goalkeeping"] }
];

export function PlayerDialog({ worldId, player, onClose, scout }: {
  worldId: string;
  player: PlayerView;
  onClose: () => void;
  /** For another club's player: a report to buy, while he is only a guess. */
  scout?: { cost: number; busy: boolean; onScout: () => void };
}) {
  const { t } = useTranslation();
  const ranges = player.ranges;
  const nationName = useNationName();
  const positions = Object.entries(player.positions).filter(([, v]) => v).map(([k]) => t(`football.positions.${k as Football.Position}`)).join(", ");
  return (
    <Dialog
      wide
      title={`${player.first} ${player.last}`}
      lead={`${t(`football.positions.${player.position}`)} · ${t("football.player.age", { count: player.age })} · ${nationName(player.nationality)}`}
      onClose={onClose}
      closeLabel={t("football.close")}
      busy={scout?.busy}
      footer={scout && ranges ? (
        <Button variant="primary" disabled={scout.busy} onClick={scout.onScout}>
          {scout.busy ? t("football.player.scouting") : t("football.player.scout", { cost: money(scout.cost) })}
        </Button>
      ) : undefined}
    >
      <div className="fb-player-photo">
        <PlayerPhoto worldId={worldId} player={player} size={120} />
      </div>
      {ranges && <MessageBox tone="info" title={t("football.player.guess")} />}
      <dl className="fb-facts">
        <dt>{t("football.squad.level")}</dt>
        <dd>{levelText(player)}</dd>
        <dt>{t("football.player.potential")}</dt>
        <dd>{player.potential[0].toFixed(1)}–{player.potential[1].toFixed(1)}</dd>
        <dt>{t("football.player.positions")}</dt>
        <dd>{positions}</dd>
        <dt>{t("football.player.foot")}</dt>
        <dd>{t(`football.player.feet.${player.foot as Football.Foot}`)}</dd>
        <dt>{t("football.player.contract")}</dt>
        <dd>{t("football.player.contractValue", { wage: money(player.contract.wage), season: player.contract.until })}</dd>
        <dt>{t("football.player.value")}</dt>
        <dd>{money(player.value)}</dd>
        <dt>{t("football.player.season")}</dt>
        <dd>{t("football.player.seasonValue", { apps: player.stats.apps, goals: player.stats.goals, assists: player.stats.assists })}</dd>
      </dl>
      <div className="fb-attrs">
        {ATTR_GROUPS.map((group) => (
          <section key={group.key}>
            <h3>{t(`football.attrGroups.${group.key}`)}</h3>
            {group.attrs.map((attr) => (
              <div key={attr} className="fb-attr">
                <span>{t(`football.attrs.${attr}`)}</span>
                {ranges ? (
                  <span className="fb-attr-bar is-range" aria-hidden="true">
                    <span style={{ marginInlineStart: `${((ranges[attr][0] - 1) / 20) * 100}%`, width: `${((ranges[attr][1] - ranges[attr][0] + 1) / 20) * 100}%` }} />
                  </span>
                ) : (
                  <span className="fb-attr-bar" aria-hidden="true"><span style={{ width: `${(player.attrs[attr] / 20) * 100}%` }} /></span>
                )}
                <strong>{ranges ? `${ranges[attr][0]}–${ranges[attr][1]}` : player.attrs[attr]}</strong>
              </div>
            ))}
          </section>
        ))}
      </div>
    </Dialog>
  );
}

// ── Tactics ─────────────────────────────────────────────────────────────

type Scale = 0 | 1 | 2;

export function TacticsSection({ worldId, version }: { worldId: string; version: number }) {
  const { t } = useTranslation();
  const { data, error, setData } = useLoad(() => footballApi.squad(worldId), [worldId, version]);
  const [tactics, setTactics] = useState<Football.Tactics | null>(null);
  const [lineup, setLineup] = useState<Lineup | null>(null);
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setTactics(data.tactics);
    setLineup(data.chosen ?? data.lineup);
    setOwn(data.chosen !== null);
  }, [data]);

  if (error) return <MessageBox tone="error" title={t("football.squad.failed")}>{error}</MessageBox>;
  if (!data || !tactics || !lineup) return <p className="muted">{t("app.loading")}</p>;

  const byId = new Map(data.players.map((p) => [p.id, p]));
  const slots = Football.FORMATION_SLOTS[tactics.formation];
  const fit = (p: PlayerView, position: Football.Position) => (p.positions[position] === 1 ? 2 : p.positions[position] === 2 ? 1 : 0);

  const save = async (next: { tactics: Football.Tactics; lineup: Lineup | null }) => {
    setBusy(true);
    setFailure(null);
    try {
      const answer: SquadView = await footballApi.setTactics(worldId, next.tactics, next.lineup);
      setData(answer);
      setSaved(t("football.tactics.saved"));
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const place = (slot: number, id: number) => {
    const eleven = [...lineup.eleven];
    const bench = lineup.bench.filter((b) => b !== id);
    const from = eleven.indexOf(id);
    if (from >= 0) eleven[from] = eleven[slot];
    eleven[slot] = id;
    setLineup({ eleven, bench });
    setOwn(true);
    setSaved(null);
  };

  const setBench = (index: number, id: number) => {
    const bench = [...lineup.bench];
    const other = bench.indexOf(id);
    if (other >= 0) bench[other] = bench[index];
    bench[index] = id;
    setLineup({ eleven: lineup.eleven, bench: bench.filter((b) => b && !lineup.eleven.includes(b)) });
    setOwn(true);
    setSaved(null);
  };

  const scale = (key: "tempo" | "width" | "pressing" | "line") => (
    <Choice<Scale>
      label={t(`football.tactics.${key}`)}
      value={tactics[key] as Scale}
      options={[0, 1, 2].map((value) => ({ value: value as Scale, label: t(`football.tactics.scale.${key}.${value as Scale}`) }))}
      onChange={(value) => {
        setTactics({ ...tactics, [key]: value });
        setSaved(null);
      }}
    />
  );

  return (
    <div className="fb-grid fb-tactics">
      <article className="fb-card">
        <h2>{t("football.tactics.plan")}</h2>
        <Choice<Football.Formation>
          label={t("football.tactics.formation")}
          value={tactics.formation}
          options={Football.FORMATIONS.map((f) => ({ value: f, label: f }))}
          onChange={(formation) => {
            setTactics({ ...tactics, formation });
            setSaved(null);
          }}
        />
        <Choice<Football.Tactics["mentality"]>
          label={t("football.tactics.mentality")}
          value={tactics.mentality}
          options={([-2, -1, 0, 1, 2] as const).map((value) => ({ value, label: t(`football.tactics.mentalities.${value + 2 as 0 | 1 | 2 | 3 | 4}`) }))}
          onChange={(mentality) => {
            setTactics({ ...tactics, mentality });
            setSaved(null);
          }}
        />
        {scale("tempo")}
        {scale("width")}
        {scale("pressing")}
        {scale("line")}
      </article>
      <article className="fb-card">
        <h2>{t("football.tactics.lineup")}</h2>
        <p className="muted">{own ? t("football.tactics.ownPick") : t("football.tactics.assistantPick")}</p>
        <div className="fb-pitch" aria-label={t("football.tactics.lineup")}>
          <svg className="fb-pitch-markings" viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth=".3">
              <path d="M2 2h64v101H2zM2 52.5h64M14 2v16h40V2M25 2v5h18V2M14 103V87h40v16M25 103v-5h18v5" />
              <circle cx="34" cy="52.5" r="9.15" />
              <path d="M27 18q7 7 14 0M27 87q7-7 14 0" />
            </g>
            <g fill="currentColor"><circle cx="34" cy="52.5" r=".5" /><circle cx="34" cy="12" r=".5" /><circle cx="34" cy="93" r=".5" /></g>
          </svg>
          {slots.map((slot, index) => {
            const id = lineup.eleven[index];
            const current = byId.get(id);
            return (
              <label key={index} className="fb-slot" style={{ left: `${6 + slot.across * 88}%`, bottom: `${2 + slot.depth * 110}%` }}>
                <span className="fb-slot-head">
                  {current && <PlayerPhoto worldId={worldId} player={current} size={22} />}
                  <span className="fb-slot-pos">{t(`football.positions.${slot.position}`)}</span>
                </span>
                <select value={id} onChange={(event) => place(index, Number(event.target.value))} className={current && fit(current, slot.position) === 0 ? "is-unfit" : ""}>
                  {[...data.players]
                    .sort((a, b) => fit(b, slot.position) - fit(a, slot.position) || b.level - a.level)
                    .map((p) => (
                      <option key={p.id} value={p.id} disabled={p.injury > 0 || p.suspension > 0}>
                        {p.last} · {p.level.toFixed(1)}{fit(p, slot.position) === 0 ? " ⚠" : ""}
                      </option>
                    ))}
                </select>
              </label>
            );
          })}
        </div>
        <h3>{t("football.tactics.bench")}</h3>
        <div className="fb-bench">
          {Array.from({ length: 7 }, (_, index) => (
            <select key={index} value={lineup.bench[index] ?? 0} aria-label={t("football.tactics.benchPlace", { place: index + 1 })} onChange={(event) => setBench(index, Number(event.target.value))}>
              <option value={0}>—</option>
              {data.players
                .filter((p) => !lineup.eleven.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id} disabled={p.injury > 0 || p.suspension > 0}>
                    {t(`football.positions.${p.position}`)} · {p.last} · {p.level.toFixed(1)}
                  </option>
                ))}
            </select>
          ))}
        </div>
      </article>
      <div className="fb-actions">
        {failure && <MessageBox tone="error" title={t("football.tactics.failed")}>{failure}</MessageBox>}
        {saved && <MessageBox tone="success" title={saved} />}
        <Button variant="secondary" disabled={busy} onClick={() => save({ tactics, lineup: null })}>{t("football.tactics.letAssistant")}</Button>
        <Button variant="primary" disabled={busy} onClick={() => save({ tactics, lineup: own ? lineup : null })}>{busy ? t("football.tactics.saving") : t("football.tactics.save")}</Button>
      </div>
    </div>
  );
}

// ── Fixtures ────────────────────────────────────────────────────────────

export function FixturesSection({ worldId, version, clubId }: { worldId: string; version: number; clubId: number }) {
  const { t } = useTranslation();
  const competitionName = useCompetitionName();
  const { data, error } = useLoad(() => footballApi.fixtures(worldId), [worldId, version]);
  if (error) return <MessageBox tone="error" title={t("football.fixtures.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const clubs = clubMap(data.clubs);
  return (
    <div className="fb-card">
      <ol className="fb-fixtures">
        {data.fixtures.map((f) => {
          const to = footballHref(worldId, "match", f.id);
          return (
            <li key={f.id} className={f.date === data.date && !f.score ? "is-next" : ""}>
              <span className="fb-fixture-date muted">{f.competition === "league" ? t("football.fixtures.date", { date: Football.leagueBefore(f.date) + 1 }) : competitionName(f)}</span>
              <span className="muted">{clubId < 0 ? "" : f.home === clubId ? t("football.homeShort") : t("football.awayShort")}</span>
              {f.score ? (
                <a href={to} onClick={(event) => follow(event, to)}><FixtureLine fixture={f} clubs={clubs} mine={clubId} /></a>
              ) : (
                <FixtureLine fixture={f} clubs={clubs} mine={clubId} />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Competitions ────────────────────────────────────────────────────────

export function CompetitionsSection({ worldId, version, clubId }: { worldId: string; version: number; clubId: number }) {
  const { t } = useTranslation();
  const tierName = useTierName();
  const name = useClubName();
  const { data, error } = useLoad(() => footballApi.competitions(worldId), [worldId, version]);
  const [tier, setTier] = useState<number | Football.Cup | null>(null);
  if (error) return <MessageBox tone="error" title={t("football.competitions.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const clubs = clubMap(data.clubs);
  // An observer starts at the top.
  const mineTier = clubs.get(clubId)?.tier ?? 1;
  const chosen = tier ?? mineTier;
  const tabs = (
    <div className="chip-row" role="tablist" aria-label={t("football.competitions.tiers")}>
      {[1, 2, 3, 4].map((each) => (
        <Button key={each} variant="chip" selected={chosen === each} onClick={() => setTier(each)}>{tierName(each)}</Button>
      ))}
      {Football.CUPS.map((cup) => (
        <Button key={cup} variant="chip" selected={chosen === cup} onClick={() => setTier(cup)}><Trophy size={13} aria-hidden="true" /> {t(`football.cups.${cup}`)}</Button>
      ))}
    </div>
  );
  if (typeof chosen === "string") {
    return (
      <div className="fb-competitions">
        {tabs}
        <CupView cup={chosen} fixtures={data.cups[chosen] ?? []} history={data.history} clubs={clubs} clubId={clubId} worldId={worldId} />
      </div>
    );
  }
  const shown = chosen;
  const playoffs = data.playoffs.filter((f) => f.tier === shown);
  return (
    <div className="fb-competitions">
      {tabs}
      <div className="fb-grid">
        <article className="fb-card fb-scroll">
          <h2>{tierName(shown)}</h2>
          <LeagueTable rows={data.tables[shown]} clubs={clubs} mine={clubId} tier={shown} />
        </article>
        <article className="fb-card">
          {playoffs.length > 0 && (
            <>
              <h2>{t("football.competitions.playoffs")}</h2>
              <ul className="fb-list">
                {playoffs.map((f) => (
                  <li key={f.id}><FixtureLine fixture={f} clubs={clubs} mine={clubId} /></li>
                ))}
              </ul>
            </>
          )}
          <h2>{t("football.competitions.history")}</h2>
          {data.history.length === 0 && <p className="muted">{t("football.competitions.noHistory")}</p>}
          <ul className="fb-list">
            {[...data.history].reverse().map((record) => {
              const champion = clubs.get(record.champions[shown]);
              return (
                <li key={record.season}>
                  <span className="muted">{t("football.season", { season: record.season })}</span>{" "}
                  <Star size={13} aria-hidden="true" /> {champion ? name(champion.name) : "–"}
                </li>
              );
            })}
          </ul>
        </article>
      </div>
    </div>
  );
}

/** Who went through a knockout tie: the aggregate with a first leg, then the shoot-out. */
function tieWinner(fixture: FixtureView, firstLeg?: FixtureView): number {
  const [h, a] = fixture.score!;
  const home = h + (firstLeg?.score ? firstLeg.score[1] : 0);
  const away = a + (firstLeg?.score ? firstLeg.score[0] : 0);
  if (home !== away) return home > away ? fixture.home : fixture.away;
  return fixture.shootout && fixture.shootout[0] > fixture.shootout[1] ? fixture.home : fixture.away;
}

/** A cup this season, round by round as drawn, and its past winners. */
function CupView({ cup, fixtures, history, clubs, clubId, worldId }: {
  cup: Football.Cup;
  fixtures: FixtureView[];
  history: Competitions["history"];
  clubs: ReturnType<typeof clubMap>;
  clubId: number;
  worldId: string;
}) {
  const { t } = useTranslation();
  const name = useClubName();
  const rounds = [...new Set(Football.CUP_ROUNDS[cup])];
  const ours = fixtures.filter((f) => f.home === clubId || f.away === clubId);
  const out = ours.some((f) => {
    if (!f.score || f.leg === 1) return false;
    const first = f.leg === 2 ? fixtures.find((g) => g.leg === 1 && g.home === f.away && g.away === f.home) : undefined;
    return tieWinner(f, first) !== clubId;
  });
  return (
    <div className="fb-grid">
      <article className="fb-card">
        <h2>{t(`football.cups.${cup}`)}</h2>
        {fixtures.length > 0 && <p className="muted">{out ? t("football.cups.weAreOut") : ours.length ? t("football.cups.weAreIn") : t("football.cups.notIn")}</p>}
        {[...rounds].reverse().map((round) => {
          const ties = fixtures.filter((f) => f.round === round);
          if (!ties.length) return null;
          return (
            <section key={round} className="fb-cup-round">
              <h3>{t(`football.cups.rounds.${round as "r1"}`)}</h3>
              <ul className="fb-list">
                {ties.map((f) => {
                  const to = footballHref(worldId, "match", f.id);
                  return (
                    <li key={f.id} className={f.home === clubId || f.away === clubId ? "is-mine" : undefined}>
                      {f.leg ? <span className="muted">{t("football.cups.leg", { leg: f.leg })} </span> : null}
                      {f.score ? <a href={to} onClick={(event) => follow(event, to)}><FixtureLine fixture={f} clubs={clubs} mine={clubId} /></a> : <FixtureLine fixture={f} clubs={clubs} mine={clubId} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {fixtures.length === 0 && <p className="muted">{t("football.cups.notDrawn")}</p>}
      </article>
      <article className="fb-card">
        <h2>{t("football.cups.winners")}</h2>
        {!history.some((r) => r.cups?.[cup]) && <p className="muted">{t("football.cups.noWinners")}</p>}
        <ul className="fb-list">
          {[...history].reverse().filter((r) => r.cups?.[cup]).map((record) => {
            const result = record.cups[cup]!;
            const winner = clubs.get(result.winner);
            const runnerUp = clubs.get(result.runnerUp);
            return (
              <li key={record.season}>
                <span className="muted">{t("football.season", { season: record.season })}</span>{" "}
                <Trophy size={13} aria-hidden="true" /> {winner ? name(winner.name) : "–"} <span className="muted">{t("football.cups.beat", { club: runnerUp ? name(runnerUp.name) : "–" })}</span>
              </li>
            );
          })}
        </ul>
      </article>
    </div>
  );
}

// ── Finances ────────────────────────────────────────────────────────────

const LEDGER_KINDS = ["tickets", "tv", "prize", "transferIn", "boardLoan", "wages", "upkeep", "transferOut", "release", "loanRepayment"] as const;

export function FinancesSection({ worldId, version }: { worldId: string; version: number }) {
  const { t } = useTranslation();
  const { data, error } = useLoad(() => footballApi.finances(worldId), [worldId, version]);
  if (error) return <MessageBox tone="error" title={t("football.money.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const seasons = [...new Set(data.byKind.map((row) => row.season))].sort((a, b) => b - a);
  const points = data.movements.reduce<{ x: number; y: number }[]>((list, row, index) => {
    const before = index === 0 ? data.opening : list[list.length - 1].y;
    list.push({ x: index, y: before + row.amount });
    return list;
  }, []);
  const lo = Math.min(0, data.opening, ...points.map((p) => p.y));
  const hi = Math.max(1, data.opening, ...points.map((p) => p.y));
  const path = points.map((p, i) => `${i ? "L" : "M"}${(p.x / Math.max(1, points.length - 1)) * 300},${100 - ((p.y - lo) / (hi - lo)) * 100}`).join(" ");
  const zero = 100 - ((0 - lo) / (hi - lo)) * 100;
  return (
    <div className="fb-grid">
      <article className="fb-card">
        <h2>{t("football.money.balance")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.money.cash")}</dt>
          <dd className={data.cash < 0 ? "is-bad" : ""}>{money(data.cash)}</dd>
          <dt>{t("football.money.wages")}</dt>
          <dd className={data.wages > data.wageBudget ? "is-bad" : ""}>{t("football.money.perWeek", { amount: money(data.wages) })} / {money(data.wageBudget)}</dd>
          <dt>{t("football.money.transferBudget")}</dt>
          <dd>{money(data.transferBudget)}</dd>
          <dt>{t("football.money.boardLoan")}</dt>
          <dd className={data.boardLoan > 0 ? "is-bad" : ""}>{money(data.boardLoan)}</dd>
        </dl>
        {points.length > 1 && (
          <svg className="fb-balance" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label={t("football.money.balanceChart")}>
            <line x1="0" x2="300" y1={zero} y2={zero} className="fb-balance-zero" />
            <path d={path} className="fb-balance-line" />
          </svg>
        )}
      </article>
      {seasons.map((season) => {
        const rows = data.byKind.filter((row) => row.season === season);
        const total = rows.reduce((sum, row) => sum + row.amount, 0);
        return (
          <article key={season} className="fb-card">
            <h2>{t("football.season", { season })}</h2>
            <table className="fb-table">
              <tbody>
                {LEDGER_KINDS.map((kind) => {
                  const row = rows.find((r) => r.kind === kind);
                  if (!row) return null;
                  return (
                    <tr key={kind}>
                      <td>{t(`football.ledger.${kind}`)}</td>
                      <td className={`num${row.amount < 0 ? " is-bad" : ""}`}>{money(row.amount)}</td>
                    </tr>
                  );
                })}
                <tr className="strong">
                  <td>{t("football.ledger.total")}</td>
                  <td className={`num${total < 0 ? " is-bad" : ""}`}>{money(total)}</td>
                </tr>
              </tbody>
            </table>
          </article>
        );
      })}
    </div>
  );
}

/** The board's objective, where the club stands against it, and any warning. */
export function Objective({ standing }: { standing: BoardStanding }) {
  const { t } = useTranslation();
  const { objective, position, outlook, warnings, played } = standing;
  return (
    <div className="fb-objective">
      <p className="fb-objective-kind">
        <strong>{t(`football.board.kinds.${objective.kind}`)}</strong>
        {objective.kind !== "title" && <span className="muted"> · {t("football.board.target", { place: objective.target })}</span>}
      </p>
      {played > 0 && (
        <p>
          <span className={`fb-outlook is-${outlook}`}>{t(`football.board.outlook.${outlook}`)}</span>{" "}
          <span className="muted">{t("football.board.now", { place: position })}</span>
        </p>
      )}
      {warnings > 0 && <MessageBox tone="warning" title={t("football.board.warnedTitle")}>{t("football.board.warnedBody")}</MessageBox>}
    </div>
  );
}
