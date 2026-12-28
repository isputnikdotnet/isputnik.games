import type { Look } from "../engine/types.ts";

// How each aircraft in the shop looks. Only the 3D picture reads this: no figure
// depends on it. Heights and noses are measured from the side views in src/pictures.

const E_JET = { nose: "long", tip: "fin" } as const;
const SMOOTH = { nose: "smooth", tip: "raked", flex: 0.09, chevrons: true, fan: 2.85 } as const;
const SPLIT = { nose: "wedge", tip: "split", chevrons: true, flat: true, dorsal: 0.5, fan: 1.85 } as const;
const CURLED = { nose: "smooth", tip: "curl", mask: true, flex: 0.035, fan: 3 } as const;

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
  ax525: { nose: "round", tip: "fence", deck: "double", fan: 2.95, fin: 11 }
};

/** For an aircraft from the player's own list: what its kind usually has. */
export const usualLook = (power: "wing" | "tail" | "propeller"): Look | undefined =>
  power === "propeller" ? { nose: "wedge", tip: "plain", blades: 6, propeller: 3.95, tTail: true, dorsal: 0.8, pods: true } : undefined;
