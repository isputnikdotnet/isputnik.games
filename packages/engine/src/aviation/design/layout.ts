import { engineOf } from "./catalog.js";
import type { Design, EngineSpec, Look, Nose } from "./types.js";

// Where everything sits. The 3D aircraft, the cabin plan and the weights all
// read this, so the picture can't disagree with the numbers. x runs from the
// nose (0) to the tail, y up from the fuselage's centre line, z to the side.

export const TAPER = 0.26;
const rad = (deg: number): number => (deg * Math.PI) / 180;

export interface Layout {
  /** Half the height of the fuselage. */
  radius: number;
  /** The wing's rise towards the tip, degrees. */
  dihedral: number;
  /** What lifts: the wing, and much of a blended body. */
  liftArea: number;
  /** Seen from above, a blended body's own area; 0 for a tube. */
  bodyArea: number;
  /** The span it parks with: a strut-braced wing folds its tips up. */
  gateSpan: number;
  /** Where the strut meets the wing, a share of the half span; 0 without. */
  strutAt: number;
  /** Fins stand here, to each side; 0 is the middle. */
  finZ: number;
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
  /** Set for a drawing only (scene/dress.ts). */
  look?: Look;
}

/** Chord of the plain (unkinked) wing at a share of the half span. */
export function chordAt(layout: Layout, share: number): number {
  return layout.rootChord + (layout.tipChord - layout.rootChord) * share;
}

export function layoutOf(design: Design): Layout {
  if (design.body === "blended") return blendedLayout(design);
  const engine = engineOf(design);
  const radius = design.diameter / 2;
  const half = design.span / 2;
  const noseLength = Math.min(design.diameter * 1.45, design.length * 0.25);
  const tailLength = Math.min(design.diameter * 3.1, design.length * 0.42);

  const rootChord = (2 * design.area) / (design.span * (1 + TAPER));
  const tipChord = rootChord * TAPER;
  const meanChord = (2 / 3) * rootChord * ((1 + TAPER + TAPER * TAPER) / (1 + TAPER));
  const leadingSlope = Math.tan(rad(design.sweep)) + (0.25 * (rootChord - tipChord)) / half;
  const meanZ = (half / 3) * ((1 + 2 * TAPER) / (1 + TAPER));
  const onTail = design.place === "tail" || design.place === "buried";
  const dihedral = design.strut ? 0.5 : 5.5;
  // The mean chord's quarter point sits where the aircraft balances: further
  // back when the engines hang on the tail.
  const balance = design.length * (onTail ? 0.55 : 0.475);
  const wingX = Math.max(noseLength * 0.8, balance - 0.25 * meanChord - meanZ * leadingSlope);
  const wingY = radius * (design.strut ? 0.93 : -0.62);

  const arm = Math.max(design.length * 0.42, 5);
  const finArea = Math.min((0.085 * design.area * design.span) / arm, design.length * 1.6);
  const stabArea = Math.min((1.0 * design.area * meanChord) / arm, design.area * 0.42);
  const finHeight = Math.sqrt(finArea * (onTail || design.strut ? 1.15 : 1.65));
  const stabSpan = Math.sqrt(stabArea * 4.8);

  const { nacelleRadius, nacelleLength } = nacelleOf(engine);
  const engines: Layout["engines"] = [];
  if (design.place === "buried") {
    // Half sunk into the sides of the tail, where they swallow the slow air
    // the fuselage drags along.
    const x = design.length - tailLength * 0.55;
    for (const side of [-1, 1]) for (let each = 0; each < design.engines / 2; each += 1) {
      engines.push({ x, y: radius * 0.52, z: side * (Math.max(radius * 0.5, nacelleRadius * 1.02) + nacelleRadius * 2.05 * each) });
    }
  } else if (onTail) {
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
      const y = wingY + z * Math.tan(rad(dihedral)) - nacelleRadius * 1.12;
      for (const side of [-1, 1]) engines.push({ x: edge - nacelleLength * (design.strut ? 0.95 : 0.74), y, z: side * z });
    }
  }
  const lowest = Math.min(-radius - 0.42 * radius ** 0.5 - 0.75, ...engines.map((at) => at.y - nacelleRadius * 1.08 - 0.5));

  return {
    radius, dihedral, liftArea: design.area, bodyArea: 0, gateSpan: design.span * (design.strut ? 0.75 : 1), strutAt: design.strut ? 0.56 : 0, finZ: 0, noseLength, tailLength, rootChord, tipChord, meanChord, wingX, wingY, leadingSlope,
    aspect: (design.span * design.span) / design.area,
    thickness: (0.128 - 0.0004 * design.sweep) * (design.strut ? 0.88 : 1),
    finArea, finHeight, stabArea, stabSpan, tTail: onTail || design.strut,
    engines, nacelleRadius, nacelleLength,
    ground: lowest,
    noseGearX: noseLength * 0.92,
    mainGearX: balance + 0.27 * meanChord,
    mainGearZ: design.strut ? radius * 1.12 : Math.max(radius * 1.05 + 0.5, Math.min(half * 0.19, radius * 1.75))
  };
}

