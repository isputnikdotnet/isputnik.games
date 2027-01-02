import { useMemo, useState, type PointerEvent } from "react";
import { Building, Factory, Landmark, Lightbulb, Plane, PlaneTakeoff, Scale, ShoppingCart, Store, Wallet, type LucideIcon } from "lucide-react";
import { assetsOf, flowsOf, ownedWorth, type Asset, type Flows } from "@isputnik/games-engine/aviation/airline/assets";
import { ageOf, basesOf, lasts, lendable, newRate, rateOf, worth, type State } from "@isputnik/games-engine/aviation/airline/game";
import { keepsOf } from "@isputnik/games-engine/aviation/airline/goals";
import { leaseOf } from "@isputnik/games-engine/aviation/airline/makers";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { ownedPart } from "@isputnik/games-engine/aviation/airline/staff";
import type { Desk } from "./Headquarters";
import type { Tab } from "./Menu";
import { dateFirst, gain, sum, tone } from "./airline-money";
import { cabinNameOf } from "./cabin-words";
import { t } from "./text";
import { cityName } from "./words";

const rounded = (percent: number): number => Math.round(percent * 10) / 10;
const TWO_YEARS = 24;

/** What the airline has in the bank, what it owns and owes, and where its money comes from and goes. */
export function MoneyPage({ desk, onTab }: { desk: Desk; onTab: (tab: Tab) => void }) {
  const { founding, home, state } = desk;
  const assets = useMemo(() => assetsOf(state, home.country), [state, home.country]);
  const owes = state.loan + state.claim;
  const value = worth(state, home.country);
  const crews = ownedPart(state);
  const yours = keepsOf(founding, state) * (1 - crews);
  return (
    <>
      <div className="wealth">
        <div><Wallet aria-hidden /><small>{t("hq.inBank")}</small><b className={state.cash < 0 ? "down" : undefined}>{sum(state.cash)}</b></div>
        <div><i aria-hidden>+</i><Plane aria-hidden /><small>{t("wealth.owned")}</small><b>{sum(ownedWorth(state, home.country))}</b></div>
        <div><i aria-hidden>−</i><Landmark aria-hidden /><small>{t("wealth.owed")}</small><b>{sum(owes)}</b></div>
        <div className="is-total"><i aria-hidden>=</i><Scale aria-hidden /><small>{t("office.worth")}</small><b className={value < 0 ? "down" : undefined}>{sum(value)}</b></div>
      </div>
      <p className="hint wealth-parts">{t("wealth.yours", { percent: rounded(yours), sum: sum((value * yours) / 100) })}{crews > 0 && <> {t("wealth.crews", { percent: rounded(crews * 100), sum: sum(Math.max(0, value) * crews) })}</>}</p>
      <div className="wealth-columns">
        <div><Owned state={state} assets={assets} onTab={onTab} /><Loan desk={desk} /></div>
        <div><BankLine state={state} began={founding.cash} /><FlowTable state={state} began={founding.cash} /></div>
      </div>
    </>
  );
}

const ICONS: Record<Asset["kind"], LucideIcon> = { aircraft: Plane, order: ShoppingCart, terminal: Building, airline: Store, factory: Factory, line: PlaneTakeoff, project: Lightbulb };
const PAGES: Record<Asset["kind"], Tab> = { aircraft: "fleet", order: "fleet", terminal: "terminals", airline: "airlines", factory: "factory", line: "factory", project: "factory" };
function assetWords(state: State, asset: Asset): { title: string; note?: string } {
  switch (asset.kind) {
    case "aircraft": { const years = Math.floor(ageOf(state, asset.model)); return { title: `${asset.count} × ${modelOf(asset.model).name}`, note: `${cabinNameOf(state.cabins, asset.model)}. ${years > 0 ? t("wealth.age", { count: years }) : t("wealth.new")}` }; }
    case "order": return { title: `${asset.count} × ${modelOf(asset.model).name}`, note: t("wealth.ordered") };
    case "terminal": return { title: t("office.uses.terminal", { what: cityName(asset.city) }) };
    case "airline": return { title: asset.name, note: t(state.bought.find(({ name }) => name === asset.name)?.own ? "takeOver.stage.own" : "wealth.bought") };
    case "factory": return { title: t("wealth.factory"), note: state.factory && state.factory.owed > 0.0005 ? t("wealth.investors", { sum: sum(state.factory.owed) }) : undefined };
    case "line": return { title: modelOf(asset.model).name, note: t("wealth.line") };
    case "project": return { title: t("wealth.project"), note: t("wealth.projectNote") };
  }
}

