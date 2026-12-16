import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { navigate, footballHref } from "../../router";
import { footballApi, type Offer } from "./api";
import { useLoad } from "./FootballPage";
import { Crest, clubMap, money, useClubName, useTierName } from "./parts";
import { NewsLine, Objective } from "./sections";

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
