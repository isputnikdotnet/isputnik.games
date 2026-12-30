import { acrossOf, cabinOf } from "@isputnik/games-engine/aviation/airline/cabins";
import type { Model } from "@isputnik/games-engine/aviation/airline/market";
import { t } from "./text";

const AISLE = 0.55;
/** Metres kept for doors, galleys and lavatories: front, between the classes, back. */
const SERVICE = 2.2;

/** The cabin of an aircraft on sale from above, nose to the left. */
export function SeatMap({ model }: { model: Model }) {
  const { length, width, economy, business, first = 0 } = model;
  const { beds, legroom } = cabinOf(model);
  const half = width / 2;
  const front = width * 1.15;
  const back = length * 0.87;
  const zones = [
    { kind: "first" as const, seats: first, blocks: acrossOf(model, "first"), pitch: 2.2 },
    { kind: "business" as const, seats: business, blocks: acrossOf(model, "business", beds), pitch: beds ? 1.9 : 0.97 },
    { kind: "economy" as const, seats: economy, blocks: acrossOf(model, "economy"), pitch: legroom * 0.0254 }
  ].filter(({ seats }) => seats > 0).map((zone) => { const across = zone.blocks.reduce((sum, count) => sum + count, 0); return { ...zone, across, rows: Math.ceil(zone.seats / across) }; });
  const needed = zones.reduce((sum, { rows, pitch }) => sum + rows * pitch, 0);
  const scale = (back - front - SERVICE * (zones.length + 1)) / needed;
  let x = front + SERVICE;
  const drawn = zones.map((zone) => {
    const from = x;
    x += zone.rows * zone.pitch * scale + SERVICE;
    return { ...zone, from, step: zone.pitch * scale };
  });
  const inside = width - 0.35;
  return (
    <svg className="seatmap" viewBox={`-0.5 ${-half - 0.5} ${length + 1} ${width + 1}`} role="img" aria-label={t("fit.plan", { business, economy })}>
      <path className="hull" d={`M0 0 C${width * 0.15} ${-half * 0.75} ${width * 0.7} ${-half} ${width * 1.25} ${-half} L${length * 0.72} ${-half} Q${length * 0.92} ${-half * 0.85} ${length} 0 Q${length * 0.92} ${half * 0.85} ${length * 0.72} ${half} L${width * 1.25} ${half} C${width * 0.7} ${half} ${width * 0.15} ${half * 0.75} 0 0Z`} />
      {drawn.map(({ kind, seats, blocks, across, rows, from, step }) => {
        const wide = (inside - AISLE * (blocks.length - 1)) / across;
        return Array.from({ length: rows }, (_, row) => {
          const at = from + row * step;
          // The body gets narrower towards the tail: what is left stands closer together.
          const squeeze = at > length * 0.72 ? 1 - 0.28 * ((at - length * 0.72) / (length * 0.15)) : 1;
          let seat = 0;
          let y = -inside / 2;
          return blocks.flatMap((count, block) => {
            const seatsHere = Array.from({ length: count }, () => {
              const place = y;
              y += wide;
              seat += 1;
              return row * across + seat > seats ? null : <rect key={`${row}-${seat}`} className={kind} x={at} width={step * 0.72} y={(place + wide * 0.08) * squeeze} height={wide * 0.84 * squeeze} rx={0.1} />;
            });
            if (block < blocks.length - 1) y += AISLE;
            return seatsHere;
          });
        });
      })}
    </svg>
  );
}
