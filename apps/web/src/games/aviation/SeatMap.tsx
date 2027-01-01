import { PLUS_ROOM, acrossOf, cabinOf } from "@isputnik/games-engine/aviation/airline/cabins";
import type { Model } from "@isputnik/games-engine/aviation/airline/market";
import { t } from "./text";

const AISLE = 0.55;
/** Metres kept for doors, galleys and lavatories: front, between the classes, back. */
const SERVICE = 2.2;
/** Metres from the wall to the row numbers. */
const NUMBERS = 0.75;

/** The cabin of an aircraft on sale from above, nose to the left. `detail` adds the rows'
 *  numbers, the doors, and where the food and the toilets are. */
export function SeatMap({ model, detail = false }: { model: Model; detail?: boolean }) {
  const { length, width, economy, business, first = 0, plus = 0 } = model;
  const { beds, doors, legroom } = cabinOf(model);
  const half = width / 2;
  const front = width * 1.15;
  const back = length * 0.87;
  const zones = [
    { kind: "first" as const, seats: first, blocks: acrossOf(model, "first"), pitch: 2.2 },
    { kind: "business" as const, seats: business, blocks: acrossOf(model, "business", beds), pitch: beds ? 1.9 : 0.97 },
    { kind: "plus" as const, seats: plus, blocks: acrossOf(model, "plus"), pitch: PLUS_ROOM * 0.0254 },
    { kind: "economy" as const, seats: economy, blocks: acrossOf(model, "economy"), pitch: legroom * 0.0254 }
  ].filter(({ seats }) => seats > 0).map((zone) => { const across = zone.blocks.reduce((sum, count) => sum + count, 0); return { ...zone, across, rows: Math.ceil(zone.seats / across) }; });
  // Economy plus stands right in front of economy, with nothing in between.
  const gapBefore = (at: number): number => (at > 0 && zones[at]!.kind === "economy" && zones[at - 1]!.kind === "plus" ? 0.35 : SERVICE);
  const gaps = zones.reduce((sum, _, at) => sum + gapBefore(at), SERVICE);
  const needed = zones.reduce((sum, { rows, pitch }) => sum + rows * pitch, 0);
  const scale = (back - front - gaps) / needed;
  let x = front;
  let row = 0;
  const services: number[] = [];
  const drawn = zones.map((zone, at) => {
    const gap = gapBefore(at);
    if (gap === SERVICE) services.push(x);
    const from = x + gap;
    const number = row;
    row += zone.rows;
    x = from + zone.rows * zone.pitch * scale;
    return { ...zone, from, number, step: zone.pitch * scale };
  });
  services.push(x + 0.2);
  const inside = width - 0.35;
  const narrow = (at: number): number => (at > length * 0.72 ? 1 - 0.28 * ((at - length * 0.72) / (length * 0.15)) : 1);
  const edge = detail ? NUMBERS + 0.5 : 0.5;
  return (
    <svg className="seatmap" viewBox={`-0.5 ${-half - edge} ${length + 1} ${width + edge * 2}`} role="img" aria-label={t("fit.plan", { business, economy: economy + plus })}>
      <path className="hull" d={`M0 0 C${width * 0.15} ${-half * 0.75} ${width * 0.7} ${-half} ${width * 1.25} ${-half} L${length * 0.72} ${-half} Q${length * 0.92} ${-half * 0.85} ${length} 0 Q${length * 0.92} ${half * 0.85} ${length * 0.72} ${half} L${width * 1.25} ${half} C${width * 0.7} ${half} ${width * 0.15} ${half * 0.75} 0 0Z`} />
      {detail && <path className="glass" d={`M${width * 0.42} ${-half * 0.5} Q${width * 0.2} 0 ${width * 0.42} ${half * 0.5}`} />}
      {detail && services.map((at, index) => {
        const deep = (inside - AISLE * 1.6) / 2;
        const by = narrow(at + 1);
        return (
          <g key={index}>
            <rect className="galley" x={at + 0.75} width={1.15} y={(-inside / 2) * by} height={deep * by} rx={0.12} />
            <rect className="toilet" x={at + 0.75} width={1.15} y={(inside / 2 - deep) * by} height={deep * by} rx={0.12} />
            {[-1, 1].map((way) => <rect key={way} className="exit" x={at + 0.02} width={0.62} height={0.2} y={way * half * (by === 1 ? 1 : by * 1.02) - 0.1} rx={0.06} />)}
          </g>
        );
      })}
      {drawn.map(({ kind, seats, blocks, across, rows, from, step, number }) => {
        const wide = (inside - AISLE * (blocks.length - 1)) / across;
        const bed = kind === "first" || (kind === "business" && beds);
        const walls = kind === "first" || (kind === "business" && doors);
        return Array.from({ length: rows }, (_, row) => {
          const at = from + row * step;
          // The body gets narrower towards the tail: what is left stands closer together.
          const squeeze = narrow(at);
          let seat = 0;
          let y = -inside / 2;
          const long = step * (bed ? 0.9 : 0.72);
          return [
            detail && (number + row) % (step < 0.8 ? 2 : 1) === 0 && <text key={`n${row}`} className="row-number" x={at + step * 0.36} y={-half * Math.max(squeeze, 0.8) - 0.28}>{number + row + 1}</text>,
            ...blocks.flatMap((count, block) => {
              const seatsHere = Array.from({ length: count }, () => {
                const place = y;
                y += wide;
                seat += 1;
                if (row * across + seat > seats) return null;
                const top = (place + wide * 0.08) * squeeze;
                const tall = wide * 0.84 * squeeze;
                return (
                  <g key={`${row}-${seat}`}>
                    {walls && detail && <rect className="walls" x={at - step * 0.03} width={step * 0.96} y={place * squeeze} height={wide * squeeze} rx={0.08} />}
                    <rect className={kind} x={at} width={long} y={top} height={tall} rx={0.1} />
                    {detail && <rect className="back" x={at + long * (bed ? 0.78 : 0.74)} width={long * (bed ? 0.15 : 0.26)} y={top + tall * (bed ? 0.15 : 0)} height={tall * (bed ? 0.7 : 1)} rx={0.07} />}
                  </g>
                );
              });
              if (block < blocks.length - 1) y += AISLE;
              return seatsHere;
            })
          ];
        });
      })}
    </svg>
  );
}
