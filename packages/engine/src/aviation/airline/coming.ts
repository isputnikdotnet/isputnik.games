import type { Row } from "./market.js";

// Aircraft nobody has built yet, for airlines that play on after today: invented like all
// others, each some 10 to 15 percent thriftier than what it follows, and dearer.

export const COMING_ROWS: [from: number, ...row: Row][] = [
  [2028, "tg95", "Taiga", "Taiga T95", "ru", 95, 0, 4200, 1700, 830, 47, 2.3, 31, 31, 3.4, 29.5],
  [2029, "cg80", "Cigogne", "Cigogne C80", "fr", 80, 0, 1700, 1300, 540, 25, 1.6, 25, 29, 2.8, 28.5, "propeller"],
  [2031, "lr250", "Long River", "Long River L250", "cn", 250, 24, 12000, 2700, 900, 235, 2.25, 119, 60, 5.9, 63],
  [2032, "sb150", "Sabia", "Sabia S150", "Brazil", 150, 8, 5600, 1800, 833, 66, 1.8, 45, 43, 3.4, 36],
  [2033, "ax190", "Aurora", "Aurora AX-190", "fr", 190, 8, 6800, 2050, 825, 80, 1.7, 61, 40, 3.95, 36],
  [2034, "td95", "Tundra", "Tundra J95", "ca", 95, 4, 3600, 1650, 830, 40, 2.2, 33, 36, 2.9, 29],
  [2035, "pr190", "Prairie", "Prairie P-190", "us", 192, 8, 7200, 2200, 835, 83, 1.65, 64, 41, 3.95, 36],
  [2036, "ax335", "Aurora", "Aurora AX-335", "fr", 335, 36, 15500, 2550, 903, 268, 2.08, 172, 67, 6, 65],
  [2037, "tg190", "Taiga", "Taiga T190", "ru", 190, 8, 6200, 2100, 840, 82, 1.75, 57, 42.2, 4.05, 37],
  [2038, "pr310", "Prairie", "Prairie Strato 310", "us", 310, 30, 14500, 2650, 903, 243, 1.98, 158, 64, 5.8, 63],
  [2040, "cg100", "Cigogne", "Cigogne C100", "fr", 100, 0, 1800, 1400, 560, 29, 1.3, 34, 33, 3, 30, "propeller"],
  [2042, "ax230", "Aurora", "Aurora AX-230", "fr", 230, 8, 7000, 2150, 825, 94, 1.45, 77, 46, 4.1, 36],
  [2044, "pr225", "Prairie", "Prairie P-225", "us", 222, 10, 7600, 2250, 835, 92, 1.42, 78, 45, 4.1, 36],
  [2046, "ax400", "Aurora", "Aurora AX-400", "fr", 400, 44, 16000, 2700, 903, 300, 1.8, 212, 75, 6.2, 65],
  [2048, "sb160", "Sabia", "Sabia S160", "Brazil", 160, 8, 6200, 1750, 830, 66, 1.45, 56, 44, 3.6, 36],
  [2050, "pr330", "Prairie", "Prairie Strato 330", "us", 330, 32, 15500, 2600, 903, 238, 1.68, 188, 67, 5.9, 65]
];
/** The last year on sale of today's aircraft that something newer follows. */
export const LAST_YEARS: Readonly<Record<string, number>> = {
  pr430: 2032, tg200: 2033, tg98: 2034, ax525: 2035, cg72: 2036, lr90: 2036, pr365: 2036, sb136: 2037, ax300: 2038, td90: 2038, ax180: 2039, tg181: 2042, pr178: 2041, ax325: 2043, pr296: 2044, ax220: 2047, pr210: 2049, ax370: 2050
};
