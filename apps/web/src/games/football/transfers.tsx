import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, type TransferQuery, type TransfersView } from "./api";
import { useLoad } from "./FootballPage";
import { ClubLabel, clubMap, money, useClubName } from "./parts";

// Transfers, phase 2's basic market (docs/football-plan.md › Transfers): buy
// from the list other clubs keep at asking prices, sign free agents at any
// time, put your own players on the list for AI clubs to bid on, answer the
// bids, and release a player for half the wages left on his contract.

type Group = NonNullable<TransferQuery["group"]> | "all";
type Source = "list" | "free";
type Age = 0 | 23 | 28;

type Market = TransfersView["market"][number];
type Mine = TransfersView["mine"][number];

const KNOWN_REFUSALS = new Set(["windowClosed", "ban", "budget", "wages", "squadFull", "squadFloor", "tooBig", "tooFarDown", "notListed", "notYours", "halfTime", "priceChanged"]);

/** A server refusal in words, when it is one of the rules'. */
function useRefusal() {
  const { t } = useTranslation();
  return (code: string) => (KNOWN_REFUSALS.has(code) ? t(`football.transfers.refused.${code as Football.TransferRefusal | "priceChanged"}`) : code);
}

export function TransfersSection({ worldId, version, onChanged }: { worldId: string; version: number; onChanged: () => void }) {
  const { t } = useTranslation();
  const name = useClubName();
  const refusal = useRefusal();
  const [group, setGroup] = useState<Group>("all");
  const [source, setSource] = useState<Source>("list");
  const [age, setAge] = useState<Age>(0);
  const [changed, setChanged] = useState(0);
  const query: TransferQuery = { free: source === "free", ...(group === "all" ? {} : { group }), ...(age ? { maxAge: age } : {}) };
  const { data, error } = useLoad(() => footballApi.transfers(worldId, query), [worldId, version, changed, group, source, age]);
  const [buying, setBuying] = useState<Market | null>(null);
  const [listing, setListing] = useState<Mine | null>(null);
  const [releasing, setReleasing] = useState<Mine | null>(null);
  const [accepting, setAccepting] = useState<TransfersView["bids"][number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  if (error) return <MessageBox tone="error" title={t("football.transfers.failed")}>{error}</MessageBox>;
  if (!data) return <p className="muted">{t("app.loading")}</p>;
  const clubs = clubMap(data.clubs);

  /** Runs a change, then asks for everything again: the club and the market both move. */
  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await work();
      setNotice(done);
      setChanged((n) => n + 1);
      onChanged();
      return true;
    } catch (err) {
      setFailure(refusal((err as Error).message));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setBuying(null);
    setListing(null);
    setReleasing(null);
    setAccepting(null);
  };

  return (
    <div className="fb-transfers">
      <div className="fb-transfer-facts">
        <span className={`fb-window${data.window ? " is-open" : ""}`}>{data.window ? t("football.transfers.windowOpen") : t("football.transfers.windowClosed")}</span>
        <span>{t("football.money.transferBudget")}: <strong>{money(data.budget)}</strong></span>
        <span>{t("football.money.wages")}: <strong className={data.wages > data.wageBudget ? "is-bad" : ""}>{money(data.wages)} / {money(data.wageBudget)}</strong></span>
        <span>{t("football.transfers.squad", { count: data.squadSize, max: data.squadMax })}</span>
      </div>
      {data.transferBan && <MessageBox tone="warning" title={t("football.money.banTitle")}>{t("football.money.banBody")}</MessageBox>}
      {notice && <MessageBox tone="success" title={notice} />}
      {failure && <MessageBox tone="error" title={t("football.transfers.refusedTitle")}>{failure}</MessageBox>}

      {data.bids.length > 0 && (
        <article className="fb-card">
          <h2>{t("football.transfers.bids")}</h2>
          <ul className="fb-list">
            {data.bids.map((bid) => {
              const bidder = clubs.get(bid.club);
              return (
                <li key={`${bid.player}-${bid.club}`} className="fb-bid">
                  <span>{t("football.transfers.bidLine", { club: bidder ? name(bidder.name) : "", fee: money(bid.fee), player: bid.playerName })}</span>
                  <span className="fb-bid-actions">
                    <Button variant="secondary" disabled={busy} onClick={() => act(() => footballApi.answerBid(worldId, bid.player, bid.club, false), t("football.transfers.declined"))}>{t("football.transfers.decline")}</Button>
                    <Button variant="primary" disabled={busy || !data.window} onClick={() => setAccepting(bid)}>{t("football.transfers.accept")}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </article>
      )}

      <article className="fb-card">
        <h2>{t("football.transfers.market")}</h2>
        <div className="fb-filters">
          <Choice<Source> label={t("football.transfers.source")} value={source} options={[{ value: "list", label: t("football.transfers.transferList") }, { value: "free", label: t("football.transfers.freeAgents") }]} onChange={setSource} />
          <Choice<Group>
            label={t("football.transfers.position")}
            value={group}
            options={(["all", "GK", "D", "M", "A"] as Group[]).map((value) => ({ value, label: t(`football.transfers.groups.${value}`) }))}
            onChange={setGroup}
          />
          <Choice<Age> label={t("football.transfers.age")} value={age} options={([0, 23, 28] as Age[]).map((value) => ({ value, label: value ? t("football.transfers.ageUpTo", { age: value }) : t("football.transfers.anyAge") }))} onChange={setAge} />
        </div>
        <p className="muted">{source === "list" ? t("football.transfers.listLead") : t("football.transfers.freeLead")}</p>
        <div className="fb-scroll">
          <table className="fb-table">
            <thead>
              <tr>
                <th>{t("football.squad.pos")}</th>
                <th>{t("football.squad.name")}</th>
                <th className="num">{t("football.squad.age")}</th>
                <th className="num">{t("football.squad.level")}</th>
                {source === "list" && <th>{t("football.table.club")}</th>}
                {source === "list" && <th className="num">{t("football.transfers.fee")}</th>}
                <th className="num">{t("football.squad.wage")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.market.length === 0 && (
                <tr><td colSpan={8} className="muted">{t("football.transfers.nobody")}</td></tr>
              )}
              {data.market.map((row) => (
                <tr key={row.id} className={row.refusal === "tooBig" || row.refusal === "tooFarDown" ? "is-faded" : ""}>
                  <td><span className={`fb-pos is-${row.position}`}>{t(`football.positions.${row.position}`)}</span></td>
                  <td>{row.first} {row.last}</td>
                  <td className="num">{row.age}</td>
                  <td className="num strong">{row.level.toFixed(1)}</td>
                  {source === "list" && <td><ClubLabel club={row.club === null ? undefined : clubs.get(row.club)} size={16} short /></td>}
                  {source === "list" && <td className="num">{money(row.fee)}</td>}
                  <td className="num">{money(row.askWage)}</td>
                  <td className="num">
                    {row.refusal ? (
                      <span className="muted fb-refusal">{refusal(row.refusal)}</span>
                    ) : (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => setBuying(row)}>
                        {row.club === null ? t("football.transfers.sign") : t("football.transfers.buy")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="fb-card">
        <h2>{t("football.transfers.yours")}</h2>
        <p className="muted">{t("football.transfers.yoursLead")}</p>
        <div className="fb-scroll">
          <table className="fb-table">
            <thead>
              <tr>
                <th>{t("football.squad.pos")}</th>
                <th>{t("football.squad.name")}</th>
                <th className="num">{t("football.squad.age")}</th>
                <th className="num">{t("football.squad.level")}</th>
                <th className="num">{t("football.player.value")}</th>
                <th className="num">{t("football.transfers.asking")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.mine.map((row) => (
                <tr key={row.id}>
                  <td><span className={`fb-pos is-${row.position}`}>{t(`football.positions.${row.position}`)}</span></td>
                  <td>{row.first} {row.last}</td>
                  <td className="num">{row.age}</td>
                  <td className="num strong">{row.level.toFixed(1)}</td>
                  <td className="num">{money(row.value)}</td>
                  <td className="num">{row.listed === null ? "–" : money(row.listed)}</td>
                  <td className="num fb-row-actions">
                    {row.listed === null ? (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => setListing(row)}>{t("football.transfers.list")}</Button>
                    ) : (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => act(() => footballApi.setListed(worldId, row.id, null), t("football.transfers.unlisted", { player: row.last }))}>{t("football.transfers.unlist")}</Button>
                    )}
                    <Button variant="text" className="fb-row-button" disabled={busy || data.squadSize <= data.squadFloor} onClick={() => setReleasing(row)}>{t("football.transfers.release")}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {buying && (
        <Dialog
          title={t(buying.club === null ? "football.transfers.signTitle" : "football.transfers.buyTitle", { player: `${buying.first} ${buying.last}`, club: buying.club === null ? "" : name(clubs.get(buying.club)!.name) })}
          confirmLabel={busy ? t("football.transfers.signing") : buying.club === null ? t("football.transfers.sign") : t("football.transfers.buy")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={close}
          onConfirm={async () => {
            if (await act(() => footballApi.buy(worldId, buying.id, buying.fee), t("football.transfers.signed", { player: buying.last }))) close();
            else close();
          }}
        >
          <dl className="fb-facts">
            {buying.club !== null && (
              <>
                <dt>{t("football.transfers.fee")}</dt>
                <dd>{money(buying.fee)}</dd>
              </>
            )}
            <dt>{t("football.squad.wage")}</dt>
            <dd>{t("football.money.perWeek", { amount: money(buying.askWage) })}</dd>
            <dt>{t("football.player.contract")}</dt>
            <dd>{t("football.transfers.twoSeasons")}</dd>
          </dl>
        </Dialog>
      )}

      {listing && <ListDialog row={listing} busy={busy} onClose={close} onList={async (price) => {
        await act(() => footballApi.setListed(worldId, listing.id, price), t("football.transfers.listed", { player: listing.last, price: money(price) }));
        close();
      }} />}

      {releasing && (
        <Dialog
          danger
          title={t("football.transfers.releaseTitle", { player: `${releasing.first} ${releasing.last}` })}
          confirmLabel={busy ? t("football.transfers.releasing") : t("football.transfers.releaseConfirm")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={close}
          onConfirm={async () => {
            await act(() => footballApi.release(worldId, releasing.id), t("football.transfers.releasedNotice", { player: releasing.last }));
            close();
          }}
        >
          <p>{t("football.transfers.releaseBody", { cost: money(releasing.releaseCost), season: releasing.until })}</p>
        </Dialog>
      )}

      {accepting && (
        <Dialog
          title={t("football.transfers.acceptTitle", { player: accepting.playerName, fee: money(accepting.fee) })}
          confirmLabel={busy ? t("football.transfers.selling") : t("football.transfers.acceptConfirm")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={close}
          onConfirm={async () => {
            await act(() => footballApi.answerBid(worldId, accepting.player, accepting.club, true), t("football.transfers.sold", { player: accepting.playerName, fee: money(accepting.fee) }));
            close();
          }}
        >
          <p>{t("football.transfers.acceptBody", { club: clubs.get(accepting.club) ? name(clubs.get(accepting.club)!.name) : "" })}</p>
        </Dialog>
      )}
    </div>
  );
}

function ListDialog({ row, busy, onClose, onList }: { row: Mine; busy: boolean; onClose: () => void; onList: (price: number) => void }) {
  const { t } = useTranslation();
  const [price, setPrice] = useState(String(Math.round(row.value / 1000)));
  const value = Math.max(0, Math.round(Number(price) || 0)) * 1000;
  return (
    <Dialog
      title={t("football.transfers.listTitle", { player: `${row.first} ${row.last}` })}
      confirmLabel={t("football.transfers.list")}
      cancelLabel={t("football.cancel")}
      busy={busy}
      onClose={onClose}
      onConfirm={() => onList(value)}
    >
      <label className="fb-price">
        <span>{t("football.transfers.priceLabel")}</span>
        <span className="fb-price-input">
          £<input type="number" min={0} step={5} value={price} onChange={(event) => setPrice(event.target.value)} />k
        </span>
      </label>
      <p className="muted">{t("football.transfers.listHint", { value: money(row.value), max: money(row.value * 1.3) })}</p>
    </Dialog>
  );
}
