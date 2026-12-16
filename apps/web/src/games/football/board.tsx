import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { navigate, footballHref } from "../../router";
import { footballApi, type BoardAnswer, type BudgetKind, type Offer } from "./api";
import { useLoad } from "./FootballPage";
import { Crest, clubMap, money, useClubName, useTierName } from "./parts";
import { NewsLine, Objective } from "./sections";
import { useRefusal } from "./refusals";

// The board (docs/football-plan.md › The board): this season's objective and
// how it is going, the board's messages, any job offers, and the member's
// record as a manager across clubs.

export function BoardSection({ worldId, version, onChanged }: { worldId: string; version: number; onChanged: () => void }) {
  const { t } = useTranslation();
  const name = useClubName();
  const tierName = useTierName();
  const [changed, setChanged] = useState(0);
  const { data, error } = useLoad(() => footballApi.board(worldId), [worldId, version, changed]);
  const [taking, setTaking] = useState<Offer | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [money_, setMoney] = useState<{ mode: "ask" | "move"; kind: BudgetKind } | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const refusal = useRefusal();

  if (error) return <MessageBox tone="error" title={t("football.board.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const clubs = clubMap(data.clubs);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailure(null);
    try {
      await work();
      setChanged((n) => n + 1);
      onChanged();
      return true;
    } catch (err) {
      setFailure((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fb-grid">
      {data.offers.length > 0 && (
        <article className="fb-card fb-wide">
          <h2>{t("football.board.offers")}</h2>
          <p className="muted">{t("football.board.offersLead")}</p>
          {failure && <MessageBox tone="error" title={t("football.board.jobFailed")}>{failure}</MessageBox>}
          <ul className="fb-list">
            {data.offers.map((offer) => (
              <li key={offer.id} className="fb-job">
                <Crest crest={offer.crest} size={32} />
                <span className="fb-job-text">
                  <strong>{name(offer.name)}</strong>
                  <span className="muted">{tierName(offer.tier)} · {t("football.offers.strength", { level: offer.strength.toFixed(1) })} · {t("football.offers.cash", { cash: money(offer.cash) })}</span>
                </span>
                <Button variant="secondary" disabled={busy} onClick={() => setTaking(offer)}>{t("football.board.takeJob")}</Button>
              </li>
            ))}
          </ul>
          <Button variant="text" disabled={busy} onClick={() => run(() => footballApi.turnDownJobs(worldId))}>{t("football.board.turnDown")}</Button>
        </article>
      )}

      <article className="fb-card">
        <h2>{t("football.board.objective")}</h2>
        <Objective standing={data.board} />
        <p className="muted">{t("football.board.rules")}</p>
      </article>

      <article className="fb-card">
        <h2>{t("football.board.budgets")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.board.transferBudget")}</dt>
          <dd>{money(data.money.transferBudget)}</dd>
          <dt>{t("football.board.wageBudget")}</dt>
          <dd className={data.money.wages > data.money.wageBudget ? "is-bad" : ""}>{t("football.board.wagesOf", { wages: money(data.money.wages), budget: money(data.money.wageBudget) })}</dd>
          <dt>{t("football.board.confidence")}</dt>
          <dd>{t(`football.board.faith.${data.money.confidence >= 70 ? "high" : data.money.confidence >= 45 ? "fair" : "low"}`)}</dd>
        </dl>
        {answer && <MessageBox tone="info" title={answer} />}
        <p className="muted">{data.money.canAsk ? t("football.board.askLead") : t("football.board.askedAlready")}</p>
        <div className="fb-actions">
          <Button variant="secondary" disabled={busy || !data.money.canAsk} onClick={() => setMoney({ mode: "ask", kind: "transfer" })}>{t("football.board.askTransfer")}</Button>
          <Button variant="secondary" disabled={busy || !data.money.canAsk} onClick={() => setMoney({ mode: "ask", kind: "wages" })}>{t("football.board.askWages")}</Button>
          <Button variant="text" disabled={busy} onClick={() => setMoney({ mode: "move", kind: "transfer" })}>{t("football.board.move")}</Button>
        </div>
      </article>

      <article className="fb-card">
        <h2>{t("football.board.name")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.board.clubRep")}</dt>
          <dd>
            {data.clubReputation}
            {data.reputationMove && data.reputationMove.to !== data.reputationMove.from && (
              <span className={data.reputationMove.to > data.reputationMove.from ? "is-good" : "is-bad"}> {data.reputationMove.to > data.reputationMove.from ? "▲" : "▼"} {Math.abs(data.reputationMove.to - data.reputationMove.from)}</span>
            )}
          </dd>
          {data.reputationMove && (
            <>
              <dt>{t("football.board.moveDivision")}</dt>
              <dd>{signed(data.reputationMove.division)}</dd>
              <dt>{t("football.board.moveFinish")}</dt>
              <dd>{signed(data.reputationMove.finish)}</dd>
              <dt>{t("football.board.moveGround")}</dt>
              <dd>{signed(data.reputationMove.ground)}</dd>
            </>
          )}
        </dl>
        <p className="muted">{data.reputationMove ? t("football.board.nameLead", { season: data.reputationMove.season }) : t("football.board.nameFirst")}</p>
        <p className="muted">{t("football.board.nameDoes", { crowd: data.crowdLimit.toLocaleString() })}</p>
      </article>

      <article className="fb-card">
        <h2>{t("football.board.messages")}</h2>
        {data.messages.length === 0 ? (
          <p className="muted">{t("football.board.noMessages")}</p>
        ) : (
          <ul className="fb-list fb-news">
            {data.messages.map((item, index) => (
              <li key={`${item.season}-${item.date}-${item.kind}-${index}`}>
                <NewsLine item={item} clubs={clubs} />
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="fb-card fb-wide">
        <h2>{t("football.board.career")}</h2>
        <dl className="fb-facts">
          <dt>{t("football.board.reputation")}</dt>
          <dd>{data.career.reputation} <span className="muted">· {t("football.board.clubReputation", { value: data.clubReputation })}</span></dd>
          {data.career.dismissals > 0 && (
            <>
              <dt>{t("football.board.dismissals")}</dt>
              <dd>{data.career.dismissals}</dd>
            </>
          )}
        </dl>
        {data.career.seasons.length === 0 ? (
          <p className="muted">{t("football.board.noSeasons")}</p>
        ) : (
          <div className="fb-scroll">
            <table className="fb-table">
              <thead>
                <tr>
                  <th>{t("football.board.season")}</th>
                  <th>{t("football.table.club")}</th>
                  <th>{t("football.board.objective")}</th>
                  <th className="num">{t("football.board.finish")}</th>
                  <th>{t("football.board.verdict")}</th>
                </tr>
              </thead>
              <tbody>
                {data.career.seasons.map((verdict) => {
                  const club = clubs.get(verdict.club);
                  return (
                    <tr key={verdict.season}>
                      <td>{verdict.season}</td>
                      <td>{club ? name(club.name) : ""} <span className="muted">· {tierName(verdict.tier)}</span></td>
                      <td>{t(`football.board.kinds.${verdict.kind}`)}</td>
                      <td className="num">
                        {verdict.position}
                        {verdict.promoted ? ` · ${t("football.board.up")}` : verdict.relegated ? ` · ${t("football.board.down")}` : ""}
                      </td>
                      <td><span className={`fb-verdict is-${verdict.outcome}`}>{t(`football.board.outcomes.${verdict.outcome}`)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Choice<"on" | "off">
          label={t("football.board.jobOffersSetting")}
          value={data.jobOffersOn ? "on" : "off"}
          options={[{ value: "on", label: t("football.board.on") }, { value: "off", label: t("football.board.off") }]}
          onChange={(value) => run(() => footballApi.setJobOffers(worldId, value === "on"))}
        />
        <p className="muted">{t("football.board.jobOffersHint")}</p>
      </article>

      {money_ && (
        <MoneyDialog
          mode={money_.mode}
          kind={money_.kind}
          weeks={data.money.weeksLeft}
          busy={busy}
          failure={failure}
          onKind={(kind) => setMoney({ ...money_, kind })}
          onClose={() => {
            setMoney(null);
            setFailure(null);
          }}
          onSend={async (amount) => {
            let reply: BoardAnswer | null = null;
            const ok = await run(async () => {
              if (money_.mode === "ask") reply = await footballApi.askBoard(worldId, money_.kind, amount);
              else await footballApi.moveBudget(worldId, money_.kind, amount);
            });
            if (!ok) {
              setFailure((current) => (current ? refusal(current) : current));
              return;
            }
            const answered = reply as BoardAnswer | null;
            setAnswer(
              answered === null
                ? t("football.board.moved")
                : answered.outcome === "refused"
                  ? t(`football.board.answers.refused_${answered.reason ?? "confidence"}`)
                  : t(`football.board.answers.${answered.outcome}`, { amount: money(answered.granted) })
            );
            setMoney(null);
          }}
        />
      )}

      {taking && (
        <Dialog
          title={t("football.board.takeTitle", { club: name(taking.name) })}
          confirmLabel={busy ? t("football.board.taking") : t("football.board.takeJob")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={() => setTaking(null)}
          onConfirm={async () => {
            const ok = await run(() => footballApi.takeJob(worldId, taking.id));
            setTaking(null);
            if (ok) navigate(footballHref(worldId));
          }}
        >
          <p>{t("football.board.takeBody")}</p>
        </Dialog>
      )}
    </div>
  );
}

/** Asking the board for more, or moving money between the budgets. Wages
 *  are weekly; fees are a sum. */
function MoneyDialog({ mode, kind, weeks, busy, failure, onKind, onClose, onSend }: {
  mode: "ask" | "move";
  kind: BudgetKind;
  weeks: number;
  busy: boolean;
  failure: string | null;
  onKind: (kind: BudgetKind) => void;
  onClose: () => void;
  onSend: (amount: number) => void;
}) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const weekly = kind === "wages";
  // Fees in thousands, wages in pounds a week.
  const value = Math.max(0, Math.round(Number(amount) || 0)) * (weekly ? 1 : 1000);
  const into = mode === "move" ? (weekly ? Math.floor((value * weeks) / 1000) * 1000 : Math.floor(value / weeks / 10) * 10) : 0;
  return (
    <Dialog
      title={mode === "ask" ? t(weekly ? "football.board.askWagesTitle" : "football.board.askTransferTitle") : t("football.board.moveTitle")}
      confirmLabel={busy ? t(mode === "ask" ? "football.board.asking" : "football.board.moving") : t(mode === "ask" ? "football.board.ask" : "football.board.moveConfirm")}
      cancelLabel={t("football.cancel")}
      busy={busy}
      onClose={onClose}
      onConfirm={() => {
        if (value > 0) onSend(value);
      }}
    >
      {failure && <MessageBox tone="error" title={t("football.board.moneyFailed")}>{failure}</MessageBox>}
      {mode === "move" && (
        <Choice<BudgetKind>
          label={t("football.board.moveFrom")}
          value={kind}
          options={[{ value: "transfer", label: t("football.board.feesToWages") }, { value: "wages", label: t("football.board.wagesToFees") }]}
          onChange={onKind}
        />
      )}
      <label className="fb-price">
        <span>{weekly ? t("football.board.amountWeekly") : t("football.board.amountFees")}</span>
        <span className="fb-price-input">
          £<input type="number" min={0} step={weekly ? 50 : 5} value={amount} onChange={(event) => setAmount(event.target.value)} />{weekly ? "" : "k"}
        </span>
      </label>
      <p className="muted">
        {mode === "ask"
          ? t("football.board.askHint")
          : weekly
            ? t("football.board.wagesToFeesHint", { amount: money(into), weeks })
            : t("football.board.feesToWagesHint", { amount: money(into), weeks })}
      </p>
    </Dialog>
  );
}

/** A change in a reputation, with its sign: "+1.2", "−0.4", "0". */
function signed(n: number): string {
  if (n === 0) return "0";
  return `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;
}
