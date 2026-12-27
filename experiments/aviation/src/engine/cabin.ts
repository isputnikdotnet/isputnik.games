import { layoutOf, sectionAt } from "./layout.ts";
import type { Design } from "./types.ts";

const INCH = 0.0254;
const AISLE = 0.48;
/** Wall, lining and insulation, both sides together. */
const WALLS = 0.32;

export interface CabinRow {
  kind: "business" | "economy";
  /** Metres from the nose to the row's front. */
  x: number;
  pitch: number;
  /** Seats in each block, window to window: [3, 3] or [2, 4, 2]. */
  blocks: number[];
  seatWidth: number;
  /** The cabin's width at this row. */
  width: number;
}

export interface Cabin {
  start: number;
  end: number;
  width: number;
  rows: CabinRow[];
  /** Doors, lavatories and galleys, front to back. */
  zones: { kind: "door" | "service" | "exit"; x: number; length: number; width: number }[];
  business: number;
  economy: number;
  seats: number;
  aisles: number;
  lavatories: number;
}

function blocksOf(abreast: number, aisles: 1 | 2): number[] {
  if (aisles === 1) return [Math.ceil(abreast / 2), Math.floor(abreast / 2)];
  const side = Math.min(3, Math.max(1, Math.round(abreast * 0.3)));
  return [side, abreast - 2 * side, side];
}

/** The most seats that fit across, and the aisles they need: no seat is more
 *  than two from an aisle. */
function across(width: number, seat: number): { abreast: number; aisles: 1 | 2 } {
  const single = Math.floor((width - AISLE) / seat);
  if (single <= 6) return { abreast: Math.max(0, single), aisles: 1 };
  const double = Math.floor((width - 2 * AISLE) / seat);
  // Between the two a second aisle would cost more seats than it opens up.
  if (double < 7) return { abreast: 6, aisles: 1 };
  return { abreast: Math.min(double, 12), aisles: 2 };
}

export function cabinOf(design: Design): Cabin {
  if (design.body === "blended") return blendedCabin(design);
  const width = design.diameter - WALLS;
  const start = design.diameter * 1.0;
  const end = Math.max(start, design.length - design.diameter * 1.5);
  const eco = across(width, (design.seatWidth + 2) * INCH);
  const { aisles } = eco;
  // Business: wide recliners in a narrow cabin, beds in a wide one.
  const lie = aisles === 2;
  const bizPitch = lie ? 1.2 : 0.97;
  const bizSeat = lie ? 1.05 : 0.66;
  const bizAcross = Math.max(1, Math.min(eco.abreast, Math.floor((width - aisles * (AISLE + 0.06)) / bizSeat)));

  const service = 1.15 + 0.12 * design.diameter;
  // A wide cabin has a galley and lavatories at every pair of doors.
  const exit = lie ? 2.6 : 0.45;
  const zones: Cabin["zones"] = [
    { kind: "door", x: start, length: 1, width },
    { kind: "service", x: start + 1, length: service, width }
  ];
  const back = end - service - 1;
  zones.push({ kind: "service", x: back, length: service, width }, { kind: "door", x: end - 1, length: 1, width });

  // Exits over the wing, one pair for each stretch of cabin.
  const length = back - (start + 1 + service);
  const exits = length > 34 ? 2 : length > 9 ? 1 : 0;
  const exitAt = Array.from({ length: exits }, (_, index) => start + 1 + service + (length * (index + 1)) / (exits + 1));

  const rows: CabinRow[] = [];
  let x = start + 1 + service;
  let business = 0;
  let economy = 0;
  let nextExit = 0;
  const place = (kind: CabinRow["kind"], pitch: number, abreast: number, seat: number): boolean => {
    if (nextExit < exitAt.length && x >= exitAt[nextExit]!) {
      zones.push({ kind: "exit", x, length: exit, width });
      x += exit;
      nextExit += 1;
    }
    if (abreast < 1 || x + pitch > back) return false;
    rows.push({ kind, x, pitch, blocks: blocksOf(abreast, aisles).filter((count) => count > 0), seatWidth: seat, width });
    x += pitch;
    return true;
  };
  for (let row = 0; row < design.businessRows; row += 1) if (place("business", bizPitch, bizAcross, bizSeat)) business += bizAcross;
  if (business) x += 0.3;
  while (place("economy", design.pitch * INCH, eco.abreast, (design.seatWidth + 2) * INCH)) economy += eco.abreast;

  const seats = business + economy;
  return { start, end, width, rows, zones, business, economy, seats, aisles, lavatories: Math.max(1, Math.ceil(seats / 55)) };
}

/** A hall rather than a tube: aisles side by side, each with three seats to
 *  either hand, and more of them the wider the body gets. */
function blendedCabin(design: Design): Cabin {
  const layout = layoutOf(design);
  const widthAt = (x: number): number => Math.max(0, sectionAt(design, layout, x).half * 2 * 0.84 - WALLS);
  const seat = (design.seatWidth + 2) * INCH;
  const bay = 6 * seat + AISLE;
  const start = design.length * 0.2;
  const end = design.length * 0.7;
  const zones: Cabin["zones"] = [];
  const rows: CabinRow[] = [];
  const service = 1.9;
  const zone = (kind: "door" | "service" | "exit", x: number, length: number): void => { zones.push({ kind, x, length, width: widthAt(x + length / 2) }); };
  zone("door", start, 1);
  zone("service", start + 1, service);
  const back = end - service - 1;
  zone("service", back, service);
  zone("door", end - 1, 1);
  const middle = (start + 1 + service + back) / 2;
  let x = start + 1 + service;
  let crossed = false;
  let business = 0;
  let economy = 0;
  let aisles = 0;
  const place = (kind: CabinRow["kind"], pitch: number, each: number, wide: number): number => {
    if (!crossed && x >= middle) {
      zone("exit", x, 1.6);
      x += 1.6;
      crossed = true;
    }
    if (x + pitch > back) return -1;
    // The row must fit where it is narrower, at its front.
    const width = widthAt(x);
    const count = Math.min(8, Math.floor(width / bay));
    // From wall to wall: half a bay, then pairs of halves between the aisles.
    const blocks = count ? [each / 2, ...Array.from({ length: count - 1 }, () => each), each / 2] : [];
    if (count) rows.push({ kind, x, pitch, blocks, seatWidth: wide, width: count * bay });
    aisles = Math.max(aisles, count);
    x += pitch;
    return count * each;
  };
  for (let row = 0; row < design.businessRows; row += 1) business += Math.max(0, place("business", 1.2, 4, (6 * seat) / 4));
  if (business) x += 0.3;
  for (let added = place("economy", design.pitch * INCH, 6, seat); added >= 0; added = place("economy", design.pitch * INCH, 6, seat)) economy += added;
  const seats = business + economy;
  return { start, end, width: widthAt((start + end) / 2), rows, zones, business, economy, seats, aisles, lavatories: Math.max(1, Math.ceil(seats / 55)) };
}
