export * from "./game.js";
export * from "./clock.js";
export * from "./random.js";
export * from "./registry.js";
export * as Dots from "./dots/index.js";
export { dots } from "./dots/index.js";
export type { DotsMove, DotsOptions, DotsState, BoardSize } from "./dots/rules.js";
export * as StarBattle from "./starbattle/index.js";
export { starbattle } from "./starbattle/index.js";
export type { StarBattleMove, StarBattleOptions, StarBattleState, Vessel, FleetKind, LastShot, ShotResult, Phase as StarBattlePhase } from "./starbattle/rules.js";
export * as Chess from "./chess/index.js";
export { chess } from "./chess/index.js";
export type { ChessMove, ChessOptions, ChessState, ChessMoveNote, Promotion } from "./chess/rules.js";
export type { ChessPuzzle, PuzzleLevel, PuzzleType, PuzzleAnswer } from "./chess/puzzles.js";
export type { MoveVerdict } from "./chess/ai.js";
export * as Dominoes from "./dominoes/index.js";
export { dominoes } from "./dominoes/index.js";
export type { DominoesMove, DominoesOptions, DominoesState, Tile, LaidTile, HandResult, End, Target as DominoesTarget } from "./dominoes/rules.js";
export * from "./arcade/game.js";
export * from "./arcade/registry.js";
export * as Sputnik from "./arcade/sputnik/index.js";
export { sputnik } from "./arcade/sputnik/index.js";
export type { SputnikState, SputnikVariant, Rail as SputnikRail, Side as SputnikSide } from "./arcade/sputnik/rules.js";
export * as Torpedo from "./arcade/torpedo/index.js";
export { torpedo } from "./arcade/torpedo/index.js";
export type { TorpedoState, TorpedoVariant, TorpedoInput, Turn as TorpedoTurn, ShipKind, Ship as TorpedoShip, Lane as TorpedoLane, RoundTally } from "./arcade/torpedo/rules.js";

export * as Checkers from "./checkers/index.js";
export { checkers } from "./checkers/index.js";
export type { CheckersState, CheckersMove, CheckersOptions, CheckersPiece } from "./checkers/rules.js";

export * from "./solo.js";
export * as Crossmath from "./crossmath/index.js";
export { crossmath } from "./crossmath/index.js";
export type { CrossmathPuzzle, CrossmathPlay, CrossmathLevel, Op as CrossmathOp, Line as CrossmathLine, Verdict as CrossmathVerdict, Hint as CrossmathHint } from "./crossmath/rules.js";

export * as Football from "./football/index.js";
