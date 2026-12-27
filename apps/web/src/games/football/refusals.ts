import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";

// The market's refusals in words, for the Transfers page and the talks.

const KNOWN_REFUSALS = new Set([
  "windowClosed", "ban", "budget", "wages", "squadFull", "squadFloor", "tooBig", "tooFarDown", "notListed", "notYours", "halfTime", "priceChanged",
  "notForSale", "unhappy", "ambition", "playingTime", "talksOff", "noFee", "notYet", "onLoan", "loanLimit", "notLoanable", "noCoach", "staffFull", "coachNotYet", "askedAlready", "noCash", "building", "cantBuild", "otherMember",
  "held", "swapNoUse", "swapWages", "keepers", "swapGone", "swapCash", "otherSide"
]);
export const WONT_COME = new Set(["tooBig", "tooFarDown", "notForSale"]);

/** A server refusal in words, when it is one of the rules'. */
export function useRefusal() {
  const { t } = useTranslation();
  return (code: string) => (KNOWN_REFUSALS.has(code) ? t(`football.transfers.refused.${code as Football.TransferRefusal | "priceChanged"}`) : code);
}