/** The room an engine takes: its cowl, or the sweep of its open blades. */
function nacelleOf(engine: EngineSpec): { nacelleRadius: number; nacelleLength: number } {
  return engine.open ? { nacelleRadius: engine.fan * 0.5, nacelleLength: engine.fan * 1.25 } : { nacelleRadius: engine.fan * 0.62, nacelleLength: engine.fan * 1.85 };
}

export const bodyWidth = (design: Design): number => design.diameter * 3;

/** A blended body's half width at a share of its length. */
function blendedHalf(design: Design, s: number): number {
  const full = bodyWidth(design) / 2;
  const nose = Math.sqrt(Math.max(0, 1 - (1 - Math.min(s / 0.09, 1)) ** 2)) * Math.min(1.9, full);
  const grown = Math.min(1, Math.max(0, (s - 0.05) / 0.42));
  const out = nose + (full - Math.min(1.9, full)) * grown ** 1.15 * (1.6 - 0.6 * grown);
  const back = Math.min(1, Math.max(0, (s - 0.72) / 0.28));
  return out * (1 - 0.42 * back ** 1.4);
}

/** No tail and no tube: the cabin is inside a wide lifting body, the wings grow
 *  from its sides and the engines sit on its back. */
function blendedLayout(design: Design): Layout {
  const L = design.length;
  const wide = bodyWidth(design);
  const height = Math.min(6.2, Math.max(4, L * 0.125));
  const half = design.span / 2;
  const rootChord = (2 * design.area) / (design.span * (1 + TAPER));
  const tipChord = rootChord * TAPER;
  const leadingSlope = Math.tan(rad(design.sweep)) + (0.25 * (rootChord - tipChord)) / half;
  let bodyArea = 0;
  for (let i = 0; i < 40; i += 1) bodyArea += (2 * blendedHalf(design, (i + 0.5) / 40) * L) / 40;
  // The part of the wing that would be inside the body is not there twice.
  const outside = Math.max(0.2, 1 - wide / design.span);
  const liftArea = design.area * outside + bodyArea * 0.62;
  const { nacelleRadius, nacelleLength } = nacelleOf(engineOf(design));
  const engines: Layout["engines"] = [];
  for (const side of [-1, 1]) for (let each = 0; each < design.engines / 2; each += 1) {
    engines.push({ x: L * 0.74, y: height * 0.42 + nacelleRadius * 0.95, z: side * nacelleRadius * (1.25 + 2.4 * each) });
  }
  // Both fins together.
  const finArea = design.area * 0.055;
  return {
    radius: height / 2, dihedral: 4, liftArea, bodyArea, gateSpan: design.span, strutAt: 0, finZ: wide * 0.27,
    noseLength: L * 0.14, tailLength: L * 0.3, rootChord, tipChord,
    meanChord: (2 / 3) * rootChord * ((1 + TAPER + TAPER * TAPER) / (1 + TAPER)),
    // Its leading edge carries on from the body's.
    wingX: L * 0.4 - (wide / 2) * leadingSlope, wingY: 0, leadingSlope,
    aspect: (design.span * design.span) / design.area,
    thickness: 0.128 - 0.0004 * design.sweep,
    finArea, finHeight: Math.sqrt(finArea * 0.75), stabArea: 0, stabSpan: 0, tTail: false,
    engines, nacelleRadius, nacelleLength,
    ground: -height * 0.4 - 1.9, noseGearX: L * 0.13, mainGearX: L * 0.6, mainGearZ: wide * 0.27
  };
}

/** How sharp the body's sides are: a tube is round, a blended body draws in to
 *  an edge the wing can grow from. */
const sideOf = (layout: Layout): number => (layout.bodyArea ? 1.35 : 1);

