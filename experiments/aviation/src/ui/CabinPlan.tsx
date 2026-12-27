import type { Cabin } from "../engine/cabin.ts";
import { bodyWidth, sectionAt } from "../engine/layout.ts";
import type { Performance } from "../engine/performance.ts";
import type { Design } from "../engine/types.ts";

/** The cabin from above, nose to the left, to scale. */
export function CabinPlan({ design, result }: { design: Design; result: Performance }) {
  const { cabin, layout } = result;
  const blended = design.body === "blended";
  const half = blended ? bodyWidth(design) / 2 : design.diameter / 2;
  const steps = Array.from({ length: 121 }, (_, index) => (design.length * (index / 120)));
  const side = (sign: number): string[] => steps.map((x) => `${x.toFixed(2)},${(sign * sectionAt(design, layout, x).half).toFixed(2)}`);
  const outline = [...side(-1), ...side(1).reverse()].join(" ");
  return (
    <div className="plan">
      <div className="plan-head">
        <strong>{cabin.seats} seats</strong>
        <span><i className="key business" />{cabin.business} business</span>
        <span><i className="key economy" />{cabin.economy} economy</span>
        <span>{cabin.aisles === 1 ? "One aisle" : cabin.aisles === 2 ? "Two aisles" : `${cabin.aisles} aisles`}, {cabin.lavatories} {cabin.lavatories === 1 ? "lavatory" : "lavatories"}</span>
      </div>
      <div className="plan-scroll">
        <svg viewBox={`-1 ${-half - 0.8} ${design.length + 2} ${half * 2 + 1.6}`} role="img" aria-label={`Cabin plan with ${cabin.seats} seats`}>
          <polygon points={outline} className="hull" />
          {cabin.zones.map((zone, index) => zone.kind === "service"
            ? [-1, 1].map((way) => <rect key={`${index}${way}`} className="service" x={zone.x + 0.08} width={zone.length - 0.16} height={zone.width / 2 - 0.45} y={way < 0 ? -zone.width / 2 : 0.45} rx={0.08} />)
            : [-1, 1].map((way) => <rect key={`${index}${way}`} className="door" x={zone.x + zone.length / 2 - 0.4} width={0.8} height={0.14} y={way * (blended ? zone.width / 2 : half) - 0.07} />))}
          {cabin.rows.map((row, index) => <Row key={index} row={row} />)}
        </svg>
      </div>
    </div>
  );
}

function Row({ row }: { row: Cabin["rows"][number] }) {
  const seats = row.blocks.reduce((sum, count) => sum + count, 0);
  const aisle = row.blocks.length > 1 ? (row.width - seats * row.seatWidth) / (row.blocks.length - 1) : 0;
  let y = row.blocks.length > 1 ? -row.width / 2 : (-seats * row.seatWidth) / 2;
  const long = row.kind === "business" ? row.pitch * 0.78 : 0.5;
  return row.blocks.map((count, block) => {
    const from = y;
    y += count * row.seatWidth + aisle;
    return Array.from({ length: count }, (_, seat) => (
      <rect key={`${block}-${seat}`} className={row.kind} x={row.x + row.pitch - long} width={long} y={from + seat * row.seatWidth + 0.03} height={row.seatWidth - 0.06} rx={0.1} />
    ));
  });
}
