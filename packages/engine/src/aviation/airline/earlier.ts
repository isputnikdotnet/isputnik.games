import type { Row } from "./market.js";

// Aircraft of earlier years that nobody builds any more: invented names, figures
// rounded from what flew then. The two years are the first and the last in which one
// could be bought. Those with three engines are drawn with two or four.

export const EARLIER_ROWS: [from: number, until: number, ...row: Row][] = [
  // Propellers.
  [1953, 1965, "pr28", "Prairie", "Prairie P-28", "us", 28, 0, 1800, 1000, 300, 12, 3.4, 2, 19.6, 2.5, 29, "propeller"],
  [1953, 1961, "pr95", "Prairie", "Prairie Pioneer", "us", 95, 0, 6500, 1950, 530, 63.5, 4.7, 15, 35.4, 3.5, 45.9, "propeller", 4],
  [1955, 1964, "al70", "Albion", "Albion A70", "United Kingdom", 70, 0, 2200, 1350, 560, 32.9, 3.4, 11, 26, 3.3, 28.6, "propeller", 4],
  [1958, 1986, "cg44", "Cigogne", "Cigogne C44", "fr", 44, 0, 1600, 1200, 470, 19.7, 2.9, 7, 23.6, 2.7, 29, "propeller"],
  [1958, 1966, "pr98t", "Prairie", "Prairie P-98T", "us", 98, 4, 4000, 1600, 650, 52.7, 3.9, 27, 31.9, 3.5, 30.2, "propeller", 4],
  [1958, 1983, "lr24", "Long River", "Long River L24", "cn", 24, 0, 1300, 900, 320, 17, 3.7, 3, 21, 2.8, 32, "propeller"],
  [1959, 1978, "tg100", "Taiga", "Taiga T100", "ru", 100, 0, 4500, 1700, 625, 64, 4.1, 21, 35.9, 3.2, 37.4, "propeller", 4],
  [1962, 1979, "tg48", "Taiga", "Taiga T48", "ru", 48, 0, 1500, 1150, 450, 21, 3.2, 6, 23.5, 2.9, 29.2, "propeller"],
  [1984, 2008, "lr50", "Long River", "Long River L50", "cn", 50, 0, 1500, 1250, 450, 22, 3.2, 10, 24.7, 2.9, 29.7, "propeller"],
  [1989, 2009, "td50", "Tundra", "Tundra T50", "ca", 50, 0, 1550, 1180, 530, 19.5, 2.4, 15, 25.7, 2.7, 27.4, "propeller"],
  // The first jets, and small ones.
  [1958, 1965, "al80", "Albion", "Albion Swift", "United Kingdom", 80, 8, 5200, 1900, 800, 73.5, 5.2, 28, 34, 2.95, 35, "wing", 4],
  [1959, 1972, "ax80", "Aurora", "Aurora AX-80", "fr", 80, 0, 2400, 1650, 780, 46, 4.2, 21, 32, 3.2, 34.3, "tail"],
  [1964, 1973, "pr110", "Prairie", "Prairie P-110", "us", 110, 8, 3500, 1750, 900, 73, 4.6, 38, 40.6, 3.76, 32.9, "tail"],
  [1965, 1982, "pr100", "Prairie", "Prairie P-100", "us", 100, 4, 2400, 1600, 870, 49, 3.9, 27, 36.4, 3.35, 28.5, "tail"],
  [1967, 1984, "tg76", "Taiga", "Taiga T76", "ru", 76, 0, 2200, 1650, 850, 47, 4.1, 17, 37, 2.9, 29, "tail"],
  [1968, 1984, "pr145", "Prairie", "Prairie P-145", "us", 145, 10, 4000, 2300, 900, 86, 4.0, 44, 46.7, 3.76, 32.9, "tail"],
  [1968, 1988, "pr115", "Prairie", "Prairie P-115", "us", 115, 4, 3500, 1850, 860, 52.4, 3.7, 33, 30.5, 3.76, 28.35],
  [1972, 2006, "tg160", "Taiga", "Taiga T160", "ru", 160, 8, 3500, 2300, 900, 98, 4.1, 34, 48, 3.8, 37.5, "tail"],
  [1980, 1999, "pr155", "Prairie", "Prairie P-155", "us", 155, 8, 3800, 2100, 810, 67, 2.8, 42, 45, 3.35, 32.9, "tail"],
  [1983, 2004, "pr200", "Prairie", "Prairie P-200", "us", 200, 12, 7000, 2100, 850, 116, 2.5, 66, 47.3, 3.76, 38],
  [1984, 1999, "pr140", "Prairie", "Prairie P-140", "us", 140, 8, 4400, 2000, 800, 63, 2.6, 43, 33.4, 3.76, 28.9],
  [1988, 2018, "ax150a", "Aurora", "Aurora AX-150", "fr", 150, 8, 5500, 2100, 833, 77, 2.45, 47, 37.6, 3.95, 34.1],
  [1996, 2011, "sb50", "Sabia", "Sabia S50", "Brazil", 50, 0, 2870, 2270, 830, 22, 3.6, 20, 29.9, 2.3, 20, "tail"],
  [1998, 2019, "pr162", "Prairie", "Prairie P-162", "us", 162, 8, 5500, 2200, 835, 79, 2.3, 48, 39.5, 3.8, 35.8],
  // Long routes.
  [1958, 1967, "pr140j", "Prairie", "Prairie Jet 140", "us", 140, 14, 7000, 2900, 900, 141, 5.1, 52, 44, 3.76, 43.4, "wing", 4],
  [1962, 1979, "pr150j", "Prairie", "Prairie Jet 150", "us", 150, 14, 9000, 3000, 900, 151, 4.5, 60, 46.6, 3.76, 44.4, "wing", 4],
  [1967, 1978, "pr200j", "Prairie", "Prairie Jet 200", "us", 200, 16, 6500, 3000, 900, 147, 3.9, 68, 57, 3.76, 43.4, "wing", 4],
  [1967, 1995, "tg170", "Taiga", "Taiga T170", "ru", 170, 12, 8500, 3000, 870, 165, 4.4, 50, 53, 4.1, 43.2, "tail", 4],
  [1970, 1988, "pr366", "Prairie", "Prairie Monarch 366", "us", 366, 40, 9000, 3200, 900, 333, 3.9, 185, 70.7, 6.5, 59.6, "wing", 4],
  [1972, 1989, "pr255", "Prairie", "Prairie Strato 255", "us", 255, 28, 9500, 2900, 900, 259, 3.7, 130, 55, 6, 50.4, "wing", 4],
  [1974, 2002, "ax250", "Aurora", "Aurora AX-250", "fr", 250, 24, 5300, 2300, 850, 157, 3.2, 105, 54, 5.6, 44.8],
  [1980, 1997, "tg300", "Taiga", "Taiga T300", "ru", 300, 20, 5000, 2700, 900, 215, 3.6, 80, 60, 6.08, 48, "wing", 4],
  [1983, 2014, "pr218", "Prairie", "Prairie Strato 218", "us", 218, 24, 11000, 2500, 850, 185, 2.9, 108, 54.9, 5.03, 47.6],
  [1989, 2007, "pr412", "Prairie", "Prairie Monarch 412", "us", 412, 48, 13000, 3100, 910, 397, 3.25, 195, 70.7, 6.5, 64.4, "wing", 4],
  [1993, 2011, "ax295", "Aurora", "Aurora AX-295", "fr", 295, 30, 13000, 3000, 870, 275, 3.0, 125, 63.7, 5.65, 60.3, "wing", 4],
  [1994, 2018, "ax290", "Aurora", "Aurora AX-290", "fr", 290, 30, 10800, 2600, 870, 233, 2.75, 118, 63.7, 5.65, 60.3],
  [1995, 2013, "pr305", "Prairie", "Prairie Titan 305", "us", 305, 32, 13000, 2950, 900, 297, 2.85, 140, 63.7, 6.2, 60.9]
];

/** The first year in which each of today's aircraft could be bought. */
export const SOLD_FROM: Readonly<Record<string, number>> = {
  cg42: 1985, cg72: 1989, td78: 2000, td90: 2001, sb78: 2004, sb106: 2019, sb136: 2019, lr90: 2016, tg98: 2011, ax120: 2016, ax145: 2016,
  pr150: 2019, pr178: 2017, pr210: 2024, ax180: 2016, ax220: 2017, ax200x: 2024, lr168: 2023, tg181: 2024, tg200: 1996,
  ax300: 2018, ax325: 2015, ax370: 2018, pr248: 2011, pr296: 2014, pr336: 2018, pr365: 2004, pr410: 2026, pr430: 2011, ax525: 2007
};