function Owned({ state, assets, onTab }: { state: State; assets: Asset[]; onTab: (tab: Tab) => void }) {
  const rented = state.fleet.filter((each) => each.rented > 0);
  const gone = [basesOf(state).length > 0 && t("wealth.bases"), state.lounges.length + state.outposts.length > 0 && t("wealth.lounges"), state.schools.length > 0 && t("wealth.schools")].filter((each) => each !== false);
  return (
    <section className="block wealth-list">
      <h2>{t("wealth.what")}</h2>
      {assets.length === 0 && <p className="hint">{t("wealth.nothing")}</p>}
      {assets.length > 0 && <ul>{assets.map((asset, at) => {
        const Icon = ICONS[asset.kind];
        const { title, note } = assetWords(state, asset);
        // The factory has a page once there is one.
        const page = PAGES[asset.kind] === "factory" && !state.factory ? "makers" : PAGES[asset.kind];
        return <li key={at}><button type="button" onClick={() => onTab(page)}><Icon aria-hidden /><span>{title}{note && <small>{note}</small>}</span><b>{sum(asset.worth)}</b></button></li>;
      })}</ul>}
      {rented.length > 0 && <>
        <h3>{t("wealth.rented")}</h3>
        <ul>{rented.map(({ model, rented: count }) => <li key={model}><button type="button" onClick={() => onTab("fleet")}><Plane aria-hidden /><span>{count} × {modelOf(model).name}<small>{cabinNameOf(state.cabins, model)}</small></span><b className="is-soft">{t("wealth.aMonth", { sum: sum(-count * leaseOf(state, model)) })}</b></button></li>)}</ul>
      </>}
      {assets.length > 0 && <p className="hint">{t("wealth.today")}</p>}
      {gone.length > 0 && <p className="hint">{t("wealth.gone", { what: gone.join(", ") })}</p>}
    </section>
  );
}

/** Two sums to choose from: a part of what the bank would lend, and all of it. */
export function Lend({ desk: { founding, state, act } }: { desk: Desk }) {
  const most = lendable(state);
  if (most < 1) return null;
  const step = most >= 200 ? 50 : most >= 50 ? 20 : most >= 20 ? 10 : 5;
  return (
    <>
      <p className="hint">{t("office.lends", { sum: sum(most), percent: rounded(newRate(founding)) })}</p>
      <div className="go lend">{[...new Set([Math.min(step, most), most])].map((each) => <button key={each} type="button" className="plain bordered" onClick={() => act({ do: "borrow", sum: each })}>{t("office.borrow", { sum: sum(each) })}</button>)}</div>
    </>
  );
}

