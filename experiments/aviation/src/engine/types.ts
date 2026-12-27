// The aircraft as its designer wrote it. Everything else — weights, range, the
// 3D shape — is worked out from this one record. SI units, angles in degrees.

export type Material = "aluminium" | "lithium" | "composite";
export type WingTip = "none" | "winglet" | "raked";
/** "buried" sets them into the tail; a blended body carries them on "top". */
export type EnginePlace = "wing" | "tail" | "buried" | "top";
export type Tech = "proven" | "modern" | "bold";
export type Body = "tube" | "blended";

export interface Livery {
  base: string;
  accent: string;
  tail: string;
  belly: string;
  title: string;
}

export interface Design {
  name: string;
  body: Body;
  /** A thin high wing held up by a strut from the belly. */
  strut: boolean;
  /** Fuselage, metres. A blended body is three times this wide. */
  length: number;
  diameter: number;
  material: Material;
  /** Wing: span in metres, area in m², sweep at the quarter chord. */
  span: number;
  area: number;
  sweep: number;
  tip: WingTip;
  /** One a maker sells, or OWN: developed for this aircraft. */
  engine: string;
  /** The aircraft's own engine: thrust in kN and how far it reaches. */
  ownThrust: number;
  ownTech: Tech;
  engines: 2 | 4;
  place: EnginePlace;
  cruiseMach: number;
  /** How far it must fly with every seat taken, km. The fuel follows from it. */
  distance: number;
  /** How many will be built: development is shared between them. */
  fleet: number;
  /** How full the tanks are filled at take-off, 0–1. */
  fuelFill: number;
  businessRows: number;
  /** Economy: distance between rows and seat width, inches as airlines say it. */
  pitch: number;
  seatWidth: number;
  livery: Livery;
}

export interface EngineSpec {
  id: string;
  name: string;
  maker: string;
  /** What one costs, millions of dollars. */
  price: number;
  /** Take-off thrust of one, kN. */
  thrust: number;
  /** Fan diameter, m. */
  fan: number;
  /** Bare weight of one, kg. */
  weight: number;
  /** Fuel burn at Mach 0.8, kg of fuel an hour for each kg of thrust. */
  sfc: number;
  /** Turns in the open, without a cowl: future technology. */
  open?: boolean;
}

export type Severity = "advice" | "warning" | "error";

/** A finding: a code and its figures. The words belong to the screen. */
export interface Finding {
  code: FindingCode;
  severity: Severity;
  values: Record<string, number>;
}

export type FindingCode =
  | "cannotFly"
  | "noRange"
  | "tooShort"
  | "lowThrust"
  | "longRunway"
  | "tooFast"
  | "slender"
  | "stubby"
  | "tailEngines"
  | "bigGate"
  | "fanTooBig"
  | "highWingLoad"
  | "heavyLift"
  | "noSeats"
  | "narrowWing"
  | "openTooFast"
  | "buriedTooBig";
