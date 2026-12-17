import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, FileUp } from "lucide-react";
import { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, type Offer } from "./api";

// Roster import (docs/football-plan.md › Roster import): a JSON file of the
// member's own clubs and players, laid over a new world. The file is read as
// JSON and checked by the engine here and again on the server; nothing in it
// is ever run.

/** Files over this are refused before they are read. */
const FILE_MAX = 1024 * 1024;

const SAMPLE_SHAPE: Football.Position[] = ["GK", "GK", "CB", "CB", "CB", "CB", "FB", "FB", "DM", "CM", "CM", "WM", "WM", "AM", "W", "W", "ST", "ST"];

/** A small file to start from: two clubs, one with everything a file can say. */
export function rosterSample(): Football.Roster {
  return {
    format: Football.ROSTER_FORMAT,
    version: Football.ROSTER_VERSION,
    name: "My league",
    season: "2025/26",
    currency: "GBP",
    attributeScale: 20,
    clubs: [
      {
        id: "riverside-albion",
        name: { en: "Riverside Albion", ru: "Риверсайд Альбион" },
        short: "RVA",
        tier: 1,
        colours: ["#1d4ed8", "#ffffff"],
        ground: { en: "Mill Lane", ru: "Милл-Лейн" },
        stadium: { capacity: 32000 },
        reputation: 72,
        finances: { balance: 45000000, transferBudget: 12000000, weeklyWageBudget: 750000 },
        coach: { first: "David", last: "Morgan", nationality: "ENG", level: 15, formation: "4-3-3" },
        players: SAMPLE_SHAPE.map((position, i) => ({
          id: `riverside-${i + 1}`,
          first: "Player",
          last: `Number ${i + 1}`,
          position,
          ...(position === "CB" ? { secondaryPositions: ["DM" as const] } : {}),
          age: 19 + (i % 14),
          nationality: "ENG",
          preferredFoot: i % 4 === 0 ? ("left" as const) : ("right" as const),
          number: i + 1,
          ...(i === 0
            ? { attributes: { pace: 8, stamina: 12, strength: 14, passing: 11, dribbling: 6, shooting: 3, tackling: 5, heading: 7, goalkeeping: 15, vision: 12, positioning: 14, composure: 13, workRate: 14 }, potential: 16 }
            : { level: 12 + (i % 5) }),
          contract: { weeklyWage: 8000 + i * 500, expires: `${2027 + (i % 3)}-06-30` }
        }))
      },
      { name: "Hill Town", colours: ["#15803d", "#facc15"], tier: 4 }
    ]
  };
}

function downloadSample() {
  const blob = new Blob([JSON.stringify(rosterSample(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "football-roster-sample.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Read =
  | { kind: "ok"; name: string; roster: Football.Roster }
  | { kind: "problems"; name: string; problems: Football.RosterProblem[] }
  | { kind: "unreadable"; name: string };

export function RosterDialog({ onClose, onMade }: { onClose: () => void; onMade: (made: { id: string; offers: Offer[] }) => void }) {
  const { t } = useTranslation();
  const [read, setRead] = useState<Read | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const choose = async (file: File | undefined) => {
    setFailure(null);
    if (!file) return;
    if (file.size > FILE_MAX) {
      setRead({ kind: "unreadable", name: file.name });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setRead({ kind: "unreadable", name: file.name });
      return;
    }
    const problems = Football.checkRoster(parsed);
    setRead(problems.length ? { kind: "problems", name: file.name, problems } : { kind: "ok", name: file.name, roster: parsed as Football.Roster });
  };

  const create = async () => {
    if (read?.kind !== "ok") return;
    setBusy(true);
    setFailure(null);
    try {
      onMade(await footballApi.create(read.roster));
    } catch (err) {
      setFailure((err as Error).message);
      setBusy(false);
    }
  };

  const squads = read?.kind === "ok" ? read.roster.clubs.filter((c) => c.players).length : 0;
  const players = read?.kind === "ok" ? read.roster.clubs.reduce((sum, c) => sum + (c.players?.length ?? 0), 0) : 0;

  return (
    <Dialog
      wide
      icon={<FileUp size={20} aria-hidden="true" />}
      title={t("football.roster.title")}
      lead={t("football.roster.lead")}
      onClose={onClose}
      busy={busy}
      cancelLabel={t("football.cancel")}
      confirmLabel={busy ? t("football.worlds.creating") : t("football.roster.create")}
      onConfirm={read?.kind === "ok" ? create : undefined}
    >
      <p className="muted">{t("football.roster.how")}</p>
      <p>
        <Button variant="text" onClick={downloadSample}>
          <Download size={14} aria-hidden="true" /> {t("football.roster.sample")}
        </Button>
      </p>
      <label className="fb-roster-file">
        <span>{t("football.roster.file")}</span>
        <input type="file" accept="application/json,.json" onChange={(event) => void choose(event.target.files?.[0])} disabled={busy} />
      </label>
      {read?.kind === "unreadable" && <MessageBox tone="error" title={t("football.roster.unreadable", { name: read.name })}>{t("football.roster.unreadableLead")}</MessageBox>}
      {read?.kind === "problems" && (
        <MessageBox tone="error" title={t("football.roster.problemsTitle", { count: read.problems.length })}>
          <ul className="fb-roster-problems">
            {read.problems.map((p, i) => (
              <li key={i}><code>{p.path}</code> {t(`football.roster.problems.${p.problem}`, { limit: p.limit ?? "" })}</li>
            ))}
          </ul>
        </MessageBox>
      )}
      {read?.kind === "ok" && (
        <MessageBox tone="success" title={t("football.roster.ready", { count: read.roster.clubs.length })}>
          {squads ? t("football.roster.squads", { count: squads, players }) : t("football.roster.noSquads")}
        </MessageBox>
      )}
      {failure && <MessageBox tone="error" title={t("football.roster.failed")}>{failure}</MessageBox>}
    </Dialog>
  );
}

/** The careers list's button for it. */
export function RosterButton({ disabled, onMade }: { disabled: boolean; onMade: (made: { id: string; offers: Offer[] }) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={disabled}>
        <FileUp size={16} aria-hidden="true" /> {t("football.roster.button")}
      </Button>
      {open && <RosterDialog onClose={() => setOpen(false)} onMade={(made) => {
        setOpen(false);
        onMade(made);
      }} />}
    </>
  );
}

