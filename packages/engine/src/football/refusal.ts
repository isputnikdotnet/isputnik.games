// Why a move can't happen, for the page to say so: transfers, talks and loans alike.
export type TransferRefusal =
  | "windowClosed" | "ban" | "budget" | "wages" | "squadFull" | "squadFloor"
  | "tooBig" | "tooFarDown" | "notListed" | "notYours" | "halfTime"
  | "notForSale" | "unhappy" | "ambition" | "playingTime" | "talksOff" | "noFee" | "notYet"
  | "onLoan" | "loanLimit" | "notLoanable"
  | "noCoach" | "staffFull" | "coachNotYet" | "askedAlready" | "noCash" | "building" | "cantBuild";

export class TransferRefused extends Error {
  constructor(public code: TransferRefusal) {
    super(code);
    this.name = "TransferRefused";
  }
}