function Loan({ desk }: { desk: Desk }) {
  const { founding, home, state, act } = desk;
  // When the money runs out, the warning at the top offers the loan.
  const warned = state.cash < 0 || lasts(founding, home, state) !== null;
  const lends = !warned && lendable(state) >= 1;
  const some = Math.min(5, state.loan);
  return (
    <section className="block">
      <h2>{t("wealth.bank")}</h2>
      {state.loan + state.claim > 0 ? (
        <dl className="figures">
          {state.loan > 0 && <div><dt>{t("office.loan", { percent: rounded(rateOf(founding, state)) })}</dt><dd>{sum(state.loan)}</dd></div>}
          {state.claim > 0 && <div><dt>{t("wealth.claim")}</dt><dd>{sum(state.claim)}</dd></div>}
        </dl>
      ) : <p className="hint">{t("wealth.noDebt")}</p>}
      {state.loan > 0 && <div className="go lend">
        <button type="button" className="plain bordered" disabled={state.cash < some} onClick={() => act({ do: "repay", sum: 5 })}>{t("office.payBack", { sum: sum(some) })}</button>
        {state.loan > 5 && state.cash >= state.loan && <button type="button" className="plain bordered" onClick={() => act({ do: "repay", sum: state.loan })}>{t("office.payAll")}</button>}
      </div>}
      {lends && <Lend desk={desk} />}
    </section>
  );
}

/** Round steps for the scale, three or four of them, always with nothing on it. */
export function scaleOf(values: readonly number[]): number[] {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const rough = (high - low || 1) / 3;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((each) => each * ten).find((each) => each >= rough)!;
  const ticks: number[] = [];
  for (let at = Math.floor(low / step + 1e-9); at <= Math.ceil(high / step - 1e-9); at++) ticks.push(at * step);
  return ticks;
}

