import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, FastForward, Play } from "lucide-react";
import type { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { MessageBox } from "../../shared/MessageBox";
import { follow, footballHref } from "../../router";
import { footballApi, type MatchView } from "./api";
import { KEY_MOMENTS, moments, type Moment } from "./commentary";
import { useLoad } from "./FootballPage";
import { Crest, clubMap, useClubName } from "./parts";

// One match of the member's club. Played with Watch, the page tells the half
// as it happens (a minute every quarter of a second, Skip to jump), stops at
// half-time for the member's changes, and tells the second half after
// Continue. A finished match shows the whole story, the statistics and the
// ratings (docs/football-plan.md › Half-time segments).

/** Matches to tell as they happen when their page opens, and from which minute. */
export const tellFrom = new Map<number, number>();

const MINUTE_MS = 250;

type Scale = 0 | 1 | 2;

export function MatchPage({ worldId, fixture, at, clubId, onPlayed }: {
  worldId: string;
  fixture: number;
  at: { season: number; date: number };
  clubId: number;
  onPlayed: () => void;
}) {
  const { t } = useTranslation();
  const name = useClubName();
  const [version, setVersion] = useState(0);
  const { data, error } = useLoad(() => footballApi.match(worldId, fixture), [worldId, fixture, version]);
  const [shown, setShown] = useState<number>(() => (tellFrom.has(fixture) ? tellFrom.get(fixture)! : Infinity));
  const [all, setAll] = useState(false);

  const list = useMemo(() => (data?.state ? moments(data.state.log, data.state.phase === "finished") : []), [data]);
  const end = list.length ? list[list.length - 1].minute : 0;

  // Telling the match: the minute moves on until the last moment is out.
  useEffect(() => {
    if (!Number.isFinite(shown) || !data?.state) return;
    if (shown >= end) {
      tellFrom.delete(fixture);
      setShown(Infinity);
      return;
    }
    const timer = window.setTimeout(() => setShown((m) => m + 1), MINUTE_MS);
    return () => window.clearTimeout(timer);
  }, [shown, end, data, fixture]);

  if (error) return <MessageBox tone="error" title={t("football.match.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;

  const clubs = clubMap(data.clubs);
  const home = clubs.get(data.fixture?.home ?? data.state?.sides[0].club ?? 0);
  const away = clubs.get(data.fixture?.away ?? data.state?.sides[1].club ?? 0);
  const telling = Number.isFinite(shown);
  const visible = list.filter((m) => m.minute <= shown && (all || KEY_MOMENTS.has(m.kind)));
  const lastShown = list.filter((m) => m.minute <= shown).pop();
  const score: [number, number] = telling ? (lastShown?.score ?? [0, 0]) : (data.state?.score ?? data.fixture?.score ?? [0, 0]);
  const back = footballHref(worldId);
  const mine = data.state ? (data.state.sides[0].club === clubId ? 0 : 1) : data.fixture?.home === clubId ? 0 : 1;

  return (
    <div className="fb-match">
      <a className="text-link" href={back} onClick={(event) => follow(event, back)}><ChevronLeft size={14} aria-hidden="true" /> {t("football.match.back")}</a>
      <header className="fb-scoreboard">
        <div className="fb-score-team">
          {home && <Crest crest={home.crest} size={48} />}
          <strong>{home ? name(home.name) : ""}</strong>
        </div>
        <div className="fb-score-main">
          <span className="fb-score" aria-live="polite">{score[0]}–{score[1]}</span>
          <span className="muted">
            {telling ? t("football.match.minute", { minute: Math.min(shown, end) }) : data.halftime ? t("football.match.halftime") : data.state?.phase === "finished" || data.fixture?.score ? t("football.match.fulltime") : t("football.match.notPlayed")}
          </span>
          {data.fixture?.shootout && <span className="muted">{t("football.match.shootout", { score: `${data.fixture.shootout[0]}–${data.fixture.shootout[1]}` })}</span>}
        </div>
        <div className="fb-score-team">
          {away && <Crest crest={away.crest} size={48} />}
          <strong>{away ? name(away.name) : ""}</strong>
        </div>
      </header>

      {!data.state && data.fixture?.score && <MessageBox tone="info" title={t("football.match.noLogTitle")}>{t("football.match.noLogBody")}</MessageBox>}
      {!data.state && !data.fixture?.score && <MessageBox tone="info" title={t("football.match.notPlayed")}>{t("football.match.notPlayedBody")}</MessageBox>}

      {data.state && (
        <div className="fb-match-grid">
          <article className="fb-card fb-commentary">
            <div className="fb-card-head">
              <h2>{t("football.match.commentary")}</h2>
              <div className="fb-card-tools">
                <Button variant="chip" selected={all} onClick={() => setAll(!all)}>{t("football.match.everything")}</Button>
                {telling && (
                  <Button variant="secondary" onClick={() => setShown(end)}>
                    <FastForward size={14} aria-hidden="true" /> {t("football.match.skip")}
                  </Button>
                )}
              </div>
            </div>
            <ol className="fb-moments" aria-live="polite">
              {[...visible].reverse().map((moment, index) => (
                <MomentLine key={`${moment.minute}-${moment.kind}-${index}`} moment={moment} data={data} mine={mine} />
              ))}
            </ol>
          </article>
          <aside className="fb-match-side">
            {data.halftime && !telling ? (
              <HalfTime data={data} mine={mine as 0 | 1} worldId={worldId} at={at} onDone={() => {
                tellFrom.set(fixture, 46);
                setShown(46);
                setVersion((v) => v + 1);
                onPlayed();
              }} />
            ) : (
              !telling && data.summary && <Report data={data} />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function MomentLine({ moment, data, mine }: { moment: Moment; data: MatchView; mine: number }) {
  const { t } = useTranslation();
  const name = useClubName();
  const person = (id: number) => (data.people[id] ? data.people[id].last : "");
  const club = data.clubs.find((c) => c.id === data.state!.sides[moment.side].club);
  const big = moment.kind === "goal" || moment.kind === "penaltyGoal" || moment.kind === "red";
  return (
    <li className={`fb-moment is-${moment.kind}${moment.side === mine ? " is-ours" : " is-theirs"}${big ? " is-big" : ""}`}>
      <span className="fb-moment-minute">{moment.minute}′</span>
      <span>
        {t(`football.moments.${moment.kind}`, { player: person(moment.player), other: person(moment.other), team: club ? name(club.name) : "", score: `${moment.score[0]}–${moment.score[1]}` })}
      </span>
    </li>
  );
}

function HalfTime({ data, mine, worldId, at, onDone }: {
  data: MatchView;
  mine: 0 | 1;
  worldId: string;
  at: { season: number; date: number };
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const side = data.state!.sides[mine];
  const [mentality, setMentality] = useState(side.tactics.mentality);
  const [tempo, setTempo] = useState(side.tactics.tempo as Scale);
  const [pressing, setPressing] = useState(side.tactics.pressing as Scale);
  const [subs, setSubs] = useState<[number, number][]>([]);
  const [off, setOff] = useState(0);
  const [on, setOn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const person = (id: number) => data.people[id];
  const label = (id: number) => (person(id) ? `${t(`football.positions.${person(id).position as Football.Position}`)} · ${person(id).last}` : String(id));
  const onPitch = side.slots.filter((id) => id && !subs.some(([o]) => o === id));
  const onBench = side.bench.filter((id) => !subs.some(([, n]) => n === id));

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await footballApi.resume(worldId, at, { tactics: { mentality, tempo, pressing }, subs });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <article className="fb-card fb-halftime">
      <h2>{t("football.halftime.title")}</h2>
      <p className="muted">{t("football.halftime.lead")}</p>
      <Choice<Football.Tactics["mentality"]>
        label={t("football.tactics.mentality")}
        value={mentality}
        options={([-2, -1, 0, 1, 2] as const).map((value) => ({ value, label: t(`football.tactics.mentalities.${value + 2 as 0 | 1 | 2 | 3 | 4}`) }))}
        onChange={setMentality}
      />
      <Choice<Scale> label={t("football.tactics.tempo")} value={tempo} options={[0, 1, 2].map((v) => ({ value: v as Scale, label: t(`football.tactics.scale.tempo.${v as Scale}`) }))} onChange={setTempo} />
      <Choice<Scale> label={t("football.tactics.pressing")} value={pressing} options={[0, 1, 2].map((v) => ({ value: v as Scale, label: t(`football.tactics.scale.pressing.${v as Scale}`) }))} onChange={setPressing} />
      <h3>{t("football.halftime.subs", { count: side.subsLeft - subs.length })}</h3>
      <ul className="fb-list">
        {onPitch.map((id) => (
          <li key={id} className="fb-energy-row">
            <span>{label(id)}{side.booked.includes(id) ? " 🟨" : ""}</span>
            <span className="fb-attr-bar" aria-label={t("football.halftime.energy", { value: Math.round(side.energy[id] ?? 100) })}>
              <span style={{ width: `${side.energy[id] ?? 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {subs.length < side.subsLeft && (
        <div className="fb-sub-row">
          <select value={off} onChange={(event) => setOff(Number(event.target.value))} aria-label={t("football.halftime.off")}>
            <option value={0}>{t("football.halftime.off")}</option>
            {onPitch.map((id) => <option key={id} value={id}>{label(id)}</option>)}
          </select>
          <select value={on} onChange={(event) => setOn(Number(event.target.value))} aria-label={t("football.halftime.on")}>
            <option value={0}>{t("football.halftime.on")}</option>
            {onBench.map((id) => <option key={id} value={id}>{label(id)}</option>)}
          </select>
          <Button variant="secondary" disabled={!off || !on} onClick={() => {
            setSubs([...subs, [off, on]]);
            setOff(0);
            setOn(0);
          }}>{t("football.halftime.addSub")}</Button>
        </div>
      )}
      {subs.length > 0 && (
        <ul className="fb-list">
          {subs.map(([o, n]) => (
            <li key={o}>
              {t("football.halftime.subLine", { off: person(o)?.last ?? "", on: person(n)?.last ?? "" })}{" "}
              <Button variant="text" onClick={() => setSubs(subs.filter(([x]) => x !== o))}>{t("football.halftime.undoSub")}</Button>
            </li>
          ))}
        </ul>
      )}
      {error && <MessageBox tone="error" title={t("football.halftime.failed")}>{error}</MessageBox>}
      <Button variant="primary" onClick={go} disabled={busy}>
        <Play size={16} aria-hidden="true" /> {busy ? t("football.halftime.playing") : t("football.halftime.continue")}
      </Button>
    </article>
  );
}

const STAT_ROWS = ["possession", "shots", "onTarget", "xg", "corners", "fouls", "yellows", "reds"] as const;

function Report({ data }: { data: MatchView }) {
  const { t } = useTranslation();
  const summary = data.summary!;
  const sides = data.state!.sides;
  const ratings = data.fixture?.summary?.ratings && Object.keys(data.fixture.summary.ratings).length ? data.fixture.summary.ratings : summary.ratings;
  const value = (key: (typeof STAT_ROWS)[number], index: 0 | 1) => {
    const raw = summary.stats[index][key];
    return key === "xg" ? raw.toFixed(1) : key === "possession" ? `${Math.round(raw)}%` : String(raw);
  };
  return (
    <article className="fb-card">
      <h2>{t("football.match.stats")}</h2>
      <table className="fb-table fb-stats">
        <tbody>
          {STAT_ROWS.map((key) => (
            <tr key={key}>
              <td className="num">{value(key, 0)}</td>
              <td className="center muted">{t(`football.stats.${key}`)}</td>
              <td className="num">{value(key, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.fixture?.summary?.attendance ? <p className="muted">{t("football.match.attendance", { count: data.fixture.summary.attendance })}</p> : null}
      <h2>{t("football.match.ratings")}</h2>
      <div className="fb-ratings">
        {sides.map((side, index) => (
          <ul key={index} className="fb-list">
            {side.played.map((id) => (
              <li key={id} className="fb-rating-row">
                <span>{data.people[id]?.last ?? id}</span>
                <strong>{ratings[id] ? (ratings[id] / 10).toFixed(1) : "–"}</strong>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </article>
  );
}