/** A point on the fuselage, so far round from the top over the +z side. */
export function skinAt(design: Design, layout: Layout, x: number, angle: number): { y: number; z: number } {
  const { top, bottom, half, middle } = sectionAt(design, layout, x);
  const up = Math.cos(angle);
  if (middle !== undefined) return { y: middle + (up > 0 ? top - middle : middle - bottom) * up, z: half * Math.sin(angle) };
  return { y: (top + bottom) / 2 + ((top - bottom) / 2) * Math.sign(up) * Math.abs(up) ** sideOf(layout), z: half * Math.sin(angle) };
}

/** Way round to a height above the centre line, on the +z side. */
export function angleAt(design: Design, layout: Layout, x: number, y: number): number {
  const { top, bottom, middle } = sectionAt(design, layout, x);
  if (middle !== undefined) return Math.acos(Math.min(1, Math.max(-1, (y - middle) / Math.max(y > middle ? top - middle : middle - bottom, 1e-3))));
  const share = Math.min(1, Math.max(-1, (y - (top + bottom) / 2) / Math.max((top - bottom) / 2, 1e-3)));
  return Math.acos(Math.sign(share) * Math.abs(share) ** (1 / sideOf(layout)));
}

/** The top of the fuselage, so far to the side of its middle. */
export function roofAt(design: Design, layout: Layout, x: number, z: number): number {
  const { half } = sectionAt(design, layout, x);
  return skinAt(design, layout, x, Math.asin(Math.min(1, Math.abs(z) / Math.max(half, 1e-3)))).y;
}

type Curve = readonly (readonly [number, number])[];
/** Noses seen from the side: shares of the nose's length, and the height there
 *  against half the body's, for the top and the bottom. */
const NOSES: Record<Nose, { top: Curve; bottom: Curve }> = {
  round: { top: [[0, -0.35], [0.07, -0.07], [0.14, 0.07], [0.21, 0.2], [0.28, 0.39], [0.35, 0.57], [0.43, 0.7], [0.57, 0.85], [0.72, 0.94], [1, 1]], bottom: [[0, -0.35], [0.07, -0.67], [0.21, -0.85], [0.42, -0.96], [0.72, -1], [1, -1]] },
  wedge: { top: [[0, -0.21], [0.064, -0.02], [0.13, 0.09], [0.19, 0.18], [0.26, 0.28], [0.32, 0.44], [0.39, 0.58], [0.51, 0.74], [0.66, 0.87], [0.83, 0.96], [1, 1]], bottom: [[0, -0.21], [0.064, -0.47], [0.19, -0.66], [0.39, -0.85], [0.64, -0.97], [1, -1]] },
  smooth: { top: [[0, -0.42], [0.08, -0.09], [0.16, 0.12], [0.24, 0.32], [0.33, 0.5], [0.41, 0.63], [0.49, 0.74], [0.65, 0.87], [0.82, 0.95], [1, 1]], bottom: [[0, -0.42], [0.08, -0.67], [0.24, -0.83], [0.49, -0.95], [0.82, -1], [1, -1]] },
  long: { top: [[0, -0.48], [0.07, -0.24], [0.14, -0.06], [0.21, 0.07], [0.28, 0.22], [0.35, 0.36], [0.43, 0.52], [0.56, 0.76], [0.7, 0.9], [0.88, 0.98], [1, 1]], bottom: [[0, -0.48], [0.07, -0.75], [0.21, -0.89], [0.42, -0.97], [0.7, -1], [1, -1]] },
  tall: { top: [[0, -0.24], [0.088, 0.05], [0.175, 0.26], [0.26, 0.47], [0.35, 0.6], [0.44, 0.7], [0.52, 0.78], [0.7, 0.89], [0.87, 0.97], [1, 1]], bottom: [[0, -0.24], [0.088, -0.48], [0.26, -0.72], [0.52, -0.91], [0.87, -0.99], [1, -1]] }
};
const HUMP: { top: Curve; bottom: Curve } = {
  top: [[0, 0], [0.08, 0.27], [0.16, 0.42], [0.24, 0.56], [0.33, 0.68], [0.41, 0.81], [0.49, 0.95], [0.57, 1.12], [0.66, 1.23], [0.82, 1.31], [1, 1.34]],
  bottom: [[0, 0], [0.08, -0.24], [0.24, -0.47], [0.49, -0.7], [0.82, -0.89], [1, -0.96]]
};
const DOUBLE: { top: Curve; bottom: Curve } = {
  top: [[0, -0.45], [0.055, -0.2], [0.11, -0.05], [0.17, 0.08], [0.23, 0.23], [0.28, 0.37], [0.34, 0.5], [0.45, 0.68], [0.57, 0.8], [0.74, 0.91], [1, 1]],
  bottom: [[0, -0.45], [0.055, -0.73], [0.17, -0.87], [0.34, -0.95], [0.57, -0.99], [1, -1]]
};
const DECK = 0.34;
const TALL = 1.2;

