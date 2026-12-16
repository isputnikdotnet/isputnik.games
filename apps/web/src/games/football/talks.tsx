import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, type TalkKind } from "./api";
import { useLoad } from "./FootballPage";
import { clubMap, levelText, money, useClubName } from "./parts";
import { useRefusal } from "./refusals";

// Talks, phase 3's market (docs/football-plan.md › Transfers): an offer to a
// club for its player, then the player's terms, or a new contract for one of
// the member's own. Nobody says what they'd settle for: each answer is a
// counter a little over it, then closer, and a third refusal ends the talks
// until the next window.

type Reply = { side: "club" | "player"; answer: Football.Answer; amount: number };

const TONE: Record<Football.Answer["outcome"], "success" | "info" | "warning" | "error"> = {
  accepted: "success",
  countered: "info",
  rejected: "warning",
  walkedOut: "error"
};

/** Pounds typed in thousands, for fees. */
const toK = (pounds: number) => String(Math.round(pounds / 1000));

export function TalksDialog({ worldId, playerId, kind, onClose, onDone }: {
  worldId: string;
  playerId: number;
  kind: TalkKind;
  onClose: () => void;
  /** The deal is done: a line to show, and the market to load again. */
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const name = useClubName();
  const refusal = useRefusal();
  const [version, setVersion] = useState(0);
  const { data, error } = useLoad(() => footballApi.talks(worldId, playerId, kind), [worldId, playerId, kind, version]);
  const [fee, setFee] = useState<string | null>(null);
  const [sellOn, setSellOn] = useState(0);
  const [wage, setWage] = useState<string | null>(null);
  const [years, setYears] = useState<number | null>(null);
  const [reply, setReply] = useState<Reply | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => !busy && onClose();
  if (error) {
    return (
      <Dialog title={t("football.transfers.failed")} onClose={close} cancelLabel={t("football.talks.close")}>
        <MessageBox tone="error" title={t("football.transfers.failed")}>{error}</MessageBox>
      </Dialog>
    );
  }
  if (!data) {
    return (
      <Dialog title={t("app.loading")} onClose={close} cancelLabel={t("football.talks.close")}>
        <p className="muted">{t("app.loading")}</p>
      </Dialog>
    );
  }

  const { player, talk } = data;
  const fullName = `${player.first} ${player.last}`;
  const seller = player.club === null || kind === "renew" ? null : clubMap(data.clubs).get(player.club) ?? null;
  const sellerName = seller ? name(seller.name) : "";
  const feeAgreed = talk?.fee ?? null;
  const needsFee = seller !== null && feeAgreed === null;
  const off = talk?.off ?? null;
  const feeValue = Math.max(0, Math.round(Number(fee ?? toK(data.listedFee ?? player.value * 1.2)) || 0)) * 1000;
  const wageValue = Math.max(0, Math.round(Number(wage ?? String(kind === "renew" ? Math.max(data.guide, player.wage) : data.guide)) || 0));
  const length = years ?? Math.min(2, data.maxYears);
  const title = kind === "renew" ? t("football.talks.titleRenew", { player: fullName }) : seller ? t("football.talks.titleJoin", { player: fullName }) : t("football.talks.titleSign", { player: fullName });

  const send = async (side: Reply["side"], amount: number, work: () => Promise<Football.Answer>) => {
    setBusy(true);
    setFailure(null);
    try {
      const answer = await work();
      setReply({ side, answer, amount });
      if (answer.counter !== undefined) {
        if (side === "club") setFee(toK(answer.counter));
        else setWage(String(answer.counter));
      }
      if (side === "player" && answer.outcome === "accepted") {
        onDone(kind === "renew" ? t("football.talks.renewed", { player: player.last }) : t("football.talks.signed", { player: player.last }));
        return;
      }
      setVersion((n) => n + 1);
    } catch (err) {
      setFailure(refusal((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const replyText = (r: Reply) => {
    if (r.side === "club") return t(`football.talks.club.${r.answer.outcome}`, { club: sellerName, fee: money(r.answer.counter ?? r.amount) });
    if (r.answer.outcome === "walkedOut" && r.answer.reason) return t("football.talks.player.walkedOutReason", { player: player.last, reason: refusal(r.answer.reason).toLowerCase() });
    return t(`football.talks.player.${r.answer.outcome}`, { player: player.last, wage: money(r.answer.counter ?? r.amount) });
  };
  const roundsLeft = (tries: number) => (tries > 0 && !off ? <p className="muted">{t("football.talks.roundsLeft", { count: 3 - tries })}</p> : null);

  return (
    <Dialog title={title} onClose={close} cancelLabel={t("football.talks.close")} busy={busy} className="fb-talks">
      <dl className="fb-facts">
        <dt>{t("football.squad.level")}</dt>
        <dd>{levelText(player)}</dd>
        <dt>{t("football.player.value")}</dt>
        <dd>{money(player.value)}</dd>
        {data.listedFee !== null && kind === "join" && (
          <>
            <dt>{t("football.talks.listPrice")}</dt>
            <dd>{money(data.listedFee)}</dd>
          </>
        )}
        <dt>{t("football.talks.current")}</dt>
        <dd>{t("football.money.perWeek", { amount: money(player.wage) })}</dd>
        {kind === "renew" ? (
          <>
            <dt>{t("football.talks.contractEnds")}</dt>
            <dd>{t("football.transfers.until", { season: player.until })}</dd>
          </>
        ) : (
          seller && (
            <>
              <dt>{t("football.talks.budget")}</dt>
              <dd>{money(data.budget)}</dd>
            </>
          )
        )}
        <dt>{t("football.talks.guide")}</dt>
        <dd>{t("football.money.perWeek", { amount: money(data.guide) })}</dd>
        <dt>{t("football.talks.wageRoom")}</dt>
        <dd>{t("football.money.perWeek", { amount: money(data.wageRoom) })}</dd>
      </dl>

      {data.blocked && <MessageBox tone="warning" title={refusal(data.blocked)} />}
      {reply && <MessageBox tone={TONE[reply.answer.outcome]} title={replyText(reply)} />}
      {failure && <MessageBox tone="error" title={t("football.transfers.refusedTitle")}>{failure}</MessageBox>}

      {!data.blocked && !off && needsFee && (
        <section className="fb-talk-step">
          <h3>{t("football.talks.feeStep", { club: sellerName })}</h3>
          <label className="fb-price">
            <span>{t("football.talks.fee")}</span>
            <span className="fb-price-input">
              £<input type="number" min={0} step={5} value={fee ?? toK(data.listedFee ?? player.value * 1.2)} onChange={(event) => setFee(event.target.value)} />k
            </span>
          </label>
          <Choice<number>
            label={t("football.talks.sellOn")}
            value={sellOn}
            options={data.sellOnShares.map((share) => ({ value: share, label: share ? `${share}%` : t("football.talks.none") }))}
            onChange={setSellOn}
          />
          <p className="muted">{t("football.talks.sellOnHint")}</p>
          {roundsLeft(talk?.feeTries ?? 0)}
          <Button variant="primary" disabled={busy} onClick={() => send("club", feeValue, () => footballApi.offerFee(worldId, playerId, feeValue, sellOn))}>
            {busy ? t("football.talks.offering") : t("football.talks.offerFee")}
          </Button>
        </section>
      )}

      {feeAgreed !== null && (
        <p className="fb-talk-agreed">
          {talk?.sellOn ? t("football.talks.feeAgreedSellOn", { fee: money(feeAgreed), share: talk.sellOn }) : t("football.talks.feeAgreed", { fee: money(feeAgreed) })}
        </p>
      )}

      {!data.blocked && !off && !needsFee && (
        <section className="fb-talk-step">
          <h3>{t("football.talks.termsStep")}</h3>
          <label className="fb-price">
            <span>{t("football.talks.wage")}</span>
            <span className="fb-price-input">
              £<input type="number" min={0} step={10} value={wage ?? String(wageValue)} onChange={(event) => setWage(event.target.value)} />
            </span>
          </label>
          <Choice<number>
            label={t(kind === "renew" ? "football.talks.extend" : "football.talks.length")}
            value={length}
            options={Array.from({ length: data.maxYears }, (_, i) => i + 1).map((n) => ({ value: n, label: t("football.talks.years", { count: n }) }))}
            onChange={setYears}
          />
          {roundsLeft(talk?.wageTries ?? 0)}
          <Button variant="primary" disabled={busy} onClick={() => send("player", wageValue, () => footballApi.offerTerms(worldId, playerId, wageValue, length, kind))}>
            {busy ? t("football.talks.offering") : t("football.talks.offerTerms")}
          </Button>
        </section>
      )}
    </Dialog>
  );
}
