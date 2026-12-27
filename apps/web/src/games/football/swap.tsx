import { useTranslation } from "react-i18next";
import type { MarketRow } from "./api";
import { money } from "./parts";

// Player swaps (docs/football-plan.md › Player swaps): choosing the player who
// goes the other way, for the talks with a club and for a bid to a member.

/** What one side gives, in words: a player, the cash beside him, or both.
 *  Negative cash is asked for, not paid. */
export function useDealText() {
  const { t } = useTranslation();
  return (cash: number, swap?: string | null) => {
    if (!swap) return money(cash);
    if (cash === 0) return t("football.swap.only", { player: swap });
    return cash > 0 ? t("football.swap.with", { player: swap, cash: money(cash) }) : t("football.swap.asking", { player: swap, cash: money(-cash) });
  };
}

export interface SwapOption {
  row: MarketRow;
  /** What he counts for, or is worth. */
  worth: number;
  /** Why he can't go into the deal, in words. */
  refused?: string;
}

export function SwapPicker({ options, value, disabled, onChange }: { options: SwapOption[]; value: number | null; disabled?: boolean; onChange: (id: number | null) => void }) {
  const { t } = useTranslation();
  return (
    <label className="fb-price fb-swap">
      <span>{t("football.swap.label")}</span>
      <select value={value ?? ""} disabled={disabled} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{t("football.swap.none")}</option>
        {options.map(({ row, worth, refused }) => (
          <option key={row.id} value={row.id} disabled={!!refused}>
            {t(`football.positions.${row.position}`)} · {row.first} {row.last} · {refused ?? money(worth)}
          </option>
        ))}
      </select>
    </label>
  );
}
