// Football Dynasty's engine (docs/football-plan.md): a world of 92 clubs in
// four tiers, a seeded possession-chain match engine, and the season around it.
export * from "./types.js";
export { createWorld, groundCapacity, valueFor, wageFor, TIER_LEVEL, TIER_SIZES } from "./generate.js";
export { CUP_DATES, CUP_ROUNDS, CUPS, DATE_DAYS, LEAGUE_AT, LEAGUE_DATES, PLAYOFF_DATES, SEASON_DATES, dateKind, isMidweek, leagueBefore, roundRobin, tierDates, windowOpen, type Cup, type DateKind } from "./calendar.js";
export { ACADEMY_COST, ACADEMY_MAX, academyLevel, prospectCount, prospectSpread, releaseProspect, signProspect } from "./academy.js";
export { CUP_PRIZE, cupResults, drawCups, matchWinner, nextCupRound, upgradeWorld } from "./cups.js";
export { POSITION_WEIGHTS, FORMATION_SLOTS, bestPosition, playerLevel, positionRating, type Lane, type Slot, type Unit } from "./ratings.js";
export {
  ACTION, SHOT, aiHalfTime, applyChanges, applyHalfTime, emptyStats, playMatch, playPeriod, startMatch, summarize,
  type ActionKind, type HalfTimeChanges, type Hint, type MatchInput, type MatchPhase, type MatchSide, type MatchState, type SideIndex, type Step
} from "./match.js";
export { available, pickLineup, setBudgets, squadOf, styleTactics } from "./ai.js";
export { attendance, expectedIncome, prizeMoney, upkeep, weeklyWages, TICKET_PRICE, TV_MONEY } from "./finance.js";
export { SQUAD_FLOOR, SQUAD_MAX, askingWage, groupOf, marketValue, paySellOn } from "./market.js";
export { heldFor, sellOnOwed, swapFor, type SwapView } from "./swaps.js";
export {
  SELL_ON_SHARES, ambitionOf, askingPrice, blockedFor, callOff, canRenew, demandFor, haggle, joinDemand, marketIndex, maxYears, naturalTier, offerFee, offerRenewal, offerTerms,
  roleAt, talkFor, wageForYears, wageGuide, windowKey, type Answer, type Demand, type MarketIndex, type Role
} from "./contracts.js";
export { acceptJob, declineJobs, ensureObjectives, judge, leaveWorld, objectiveFor, offerJobs, type BoardState, type Career, type JobOffers, type Objective, type ObjectiveKind, type Outcome, type Verdict } from "./board.js";
export { TransferRefused, acceptBid, bidForPlayer, withdrawBid, buy, counterBid, declineBid, release, releaseCost, setListed, termsFor, transferList, type Listing, type Terms, type TransferRefusal } from "./transfers.js";
export { AUTO_UP, DOWN, PLAYOFF_PLACES, clubById, clubOffers, leagueTable, matchInput, matchSide, nextFixtureOf, changeMatch, featuredFixture, finishMatch, matchAt, observe, playDate, playSeason, resumeDate, resumeMatch, takeClub, tieWinner, type DateResult, type PlayOptions } from "./season.js";
export { LOANS_IN, LOANS_OUT, borrow, endLoans, loanRefusal, loanedOut, setForLoan } from "./loans.js";
export { develop, newGeneration } from "./development.js";
export { TRAINING_MAX, aiBuild, buildDate, buildSummer, crowdLimit, defaultTraining, quote, seatsInUse, sideSeats, startWorks, trainingLevel, type Project, type Works } from "./ground.js";
export { askBoard, canAsk, confidenceOf, headroom, moveBudget, outlookOf, weeksLeft, type BoardAnswer, type BudgetKind, type Outlook } from "./requests.js";
export { SCOUT_COST, estimate, isKnown, scout, type Estimate } from "./scouting.js";
export {
  COACH_SKILLS, DEFAULT_TRAINING, FOCUS_ATTRIBUTES, STAFF_MAX, benchFactor, coachingOf, declineFactor, dismissCoach, dismissCost, ensureCoaches, freeCoaches,
  growthFactor, hireCoach, injuryFactor, moraleTarget, recoveryFactor, renewCoach, setTraining, staffOf, type CoachSkill, type Coaching
} from "./training.js";
export { Rng, deriveSeed, rngFor } from "./rng.js";
export { ROSTER_CAPACITY_MAX, ROSTER_FORMAT, ROSTER_SQUAD, ROSTER_VERSION, applyRoster, checkRoster, photoName, standsFor, type Roster, type RosterClub, type RosterName, type RosterPlayer, type RosterProblem } from "./roster.js";
export { SEAT_KEYS, addSeat, asClubOf, eachSeat, focus, isMemberClub, memberClubs, members, removeSeat, type Seat } from "./seats.js";
export { NATIONS } from "./data.js";
