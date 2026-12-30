import type { Look } from "../design/types.js";

// How each aircraft in the shop looks. Only the 3D picture reads this: no figure
// depends on it. Heights and noses are measured from the side views in src/pictures.

const E_JET = { nose: "long", tip: "fin" } as const;
const SMOOTH = { nose: "smooth", tip: "raked", flex: 0.09, chevrons: true, fan: 2.85 } as const;
const SPLIT = { nose: "wedge", tip: "split", chevrons: true, flat: true, dorsal: 0.5, fan: 1.85 } as const;
const CURLED = { nose: "smooth", tip: "curl", mask: true, flex: 0.035, fan: 3 } as const;

const PROP = { nose: "wedge", tip: "plain", blades: 4 } as const;
const OLD_JET = { nose: "wedge", tip: "plain" } as const;

export const LOOKS: Readonly<Record<string, Look>> = {
  cg42: { nose: "wedge", tip: "plain", blades: 6, propeller: 3.95, tTail: true, dorsal: 0.9, pods: true, fin: 3.9 },
  cg72: { nose: "wedge", tip: "plain", blades: 6, propeller: 3.95, tTail: true, dorsal: 0.9, pods: true, fin: 4 },
  td78: { nose: "long", tip: "plain", blades: 6, propeller: 4.1, tTail: true, dorsal: 0.7, longNacelle: true, fin: 4.1 },
  td90: { nose: "long", tip: "fin", fan: 1.35, fin: 3.1 },
  lr90: { nose: "wedge", tip: "fin", fan: 1.5, fin: 3.6 },
  sb78: { ...E_JET, fan: 1.3, fin: 4.9 },
  sb106: { ...E_JET, fan: 1.85, fin: 5 },
  sb136: { ...E_JET, fan: 1.95, fin: 4.9 },
  tg98: { nose: "round", tip: "plain", fan: 1.4, fin: 4.7 },
  ax120: { nose: "smooth", tip: "fin", fan: 1.85, fin: 5.2 },
  ax145: { nose: "smooth", tip: "fin", fan: 1.85, fin: 5.4 },
  ax180: { nose: "round", tip: "fin", fan: 2, fin: 5.8 },
  ax220: { nose: "round", tip: "fin", fan: 2, fin: 5.5 },
  ax200x: { nose: "round", tip: "fin", fan: 2, fin: 5.5 },
  lr168: { nose: "smooth", tip: "fin", fan: 2, fin: 5.3 },
  pr150: { ...SPLIT, fin: 7 },
  pr178: { ...SPLIT, fin: 7 },
  pr210: { ...SPLIT, fin: 6.7 },
  tg181: { nose: "smooth", tip: "plain", fan: 2.05, fin: 5.5, flex: 0.03 },
  tg200: { nose: "round", tip: "plain", fan: 1.95, fin: 5.8 },
  ax300: { ...CURLED, nose: "round", fan: 2.9, fin: 8.8 },
  ax325: { ...CURLED, fin: 8.8 },
  ax370: { ...CURLED, fin: 8.8 },
  pr248: { ...SMOOTH, fin: 8.6 },
  pr296: { ...SMOOTH, fin: 8.7 },
  pr336: { ...SMOOTH, fin: 8.5 },
  pr365: { nose: "tall", tip: "raked", fan: 3.25, fin: 8.7, flex: 0.055 },
  pr410: { nose: "tall", tip: "curl", fan: 3.4, fin: 8.4, flex: 0.055 },
  pr430: { nose: "wedge", tip: "raked", chevrons: true, deck: "hump", flex: 0.05, fan: 2.65, fin: 9.8 },
  ax525: { nose: "round", tip: "fence", deck: "double", fan: 2.95, fin: 11 },
  // Those of later years: long thin wings and big fans.
  tg95: { nose: "smooth", tip: "fin", fan: 1.5, fin: 4.8 },
  cg80: { nose: "wedge", tip: "plain", blades: 8, propeller: 4, tTail: true, dorsal: 0.9, pods: true, fin: 4 },
  lr250: { ...CURLED, mask: false, fan: 2.8, fin: 8.6 },
  sb150: { ...E_JET, tip: "raked", fan: 1.95, fin: 5.1 },
  ax190: { nose: "smooth", tip: "raked", fan: 2.05, fin: 5.8, flex: 0.04 },
  td95: { nose: "long", tip: "raked", fan: 1.4, fin: 3.3 },
  pr190: { nose: "smooth", tip: "raked", chevrons: true, fan: 2.05, fin: 6.4, flex: 0.04 },
  ax335: { ...CURLED, fin: 8.8 },
  tg190: { nose: "smooth", tip: "raked", fan: 2.05, fin: 5.6, flex: 0.04 },
  pr310: { ...SMOOTH, fin: 8.6 },
  cg100: { nose: "smooth", tip: "plain", blades: 8, propeller: 4.1, tTail: true, dorsal: 0.9, pods: true, fin: 4.3 },
  ax230: { nose: "smooth", tip: "raked", fan: 2.05, fin: 5.8, flex: 0.05 },
  pr225: { nose: "smooth", tip: "raked", chevrons: true, fan: 2.05, fin: 6.6, flex: 0.05 },
  ax400: { ...CURLED, fin: 8.8 },
  sb160: { ...E_JET, nose: "smooth", tip: "raked", fan: 1.95, fin: 5.2 },
  pr330: { ...SMOOTH, fin: 8.7 },
  // Earlier aircraft: plain wing tips and slim engines.
  pr28: { ...PROP, low: true, propeller: 3.5, fin: 4.2 },
  pr95: { ...PROP, low: true, blades: 3, propeller: 4.4, fin: 4.6 },
  al70: { ...PROP, low: true, propeller: 3.1, fin: 5 },
  cg44: { ...PROP, propeller: 3.6, pods: true, fin: 4.8 },
  pr98t: { ...PROP, low: true, propeller: 4.1, fin: 5.4 },
  lr24: { ...PROP, low: true, propeller: 3.8, fin: 4.6 },
  tg100: { ...PROP, low: true, propeller: 4.5, fin: 5.6 },
  tg48: { ...PROP, propeller: 3.9, longNacelle: true, fin: 5 },
  lr50: { ...PROP, propeller: 3.9, longNacelle: true, fin: 5 },
  td50: { ...PROP, blades: 4, propeller: 3.95, tTail: true, longNacelle: true, fin: 3.9 },
  al80: { ...OLD_JET, fan: 0.95, fin: 5 },
  ax80: { ...OLD_JET, fan: 0.95, fin: 5 },
  pr110: { ...OLD_JET, tTail: true, fan: 1.05, fin: 5.2 },
  pr100: { ...OLD_JET, tTail: true, fan: 1.05, fin: 4.6 },
  tg76: { ...OLD_JET, tTail: true, fan: 1.05, fin: 4.6 },
  pr145: { ...OLD_JET, tTail: true, fan: 1.05, fin: 5.2 },
  pr115: { ...OLD_JET, fan: 1.05, fin: 5.9 },
  tg160: { ...OLD_JET, tTail: true, fan: 1.1, fin: 5.6 },
  pr155: { ...OLD_JET, tTail: true, fan: 1.1, fin: 4.8 },
  pr200: { ...OLD_JET, fan: 1.9, fin: 7 },
  pr140: { ...OLD_JET, flat: true, dorsal: 0.5, fan: 1.55, fin: 6.4 },
  ax150a: { nose: "round", tip: "fence", fan: 1.75, fin: 5.9 },
  sb50: { nose: "long", tip: "plain", tTail: true, fan: 1, fin: 3.3 },
  pr162: { nose: "wedge", tip: "fin", flat: true, dorsal: 0.5, fan: 1.6, fin: 7 },
  pr140j: { ...OLD_JET, fan: 1.1, fin: 6.4 },
  pr150j: { ...OLD_JET, fan: 1.3, fin: 7 },
  pr200j: { ...OLD_JET, fan: 1.3, fin: 7 },
  tg170: { ...OLD_JET, tTail: true, fan: 1.3, fin: 6 },
  pr366: { nose: "wedge", tip: "plain", deck: "hump", fan: 2.4, fin: 9.8 },
  pr255: { ...OLD_JET, nose: "round", fan: 2.3, fin: 9 },
  ax250: { nose: "round", tip: "plain", fan: 2.4, fin: 8.2 },
  tg300: { ...OLD_JET, nose: "round", fan: 1.6, fin: 8.6 },
  pr218: { nose: "round", tip: "plain", fan: 2.4, fin: 8 },
  pr412: { nose: "wedge", tip: "fin", deck: "hump", fan: 2.45, fin: 9.8 },
  ax295: { nose: "round", tip: "fin", fan: 1.95, fin: 8.3 },
  ax290: { nose: "round", tip: "fin", fan: 2.5, fin: 8.6 },
  pr305: { nose: "tall", tip: "plain", fan: 3.1, fin: 8.8 }
};

/** For an aircraft from the player's own list: what its kind usually has. */
export const usualLook = (power: "wing" | "tail" | "propeller"): Look | undefined =>
  power === "propeller" ? { nose: "wedge", tip: "plain", blades: 6, propeller: 3.95, tTail: true, dorsal: 0.8, pods: true } : undefined;