/** A smooth line through the points that never overshoots. It starts blunt: near
 *  the tip a nose is a paraboloid, so shares are taken by their root. */
function along(curve: Curve, share: number): number {
  const t = Math.sqrt(Math.min(1, Math.max(0, share)));
  const at = (i: number): number => Math.sqrt(curve[i]![0]);
  const slope = (i: number): number => (curve[i + 1]![1] - curve[i]![1]) / (at(i + 1) - at(i));
  const last = curve.length - 1;
  const tangent = (i: number): number => {
    if (i === 0) return slope(0);
    if (i === last) return 0;
    const [one, two] = [slope(i - 1), slope(i)];
    return one * two <= 0 ? 0 : (2 * one * two) / (one + two);
  };
  let i = 0;
  while (i < last - 1 && at(i + 1) < t) i += 1;
  const wide = at(i + 1) - at(i);
  const s = Math.min(1, (t - at(i)) / wide);
  return curve[i]![1] * (1 + 2 * s) * (1 - s) ** 2 + tangent(i) * wide * s * (1 - s) ** 2 + curve[i + 1]![1] * s * s * (3 - 2 * s) + tangent(i + 1) * wide * s * s * (s - 1);
}

/** The nose and the decks of a drawing with a look. */
function lookedAt(design: Design, layout: Layout, look: Look, x: number, plain: { top: number; bottom: number; half: number }): { top: number; bottom: number; half: number; middle?: number } {
  const { radius: r, noseLength } = layout;
  const share = x / noseLength;
  if (look.deck === "hump") {
    if (share < 1) {
      const [top, bottom] = [along(HUMP.top, share) * r, along(HUMP.bottom, share) * r];
      return { top, bottom, half: plain.half, middle: Math.min((top + bottom) / 2, 0) };
    }
    // The upper deck ends over the wing.
    const s = Math.min(1, Math.max(0, (x / design.length - 0.27) / 0.16));
    const over = DECK * r * (1 - s * s * (3 - 2 * s));
    const under = x < noseLength * 1.35 ? 0.04 * r * (1 - (share - 1) / 0.35) : 0;
    return over > 1e-4 ? { ...plain, top: plain.top + over, bottom: plain.bottom + under, middle: 0 } : { ...plain, bottom: plain.bottom + under };
  }
  if (look.deck === "double") {
    if (share < 1) return { top: along(DOUBLE.top, share) * r * TALL, bottom: along(DOUBLE.bottom, share) * r * TALL, half: plain.half };
    const s = Math.min(1, Math.max(0, (x - design.length + layout.tailLength) / layout.tailLength));
    const more = 1 + (TALL - 1) * (1 - s);
    return { ...plain, top: plain.top * more, bottom: plain.bottom * (plain.bottom < 0 ? more : 1) };
  }
  if (!look.nose || share >= 1) return plain;
  const { top, bottom } = NOSES[look.nose];
  return { top: along(top, share) * r, bottom: along(bottom, share) * r, half: plain.half };
}

/** The fuselage's outline at x: top, bottom and half width about the centre line.
 *  `middle` is where it is widest, when that is not half way. */
export function sectionAt(design: Design, layout: Layout, x: number): { top: number; bottom: number; half: number; middle?: number } {
  const plain = plainAt(design, layout, x);
  return layout.look && design.body === "tube" ? lookedAt(design, layout, layout.look, x, plain) : plain;
}

function plainAt(design: Design, layout: Layout, x: number): { top: number; bottom: number; half: number } {
  const { radius: r, noseLength, tailLength } = layout;
  if (design.body === "blended") {
    // An aerofoil from nose to tail, as wide as the body is there.
    const s = Math.min(1, Math.max(0, x / design.length));
    const thick = Math.min(1, 2.05 * Math.sqrt(s) * (1 - s) ** 0.62 * (1 + 0.12 * s)) + 0.025 * s;
    const close = s > 0.985 ? Math.sqrt(Math.max(0, 1 - ((s - 0.985) / 0.015) ** 2)) : 1;
    return { top: 2 * r * 0.6 * thick * close, bottom: -2 * r * 0.4 * thick * close, half: blendedHalf(design, s) * Math.max(close, 0.9) };
  }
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
