// Player swaps (docs/football-plan.md › Player swaps): one of the member's
// players as part of an offer. With an AI club he counts toward the fee by
// what he is worth to that club (contracts.ts › offerFee) and is held for the
// deal once the fee is agreed; between members he goes into the bid, with
// cash either way (transfers.ts › bidForPlayer). Both moves are one step
// (market.ts › exchange).
import { squadOf } from "./ai.js";
import { windowOpen } from "./calendar.js";
import { roleAt, windowKey } from "./contracts.js";
import { weeklyWages } from "./finance.js";
import { askingWage, marketValue } from "./market.js";
import type { TransferRefusal } from "./refusal.js";
import type { Club, Player, World } from "./types.js";

/** What a player counts for, as a share of his value: one who would start
 *  for the club, and one who would only join the squad. */
const WORTH_STARTER = 0.9;
const WORTH_SQUAD = 0.6;
/** A club doesn't give up a keeper that leaves it with fewer. */
const KEEPERS = 2;

const round1000 = (n: number) => Math.round(n / 1000) * 1000;

/** Is the player promised in a deal whose fee is agreed, by any member? He
 *  stays put until those talks end or the window shuts. */
export function heldFor(world: World, playerId: number): number | null {
  if (!windowOpen(world.phase, world.date)) return null;
  const key = windowKey(world);
  for (const seat of [world, ...(world.seats ?? [])]) {
    for (const talk of seat.talks ?? []) {
      if (talk.key === key && !talk.off && talk.fee !== undefined && talk.swap?.player === playerId) return talk.player;
    }
  }
  return null;
}

/** Would `club` be short of keepers after giving `away` and getting `back`? */
export function shortOfKeepers(world: World, clubId: number, away: Player, back: Player): boolean {
  if (!away.positions.GK || back.positions.GK) return false;
  return squadOf(world, clubId).filter((p) => p.positions.GK).length - 1 < KEEPERS;
}

export interface SwapView {
  /** What he counts for toward the fee. */
  worth: number;
  /** Why he can't go into the deal, or null. */
  refusal: TransferRefusal | null;
}

/** What one of the member's players counts for in a deal for `target`, and
 *  whether the AI club that has the target will take him. The club judges him
 *  as he is, and he goes on the wage he would ask in a sale. */
export function swapFor(world: World, mine: Player, target: Player, buyer: Club): SwapView {
  const seller = world.clubs.find((c) => c.id === target.club);
  if (!seller || mine.club !== buyer.id) return { worth: 0, refusal: "notYours" };
  const no = (refusal: TransferRefusal): SwapView => ({ worth: 0, refusal });
  if (mine.loan) return no("onLoan");
  const held = heldFor(world, mine.id);
  if (held !== null && held !== target.id) return no("held");
  if (seller.tier - buyer.tier >= 2) return no("tooFarDown");
  if (seller.transferBan) return no("swapNoUse");
  const role = roleAt(world, mine, seller.id);
  if (role === "fringe") return no("swapNoUse");
  const room = seller.wageBudget - weeklyWages(world, seller.id) + target.contract.wage;
  if (askingWage(world, mine) > Math.max(room, seller.wageBudget * 0.06)) return no("swapWages");
  if (shortOfKeepers(world, buyer.id, mine, target)) return no("keepers");
  if (shortOfKeepers(world, seller.id, target, mine)) return no("swapNoUse");
  const worth = round1000(marketValue(world, mine) * (role === "squad" ? WORTH_SQUAD : WORTH_STARTER));
  return worth > 0 ? { worth, refusal: null } : no("swapNoUse");
}

/** The sell-on share owed in cash when a player goes at a price. */
export function sellOnOwed(player: Player, price: number): number {
  const owed = player.sellOn;
  return owed && owed.club !== player.club ? round1000((price * owed.percent) / 100) : 0;
}