/** What was in the bank at the start of each month, up to today. */
function BankLine({ state, began }: { state: State; began: number }) {
  const [all, setAll] = useState(false);
  const [near, setNear] = useState<number | null>(null);
  const whole = [{ month: 0, cash: began }, ...state.history.slice(0, -1).map(({ month, cash }) => ({ month, cash })), ...(state.history.length ? [{ month: state.month, cash: state.cash }] : [])];
  const points = all ? whole : whole.slice(-TWO_YEARS - 1);
  if (points.length < 2) return <section className="block"><h2>{t("wealth.line24")}</h2><p className="hint">{t("wealth.soon")}</p></section>;
  const ticks = scaleOf(points.map(({ cash }) => cash));
  const [low, high] = [ticks[0]!, ticks.at(-1)!];
  const x = (at: number): number => (at / (points.length - 1)) * 100;
  const y = (cash: number): number => ((high - cash) / (high - low)) * 100;
  const path = points.map(({ cash }, at) => `${at ? "L" : "M"}${x(at).toFixed(2)} ${y(cash).toFixed(2)}`).join("");
  const find = (event: PointerEvent<HTMLDivElement>): void => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setNear(Math.max(0, Math.min(points.length - 1, Math.round(((event.clientX - left) / width) * (points.length - 1)))));
  };
  const shown = points[near ?? points.length - 1] ?? points.at(-1)!;
  const at = points.indexOf(shown);
  return (
    <section className="block">
      <header className="bank-head"><h2>{t("wealth.line24")}</h2>
        {whole.length > TWO_YEARS + 1 && <div role="group" aria-label={t("wealth.line24")}>{[false, true].map((each) => <button key={String(each)} type="button" aria-pressed={all === each} onClick={() => { setNear(null); setAll(each); }}>{t(each ? "wealth.always" : "wealth.years2")}</button>)}</div>}
      </header>
      <p className="bank-now"><b className={shown.cash < 0 ? "down" : undefined}>{sum(shown.cash)}</b> <small>{dateFirst(shown.month)}</small></p>
      <div className="bank-line" role="img" aria-label={t("wealth.chart", { from: dateFirst(points[0]!.month), first: sum(points[0]!.cash), last: sum(state.cash) })}>
        <div className="scale" aria-hidden>{ticks.map((tick) => <span key={tick} style={{ top: `${y(tick)}%` }}>{sum(tick)}</span>)}</div>
        <div className="plot" onPointerMove={find} onPointerDown={find} onPointerLeave={() => setNear(null)}>
          {ticks.map((tick) => <hr key={tick} className={tick === 0 ? "is-nothing" : undefined} style={{ top: `${y(tick)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path className="fill" d={`${path}L100 ${y(0)}L0 ${y(0)}Z`} /><path className="line" d={path} /></svg>
          {near !== null && <i className="cross" style={{ left: `${x(at)}%` }} />}
          <i className="dot" style={{ left: `${x(at)}%`, top: `${y(shown.cash)}%` }} />
        </div>
        <div className="dates" aria-hidden><span>{dateFirst(points[0]!.month)}</span><span>{dateFirst(points.at(-1)!.month)}</span></div>
      </div>
      <details className="past"><summary>{t("wealth.table")}</summary>
        <div className="money-table"><table><thead><tr><th scope="col">{t("wealth.month")}</th><th scope="col">{t("office.profit")}</th><th scope="col">{t("hq.inBank")}</th></tr></thead>
          <tbody>{state.history.slice(all ? 0 : -TWO_YEARS).reverse().map(({ month, profit, cash }) => <tr key={month}><th scope="row">{dateFirst(month - 1)}</th><td className={tone(profit)}>{gain(profit)}</td><td>{sum(cash)}</td></tr>)}</tbody></table></div>
      </details>
    </section>
  );
}

/** Where the money came from and went: last month beside the last year. */
function FlowTable({ state, began }: { state: State; began: number }) {
  const month = flowsOf(state, 1, began);
  const year = flowsOf(state, 12, began);
  if (!month || !year) return null;
  const both = year.months > 1 ? [month, year] : [month];
  type Row = { title: string; of: (flows: Flows) => number };
  const came: Row[] = [
    { title: t("tickets"), of: ({ total }) => total.income - total.sales }, { title: t("board.sales"), of: ({ total }) => total.sales }, { title: t("terminal.shops.title"), of: ({ total }) => total.shops }, { title: t("takeOver.income"), of: ({ total }) => total.airlines },
    { title: t("wealth.aid"), of: ({ total }) => total.aid }, { title: t("office.makers"), of: ({ total }) => total.makers }
  ];
  const went: Row[] = [
    { title: t("office.flying"), of: ({ total }) => -total.flying }, { title: t("office.rent"), of: ({ total }) => -total.rent }, { title: t("office.desk"), of: ({ total }) => -total.office },
    { title: t("office.brand"), of: ({ total }) => -total.brand }, { title: t("office.staff"), of: ({ total }) => -total.staff }, { title: t("office.models"), of: ({ total }) => -total.models },
    { title: t("office.rush"), of: ({ total }) => -total.rush }, { title: t("office.interest"), of: ({ total }) => -total.interest }, { title: t("office.back"), of: ({ total }) => -total.back }, { title: t("wealth.tax"), of: ({ total }) => -total.tax }
  ];
  const beside: Row[] = [{ title: t("wealth.develop"), of: ({ total }) => -total.develop }, { title: t("wealth.once"), of: ({ once }) => once }];
  const rows = (of: Row[]) => of.filter((row) => both.some((flows) => Math.abs(row.of(flows)) > 0.0005)).map((row) => <tr key={row.title}><th scope="row">{row.title}</th>{both.map((flows, at) => <td key={at}>{sum(row.of(flows))}</td>)}</tr>);
  const total = (title: string, of: Row["of"]) => <tr className="sum"><th scope="row">{title}</th>{both.map((flows, at) => <td key={at} className={tone(of(flows))}>{gain(of(flows))}</td>)}</tr>;
  return (
    <section className="block">
      <h2>{t("wealth.flows")}</h2>
      <div className="money-table"><table>
        <thead><tr><td /><th scope="col">{t("wealth.lastMonth")}</th>{both.length > 1 && <th scope="col">{t("wealth.lastMonths", { count: year.months })}</th>}</tr></thead>
        <tbody>{rows(came)}</tbody><tbody>{rows(went)}</tbody>
        <tbody>{total(t("office.profit"), ({ total: { profit } }) => profit)}{rows(beside)}{total(t("wealth.change"), ({ change }) => change)}</tbody>
      </table></div>
    </section>
  );
}
