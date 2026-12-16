import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, FastForward, Pause, Play } from "lucide-react";
import type { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { MessageBox } from "../../shared/MessageBox";
import { follow, footballHref } from "../../router";
import { footballApi, type MatchView } from "./api";
import { KEY_MOMENTS, moments, stepMinutes, type Moment, type MomentKind } from "./commentary";
import { LivePitch, type Hold, type Speed } from "./Pitch";
import { buildReplay } from "./replay";
import { useLoad } from "./FootballPage";
import { Crest, clubMap, useClubName, useCompetitionName } from "./parts";

// One match of the member's club. Played with Watch, the page shows the half
// on the 2D pitch as it happens (×1, ×2 or ×4, Skip to jump), stops at
// half-time for the member's changes, and shows the second half after
// Continue. A finished match shows the whole story, the statistics and the
// ratings, and can be watched again (docs/football-plan.md › The 2D view).

/** Matches to show as they happen when their page opens, and from which log step. */
export const tellFrom = new Map<number, number>();

/** How long the pitch stops on a moment, in real milliseconds. */
const HOLD_MS: Partial<Record<MomentKind, number>> = {
  goal: 2600, penaltyGoal: 2600, red: 1800, yellow: 1100, sub: 1100, injury: 1300, penaltyMissed: 1500,
  halftime: 1400, saved: 700, shootoutScored: 900, shootoutMissed: 900
};

const SPEED_KEY = "football.speed";
const HIGHLIGHTS_KEY = "football.highlights";

/** What highlights mode shows: every shot, goal and card. */
const HIGHLIGHT_KINDS: ReadonlySet<MomentKind> = new Set<MomentKind>([
  "goal", "penaltyGoal", "saved", "blocked", "off", "bigChance", "penaltyMissed", "yellow", "red", "shootoutScored", "shootoutMissed"
]);

function savedHighlights(): boolean {
  try {
    return localStorage.getItem(HIGHLIGHTS_KEY) === "1";
  } catch {
    return false;
  }
}

function savedSpeed(): Speed {
  try {
    const value = Number(localStorage.getItem(SPEED_KEY));
    return value === 1 || value === 2 || value === 4 ? value : 2;
  } catch {
    return 2;
  }
}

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
  const competitionName = useCompetitionName();
  const [version, setVersion] = useState(0);
  const { data, error } = useLoad(() => footballApi.match(worldId, fixture), [worldId, fixture, version]);
  // The log step the pitch starts from, and the one it has reached; Infinity when not watching.
  const [from, setFrom] = useState<number>(() => (tellFrom.has(fixture) ? tellFrom.get(fixture)! : Infinity));
  const [step, setStep] = useState(from);
  const [speed, setSpeed] = useState<Speed>(savedSpeed);
  const [playing, setPlaying] = useState(true);
  const [highlightsOnly, setHighlightsOnly] = useState(savedHighlights);
  const [all, setAll] = useState(false);

  const list = useMemo(() => (data?.state ? moments(data.state.log, data.state.phase === "finished") : []), [data]);
  const minutes = useMemo(() => (data?.state ? stepMinutes(data.state.log) : []), [data]);
  const replay = useMemo(() => {
    if (!data?.state) return null;
    const people = data.people;
    return buildReplay(data.state.log, data.state.sides, (id) => people[id]?.position);
  }, [data]);
  const holds = useMemo(() => {
    const map = new Map<number, Hold>();
    if (!data) return map;
    for (const moment of list) {
      const ms = HOLD_MS[moment.kind];
      if (ms && !map.has(moment.index)) map.set(moment.index, { ms, caption: <MomentText moment={moment} data={data} /> });
    }
    return map;
  }, [list, data]);

  const highlights = useMemo(() => [...new Set(list.filter((m) => HIGHLIGHT_KINDS.has(m.kind)).map((m) => m.index))].sort((a, b) => a - b), [list]);

  useEffect(() => {
    try {
      localStorage.setItem(SPEED_KEY, String(speed));
      localStorage.setItem(HIGHLIGHTS_KEY, highlightsOnly ? "1" : "0");
    } catch {
      // Private browsing: the choice lasts the page.
    }
  }, [speed, highlightsOnly]);

  const watch = (start: number) => {
    setFrom(start);
    setStep(start);
    setPlaying(true);
  };
  const stopWatching = () => {
    tellFrom.delete(fixture);
    setFrom(Infinity);
    setStep(Infinity);
  };

  if (error) return <MessageBox tone="error" title={t("football.match.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;

  const clubs = clubMap(data.clubs);
  const home = clubs.get(data.fixture?.home ?? data.state?.sides[0].club ?? 0);
  const away = clubs.get(data.fixture?.away ?? data.state?.sides[1].club ?? 0);
  const telling = Number.isFinite(from);
  // After half-time the page waits for the second half's log before showing it.
  const ready = telling && !!replay && !!data.state && from < data.state.log.length;
  const visible = list.filter((m) => m.index <= step && (all || KEY_MOMENTS.has(m.kind)));
  const lastShown = list.filter((m) => m.index <= step).pop();
  const score: [number, number] = telling ? (lastShown?.score ?? [0, 0]) : (data.state?.score ?? data.fixture?.score ?? [0, 0]);
  const minute = telling ? (minutes[Math.min(step, minutes.length - 1)] ?? 0) : 0;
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
          {data.fixture && <span className="fb-eyebrow">{competitionName(data.fixture)}</span>}
          <span className="fb-score" aria-live="polite">{score[0]}–{score[1]}</span>
          <span className="muted">
            {telling ? t("football.match.minute", { minute }) : data.halftime ? t("football.match.halftime") : data.state?.phase === "finished" || data.fixture?.score ? t("football.match.fulltime") : t("football.match.notPlayed")}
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

      {ready && home && away && (
        <section className="fb-live" aria-label={t("football.match.live")}>
          <LivePitch
            replay={replay!}
            from={from}
            speed={speed}
            playing={playing}
            holds={holds}
            highlights={highlightsOnly ? highlights : null}
            home={home.crest}
            away={away.crest}
            ground={data.ground}
            crowd={data.crowd}
            onStep={setStep}
            onEnd={stopWatching}
          />
          <div className="fb-live-bar">
            <Button variant="icon" onClick={() => setPlaying(!playing)} aria-label={playing ? t("football.match.pause") : t("football.match.resume")} title={playing ? t("football.match.pause") : t("football.match.resume")}>
              {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            </Button>
            <div className="fb-speeds" role="group" aria-label={t("football.match.speed")}>
              {([1, 2, 4] as Speed[]).map((value) => (
                <Button key={value} variant="chip" selected={speed === value} onClick={() => setSpeed(value)}>×{value}</Button>
              ))}
            </div>
            <Button variant="chip" selected={highlightsOnly} onClick={() => setHighlightsOnly(!highlightsOnly)} title={t("football.match.highlightsHint")}>
              {t("football.match.highlights")}
            </Button>
            <Button variant="secondary" onClick={stopWatching}>
              <FastForward size={14} aria-hidden="true" /> {data.halftime ? t("football.match.toHalftime") : t("football.match.skip")}
            </Button>
          </div>
        </section>
      )}

      {data.state && (
        <div className="fb-match-grid">
          <article className="fb-card fb-commentary">
            <div className="fb-card-head">
              <h2>{t("football.match.commentary")}</h2>
              <div className="fb-card-tools">
                <Button variant="chip" selected={all} onClick={() => setAll(!all)}>{t("football.match.everything")}</Button>
                {!telling && data.state.log.length > 0 && (
                  <Button variant="secondary" onClick={() => watch(0)}>
                    <Play size={14} aria-hidden="true" /> {t("football.match.watch")}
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
                const secondHalf = data.state!.log.length;
                tellFrom.set(fixture, secondHalf);
                watch(secondHalf);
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

function MomentText({ moment, data }: { moment: Moment; data: MatchView }) {
  const { t } = useTranslation();
  const name = useClubName();
  const person = (id: number) => (data.people[id] ? data.people[id].last : "");
  const club = data.clubs.find((c) => c.id === data.state!.sides[moment.side].club);
  return <>{t(`football.moments.${moment.kind}`, { player: person(moment.player), other: person(moment.other), team: club ? name(club.name) : "", score: `${moment.score[0]}–${moment.score[1]}` })}</>;
}

function MomentLine({ moment, data, mine }: { moment: Moment; data: MatchView; mine: number }) {
  const big = moment.kind === "goal" || moment.kind === "penaltyGoal" || moment.kind === "red";
  return (
    <li className={`fb-moment is-${moment.kind}${moment.side === mine ? " is-ours" : " is-theirs"}${big ? " is-big" : ""}`}>
      <span className="fb-moment-minute">{moment.minute}′</span>
      <span>
        <MomentText moment={moment} data={data} />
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
