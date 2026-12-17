import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/Button";
import { Choice } from "../../shared/Choice";
import { Dialog } from "../../shared/Dialog";
import { MessageBox } from "../../shared/MessageBox";
import { footballApi, type TransferQuery, type TransfersView } from "./api";
import { useLoad } from "./FootballPage";
import { ClubLabel, PlayerPhoto, clubMap, levelText, money, useClubName } from "./parts";
import { PlayerDialog } from "./sections";
import type { PlayerView } from "./api";
import { useRefusal, WONT_COME } from "./refusals";
import { TalksDialog } from "./talks";

// Transfers (docs/football-plan.md › Transfers): talk to a club about any
// player it will part with, sign free agents at any time, renew your own
// contracts, put players on the list for AI clubs to bid on, answer the bids
// (or ask for more), and release a player for half the wages left on his
// contract. The talks themselves are in talks.tsx.

type Group = NonNullable<TransferQuery["group"]> | "all";
type Source = "list" | "free" | "all";
type Age = 0 | 23 | 28;

type Mine = TransfersView["mine"][number];

export function TransfersSection({ worldId, version, onChanged }: { worldId: string; version: number; onChanged: () => void }) {
  const { t } = useTranslation();
  const name = useClubName();
  const refusal = useRefusal();
  const [group, setGroup] = useState<Group>("all");
  const [source, setSource] = useState<Source>("list");
  const [age, setAge] = useState<Age>(0);
  const [changed, setChanged] = useState(0);
  const query: TransferQuery = { source, ...(group === "all" ? {} : { group }), ...(age ? { maxAge: age } : {}) };
  const { data, error } = useLoad(() => footballApi.transfers(worldId, query), [worldId, version, changed, group, source, age]);
  const [talking, setTalking] = useState<{ id: number; kind: "join" | "renew" } | null>(null);
  const [countering, setCountering] = useState<TransfersView["bids"][number] | null>(null);
  const [listing, setListing] = useState<Mine | null>(null);
  const [releasing, setReleasing] = useState<Mine | null>(null);
  const [bidding, setBidding] = useState<TransfersView["market"][number] | null>(null);
  const [accepting, setAccepting] = useState<TransfersView["bids"][number] | null>(null);
  const [borrowing, setBorrowing] = useState<TransfersView["market"][number] | null>(null);
  const [viewing, setViewing] = useState<PlayerView | null>(null);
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
    setTalking(null);
    setCountering(null);
    setBorrowing(null);
    setViewing(null);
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
        <span>{t("football.transfers.loansFact", { in: data.loans.in, out: data.loans.out })}</span>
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
                  <span>
                    {t(bid.member ? "football.shared.memberBidLine" : bid.loan ? "football.transfers.loanBidLine" : bid.approach ? "football.transfers.approachLine" : "football.transfers.bidLine", { club: bidder ? name(bidder.name) : "", fee: money(bid.fee), player: bid.playerName })}
                    {bid.final && <span className="fb-tag">{t("football.transfers.final")}</span>}
                  </span>
                  <span className="fb-bid-actions">
                    <Button variant="secondary" disabled={busy} onClick={() => act(() => footballApi.answerBid(worldId, bid.player, bid.club, false), t("football.transfers.declined"))}>{t("football.transfers.decline")}</Button>
                    {!bid.final && !bid.loan && !bid.member && <Button variant="secondary" disabled={busy || !data.window} onClick={() => setCountering(bid)}>{t("football.transfers.counter")}</Button>}
                    <Button variant="primary" disabled={busy || !data.window} onClick={() => setAccepting(bid)}>{t("football.transfers.accept")}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </article>
      )}

      {data.myBids.length > 0 && (
        <article className="fb-card">
          <h2>{t("football.shared.myBids")}</h2>
          <ul className="fb-list">
            {data.myBids.map((bid) => {
              const seller = bid.club === null ? undefined : clubs.get(bid.club);
              return (
                <li key={bid.player} className="fb-bid">
                  <span>{t("football.shared.myBidLine", { player: bid.playerName, club: seller ? name(seller.name) : "", fee: money(bid.fee) })}</span>
                  <span className="fb-bid-actions">
                    <Button variant="secondary" disabled={busy} onClick={() => act(() => footballApi.withdrawBid(worldId, bid.player), t("football.shared.bidWithdrawn"))}>{t("football.shared.withdraw")}</Button>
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
          <Choice<Source>
            label={t("football.transfers.source")}
            value={source}
            options={[{ value: "list", label: t("football.transfers.transferList") }, { value: "all", label: t("football.transfers.allPlayers") }, { value: "free", label: t("football.transfers.freeAgents") }]}
            onChange={setSource}
          />
          <Choice<Group>
            label={t("football.transfers.position")}
            value={group}
            options={(["all", "GK", "D", "M", "A"] as Group[]).map((value) => ({ value, label: t(`football.transfers.groups.${value}`) }))}
            onChange={setGroup}
          />
          <Choice<Age> label={t("football.transfers.age")} value={age} options={([0, 23, 28] as Age[]).map((value) => ({ value, label: value ? t("football.transfers.ageUpTo", { age: value }) : t("football.transfers.anyAge") }))} onChange={setAge} />
        </div>
        <p className="muted">{t(source === "list" ? "football.transfers.listLead" : source === "all" ? "football.transfers.allLead" : "football.transfers.freeLead")}</p>
        <div className="fb-scroll">
          <table className="fb-table">
            <thead>
              <tr>
                <th>{t("football.squad.pos")}</th>
                <th>{t("football.squad.name")}</th>
                <th className="num">{t("football.squad.age")}</th>
                <th className="num">{t("football.squad.level")}</th>
                {source !== "free" && <th>{t("football.table.club")}</th>}
                {source !== "free" && <th className="num">{t("football.transfers.fee")}</th>}
                <th className="num">{t("football.squad.wage")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.market.length === 0 && (
                <tr><td colSpan={8} className="muted">{t("football.transfers.nobody")}</td></tr>
              )}
              {data.market.map((row) => (
                <tr key={row.id} className={row.refusal && WONT_COME.has(row.refusal) ? "is-faded" : ""}>
                  <td><span className={`fb-pos is-${row.position}`}>{t(`football.positions.${row.position}`)}</span></td>
                  <td>
                    <Button variant="bare" className="fb-name-link" disabled={busy} onClick={() => footballApi.player(worldId, row.id).then(setViewing).catch((err: Error) => setFailure(err.message))}>
                      <PlayerPhoto worldId={worldId} player={row} size={24} />
                      {row.first} {row.last}
                    </Button>
                  </td>
                  <td className="num">{row.age}</td>
                  <td className={`num strong${row.levelRange ? " fb-guess" : ""}`}>{levelText(row)}</td>
                  {source !== "free" && <td><ClubLabel club={row.club === null ? undefined : clubs.get(row.club)} size={16} short /></td>}
                  {source !== "free" && <td className="num">{row.fee === null ? "–" : money(row.fee)}</td>}
                  <td className="num">{money(row.askWage)}</td>
                  <td className="num">
                    {row.refusal === "otherMember" ? (
                      <Button variant="secondary" className="fb-row-button" disabled={busy || !data.window} onClick={() => setBidding(row)}>{t("football.shared.bid")}</Button>
                    ) : row.refusal ? (
                      <span className="muted fb-refusal">{refusal(row.refusal)}</span>
                    ) : (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => setTalking({ id: row.id, kind: "join" })}>
                        {row.club === null ? t("football.transfers.sign") : t("football.transfers.talk")}
                      </Button>
                    )}
                    {row.club !== null && row.loanRefusal === null && (
                      <Button variant="text" className="fb-row-button" disabled={busy} onClick={() => setBorrowing(row)}>{t("football.transfers.borrow")}</Button>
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
                <th>{t("football.player.contract")}</th>
                <th className="num">{t("football.transfers.asking")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.mine.map((row) => (
                <tr key={row.id}>
                  <td><span className={`fb-pos is-${row.position}`}>{t(`football.positions.${row.position}`)}</span></td>
                  <td>
                    <PlayerPhoto worldId={worldId} player={row} size={24} />
                    {row.first} {row.last}
                    {row.loanFrom !== null && <span className="fb-tag">{t("football.transfers.loanTag")}</span>}
                    {row.forLoan && <span className="fb-tag">{t("football.transfers.forLoanTag")}</span>}
                  </td>
                  <td className="num">{row.age}</td>
                  <td className="num strong">{row.level.toFixed(1)}</td>
                  <td className="num">{money(row.value)}</td>
                  <td className={row.until <= data.season ? "is-bad" : ""}>
                    {row.until <= data.season ? t("football.transfers.ending") : t("football.transfers.until", { season: row.until })}
                  </td>
                  <td className="num">{row.listed === null ? "–" : money(row.listed)}</td>
                  <td className="num fb-row-actions">
                    {row.loanFrom === null && <>
                    {row.canRenew && <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => setTalking({ id: row.id, kind: "renew" })}>{t("football.transfers.renew")}</Button>}
                    {row.listed === null ? (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => setListing(row)}>{t("football.transfers.list")}</Button>
                    ) : (
                      <Button variant="secondary" className="fb-row-button" disabled={busy} onClick={() => act(() => footballApi.setListed(worldId, row.id, null), t("football.transfers.unlisted", { player: row.last }))}>{t("football.transfers.unlist")}</Button>
                    )}
                    <Button
                      variant="text"
                      className="fb-row-button"
                      disabled={busy}
                      onClick={() => act(
                        () => footballApi.offerForLoan(worldId, row.id, !row.forLoan),
                        t(row.forLoan ? "football.transfers.unofferedForLoan" : "football.transfers.offeredForLoan", { player: row.last })
                      )}
                    >
                      {row.forLoan ? t("football.transfers.unoffer") : t("football.transfers.offerLoan")}
                    </Button>
                    <Button variant="text" className="fb-row-button" disabled={busy || data.squadSize <= data.squadFloor} onClick={() => setReleasing(row)}>{t("football.transfers.release")}</Button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {data.loanedOut.length > 0 && (
        <article className="fb-card">
          <h2>{t("football.transfers.loanedOut")}</h2>
          <p className="muted">{t("football.transfers.loanedOutLead")}</p>
          <ul className="fb-list">
            {data.loanedOut.map((row) => (
              <li key={row.id} className="fb-bid">
                <span>
                  {row.first} {row.last} · <ClubLabel club={row.club === null ? undefined : clubs.get(row.club)} size={16} short /> ·{" "}
                  <span className={row.until <= data.season ? "is-bad" : ""}>{row.until <= data.season ? t("football.transfers.ending") : t("football.transfers.until", { season: row.until })}</span>
                </span>
                {row.canRenew && <Button variant="secondary" disabled={busy} onClick={() => setTalking({ id: row.id, kind: "renew" })}>{t("football.transfers.renew")}</Button>}
              </li>
            ))}
          </ul>
        </article>
      )}

      {viewing && (
        <PlayerDialog
          worldId={worldId}
          player={viewing}
          onClose={close}
          scout={{
            cost: data.scoutCost,
            busy,
            onScout: async () => {
              let report: PlayerView | null = null;
              await act(async () => {
                report = (await footballApi.scout(worldId, viewing.id)).player;
              }, t("football.player.scouted", { player: viewing.last, cost: money(data.scoutCost) }));
              if (report) setViewing(report);
            }
          }}
        />
      )}

      {borrowing && (
        <Dialog
          title={t("football.transfers.borrowTitle", { player: `${borrowing.first} ${borrowing.last}`, club: borrowing.club !== null && clubs.get(borrowing.club) ? name(clubs.get(borrowing.club)!.name) : "" })}
          confirmLabel={busy ? t("football.transfers.borrowing") : t("football.transfers.borrowConfirm")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={close}
          onConfirm={async () => {
            await act(() => footballApi.borrow(worldId, borrowing.id), t("football.transfers.borrowed", { player: borrowing.last }));
            close();
          }}
        >
          <p>{t("football.transfers.borrowBody", { wage: money(borrowing.wage), max: data.loans.maxIn })}</p>
        </Dialog>
      )}

      {talking && (
        <TalksDialog
          worldId={worldId}
          playerId={talking.id}
          kind={talking.kind}
          onClose={() => {
            close();
            // Talks move the world (tries, an agreed fee) even when nothing is signed.
            setChanged((n) => n + 1);
          }}
          onDone={(message) => {
            close();
            setFailure(null);
            setNotice(message);
            setChanged((n) => n + 1);
            onChanged();
          }}
        />
      )}

      {bidding && (
        <BidDialog
          row={bidding}
          club={bidding.club !== null && clubs.get(bidding.club) ? name(clubs.get(bidding.club)!.name) : ""}
          busy={busy}
          onClose={() => setBidding(null)}
          onBid={async (fee) => {
            const done = await act(() => footballApi.memberBid(worldId, bidding.id, fee), t("football.shared.bidSent", { player: `${bidding.first} ${bidding.last}` }));
            if (done) setBidding(null);
          }}
        />
      )}
      {countering && (
        <CounterDialog
          bid={countering}
          club={clubs.get(countering.club) ? name(clubs.get(countering.club)!.name) : ""}
          busy={busy}
          onClose={close}
          onAsk={async (fee) => {
            const club = clubs.get(countering.club) ? name(clubs.get(countering.club)!.name) : "";
            let outcome = "";
            let last = fee;
            await act(async () => {
              const answer = await footballApi.answerBid(worldId, countering.player, countering.club, false, fee);
              outcome = answer.outcome;
              last = answer.fee;
            }, "");
            setNotice(
              outcome === "sold" ? t("football.transfers.sold", { player: countering.playerName, fee: money(fee) })
                : outcome === "final" ? t("football.transfers.finalNotice", { club, fee: money(last) })
                : outcome === "withdrawn" ? t("football.transfers.withdrawnNotice", { club })
                : null
            );
            close();
          }}
        />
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
          title={accepting.loan
            ? t("football.transfers.acceptLoanTitle", { player: accepting.playerName, club: clubs.get(accepting.club) ? name(clubs.get(accepting.club)!.name) : "" })
            : t("football.transfers.acceptTitle", { player: accepting.playerName, fee: money(accepting.fee) })}
          confirmLabel={busy ? t("football.transfers.selling") : accepting.loan ? t("football.transfers.acceptLoanConfirm") : t("football.transfers.acceptConfirm")}
          cancelLabel={t("football.cancel")}
          busy={busy}
          onClose={close}
          onConfirm={async () => {
            const club = clubs.get(accepting.club) ? name(clubs.get(accepting.club)!.name) : "";
            await act(
              () => footballApi.answerBid(worldId, accepting.player, accepting.club, true),
              accepting.loan ? t("football.transfers.loanAccepted", { player: accepting.playerName, club }) : t("football.transfers.sold", { player: accepting.playerName, fee: money(accepting.fee) })
            );
            close();
          }}
        >
          <p>{accepting.loan ? t("football.transfers.acceptLoanBody") : t("football.transfers.acceptBody", { club: clubs.get(accepting.club) ? name(clubs.get(accepting.club)!.name) : "" })}</p>
        </Dialog>
      )}
    </div>
  );
}

/** A bid for another member's player: it waits for their answer. */
function BidDialog({ row, club, busy, onClose, onBid }: { row: TransfersView["market"][number]; club: string; busy: boolean; onClose: () => void; onBid: (fee: number) => void }) {
  const { t } = useTranslation();
  const [price, setPrice] = useState(String(Math.round((row.fee ?? row.value) / 1000)));
  const value = Math.max(0, Math.round(Number(price) || 0)) * 1000;
  return (
    <Dialog
      title={t("football.shared.bidTitle", { player: `${row.first} ${row.last}`, club })}
      confirmLabel={t("football.shared.bidConfirm")}
      cancelLabel={t("football.cancel")}
      busy={busy}
      onClose={onClose}
      onConfirm={value > 0 ? () => onBid(value) : undefined}
    >
      <label className="fb-price">
        <span>{t("football.shared.bidLabel")}</span>
        <span className="fb-price-input">
          £<input type="number" min={0} step={5} value={price} onChange={(event) => setPrice(event.target.value)} />k
        </span>
      </label>
      <p className="muted">{t("football.shared.bidHint", { value: money(row.value) })}</p>
    </Dialog>
  );
}

function CounterDialog({ bid, club, busy, onClose, onAsk }: { bid: TransfersView["bids"][number]; club: string; busy: boolean; onClose: () => void; onAsk: (fee: number) => void }) {
  const { t } = useTranslation();
  const [price, setPrice] = useState(String(Math.round((bid.fee * 1.15) / 1000)));
  const value = Math.max(0, Math.round(Number(price) || 0)) * 1000;
  return (
    <Dialog
      title={t("football.transfers.counterTitle", { club, player: bid.playerName })}
      confirmLabel={t("football.transfers.counterConfirm")}
      cancelLabel={t("football.cancel")}
      busy={busy}
      onClose={onClose}
      onConfirm={() => onAsk(value)}
    >
      <label className="fb-price">
        <span>{t("football.transfers.counterLabel")}</span>
        <span className="fb-price-input">
          £<input type="number" min={0} step={5} value={price} onChange={(event) => setPrice(event.target.value)} />k
        </span>
      </label>
      <p className="muted">{t("football.transfers.counterHint", { fee: money(bid.fee) })}</p>
    </Dialog>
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
