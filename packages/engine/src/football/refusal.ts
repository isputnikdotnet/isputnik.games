// Why a move can't happen, for the page to say so: transfers, talks and loans alike.
export type TransferRefusal =
  | "windowClosed" | "ban" | "budget" | "wages" | "squadFull" | "squadFloor"
  | "tooBig" | "tooFarDown" | "notListed" | "notYours" | "halfTime"
  | "notForSale" | "unhappy" | "ambition" | "playingTime" | "talksOff" | "noFee" | "notYet"
  | "onLoan" | "loanLimit" | "notLoanable"
  | "noCoach" | "staffFull" | "coachNotYet" | "askedAlready" | "noCash" | "building" | "cantBuild"
  /** His club is another member's: a bid goes to them (bidForPlayer), no talks. */
  | "otherMember"
  /** Swaps (swaps.ts): promised in another deal; no use to that club; its wage
   *  budget can't take him; too few keepers left; gone since the bid; more
   *  cash asked than the players are worth; the other member's side can't pay. */
  | "held" | "swapNoUse" | "swapWages" | "keepers" | "swapGone" | "swapCash" | "otherSide";

export class TransferRefused extends Error {
  constructor(public code: TransferRefusal) {
    super(code);
    this.name = "TransferRefused";
  }
}
