import { engineOf } from "./catalog.ts";
import type { Design } from "./types.ts";

// Where everything sits. The 3D aircraft, the cabin plan and the weights all
// read this, so the picture can't disagree with the numbers. x runs from the
// nose (0) to the tail, y up from the fuselage's centre line, z to the side.

export const TAPER = 0.26;
export const DIHEDRAL = 5.5;
const rad = (deg: number): number => (deg * Math.PI) / 180;

export interface Layout {
  radius: number;
  noseLength: number;
  tailLength: number;
  rootChord: number;
  tipChord: number;
  meanChord: number;
  /** Leading edge of the wing at the centre line, and its sweep's tangent. */
  wingX: number;
  wingY: number;
  leadingSlope: number;
  aspect: number;
  /** Wing thickness against its chord, averaged. */
  thickness: number;
  finArea: number;
  finHeight: number;
  stabArea: number;
  stabSpan: number;
  tTail: boolean;
  engines: { x: number; y: number; z: number }[];
  nacelleRadius: number;
  nacelleLength: number;
  /** The ground, below the centre line. */
  ground: number;
  noseGearX: number;
  mainGearX: number;
  mainGearZ: number;
}

/** Chord of the plain (unkinked) wing at a share of the half span. */
export function chordAt(layout: Layout, share: number): number {
  return layout.rootChord + (layout.tipChord - layout.rootChord) * share;
}

export function layoutOf(design: Design): Layout {
  const engine = engineOf(design.engine);
  const radius = design.diameter / 2;
  const half = design.span / 2;
  const noseLength = Math.min(design.diameter * 1.45, design.length * 0.25);
  const tailLength = Math.min(design.diameter * 3.1, design.length * 0.42);

  const rootChord = (2 * design.area) / (design.span * (1 + TAPER));
  const tipChord = rootChord * TAPER;
  const meanChord = (2 / 3) * rootChord * ((1 + TAPER + TAPER * TAPER) / (1 + TAPER));
  const leadingSlope = Math.tan(rad(design.sweep)) + (0.25 * (rootChord - tipChord)) / half;
  const meanZ = (half / 3) * ((1 + 2 * TAPER) / (1 + TAPER));
  const onTail = design.place === "tail";
  // The mean chord's quarter point sits where the aircraft balances: further
  // back when the engines hang on the tail.
  const balance = design.length * (onTail ? 0.55 : 0.475);
  const wingX = Math.max(noseLength * 0.8, balance - 0.25 * meanChord - meanZ * leadingSlope);
  const wingY = -radius * 0.62;

  const arm = Math.max(design.length * 0.42, 5);
  const finArea = Math.min((0.085 * design.area * design.span) / arm, design.length * 1.6);
  const stabArea = Math.min((1.0 * design.area * meanChord) / arm, design.area * 0.42);
  const finHeight = Math.sqrt(finArea * (onTail ? 1.15 : 1.65));
  const stabSpan = Math.sqrt(stabArea * 4.8);

  const nacelleRadius = engine.fan * 0.62;
  const nacelleLength = engine.fan * 1.85;
  const engines: Layout["engines"] = [];
  if (onTail) {
    const x = design.length - tailLength * 0.93 - nacelleLength * 0.35;
    for (const side of [-1, 1]) {
      engines.push({ x, y: radius * 0.38, z: side * (radius * 0.95 + nacelleRadius * 1.25) });
      if (design.engines === 4) engines.push({ x, y: radius * 0.38, z: side * (radius * 0.95 + nacelleRadius * 3.4) });
    }
  } else {
    const shares = design.engines === 4 ? [0.34, 0.62] : [0.33];
    for (const share of shares) {
      const z = Math.max(share * half, radius + nacelleRadius * 1.5);
      const edge = wingX + z * leadingSlope;
      const y = wingY + z * Math.tan(rad(DIHEDRAL)) - nacelleRadius * 1.12;
      for (const side of [-1, 1]) engines.push({ x: edge - nacelleLength * 0.74, y, z: side * z });
    }
  }
  const lowest = Math.min(-radius - 0.42 * radius ** 0.5 - 0.75, ...engines.map((at) => at.y - nacelleRadius * 1.08 - 0.5));

  const layout: Layout = {
    radius, noseLength, tailLength, rootChord, tipChord, meanChord, wingX, wingY, leadingSlope,
    aspect: (design.span * design.span) / design.area,
    thickness: 0.128 - 0.0004 * design.sweep,
    finArea, finHeight, stabArea, stabSpan, tTail: onTail,
    engines, nacelleRadius, nacelleLength,
    ground: lowest,
    noseGearX: noseLength * 0.92,
    mainGearX: balance + 0.27 * meanChord,
    mainGearZ: Math.max(radius * 1.05 + 0.5, Math.min(half * 0.19, radius * 1.75))
  };
  return layout;
}

/** The fuselage's outline at x: top, bottom and half width about the centre line. */
export function sectionAt(design: Design, layout: Layout, x: number): { top: number; bottom: number; half: number } {
  const { radius: r, noseLength, tailLength } = layout;
  if (x < noseLength) {
    const back = 1 - Math.max(x, 0) / noseLength;
    const tip = -0.3 * r;
    return {
      top: tip + (r - tip) * (1 - back ** 1.95) ** 0.72,
      bottom: tip + (-r - tip) * (1 - back ** 2.3) ** 0.56,
      half: r * (1 - back ** 2.15) ** 0.58
    };
  }
  const start = design.length - tailLength;
  if (x > start) {
    const s = Math.min((x - start) / tailLength, 1);
    // The last few per cent round off to a closed end.
    const close = s > 0.965 ? Math.sqrt(Math.max(0, 1 - ((s - 0.965) / 0.035) ** 2)) : 1;
    const top = r * (1 - 0.22 * s ** 2.2);
    const bottom = r * (-1 + 1.5 * s ** 1.65);
    const middle = (top + bottom) / 2;
    const height = ((top - bottom) / 2) * close;
    return { top: middle + height, bottom: middle - height, half: r * (1 - 0.87 * s ** 1.9) * close };
  }
  return { top: r, bottom: -r, half: r };
}
