// The aircraft as its designer wrote it. Everything else — weights, range, the
// 3D shape — is worked out from this one record. SI units, angles in degrees.

export type Material = "aluminium" | "lithium" | "composite";
export type WingTip = "none" | "winglet" | "raked";
export type EnginePlace = "wing" | "tail";

export interface Livery {
  base: string;
  accent: string;
  tail: string;
  belly: string;
  title: string;
}

export interface Design {
  name: string;
  /** Fuselage, metres. */
  length: number;
  diameter: number;
  material: Material;
  /** Wing: span in metres, area in m², sweep at the quarter chord. */
  span: number;
  area: number;
  sweep: number;
  tip: WingTip;
  engine: string;
  engines: 2 | 4;
  place: EnginePlace;
  cruiseMach: number;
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
  /** Take-off thrust of one, kN. */
  thrust: number;
  /** Fan diameter, m. */
  fan: number;
  /** Bare weight of one, kg. */
  weight: number;
  /** Fuel burn at Mach 0.8, kg of fuel an hour for each kg of thrust. */
  sfc: number;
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
  | "narrowWing";
