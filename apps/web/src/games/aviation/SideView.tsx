import type { Airline } from "@isputnik/games-engine/aviation/airline/airline";
import type { Model } from "@isputnik/games-engine/aviation/airline/market";

// An aircraft from the side, nose to the left, in the airline's colours. All are on
// one scale. A picture is used where there is one, else a drawing from the figures.

const FILES = import.meta.glob<string>("./pictures/*.webp", { eager: true, query: "?url", import: "default" });
const picture = (name: string): string | undefined => FILES[`./pictures/${name}.webp`];
export const hasPicture = (id: string): boolean => Boolean(picture(id));
/** Metres across the full width: a little more than the longest aircraft. */
const ACROSS = 78;

export function SideView({ model, paint }: { model: Model; paint: Airline["paint"] }) {
  const { id, length } = model;
  const file = picture(id);
  const fin = picture(`${id}-tail`);
  const width = `${Math.min(100, (length / ACROSS) * 100)}%`;
  return (
    <span className="side" aria-hidden>
      {file ? (
        <span className="photo" style={{ width }}>
          <img src={file} alt="" />
          <i style={{ background: paint.base, maskImage: `url("${file}")` }} />
          {fin && <i style={{ background: paint.tail, maskImage: `url("${fin}")` }} />}
        </span>
      ) : <Drawing model={model} paint={paint} width={width} />}
    </span>
  );
}

function Drawing({ model: { length, width: body, span, engines, power, aisles, design }, paint, width }: { model: Model; paint: Airline["paint"]; width: string }) {
  const rise = Math.max(body * 1.15, length * 0.13);
  const top = rise + 0.4;
  const low = top + body;
  const middle = top + body * 0.5;
  const tail = length * 0.985;
  const hull = `M0 ${top + body * 0.62} C${body * 0.25} ${top + body * 0.25} ${body * 0.8} ${top} ${body * 1.7} ${top} L${length * 0.93} ${top} Q${tail} ${top + body * 0.08} ${tail} ${top + body * 0.3} L${length * 0.7} ${low} L${body * 1.5} ${low} C${body * 0.7} ${low} ${body * 0.1} ${top + body * 0.9} 0 ${top + body * 0.62}Z`;
  const root = length * 0.8;
  const fin = `M${root} ${top + 0.1} L${root + length * 0.1} ${top - rise + 0.4} L${root + length * 0.155} ${top - rise + 0.4} L${length * 0.94} ${top + 0.1}Z`;
  const propeller = power === "propeller";
  const high = propeller && !design.look?.low;
  const pod = aisles > 1 ? body * 0.52 : body * (propeller && !high ? 0.36 : 0.5);
  const wing = high ? top + body * 0.04 : top + body * 0.78;
  const reach = Math.min(length * 0.22, span * 0.24);
  const from = length * 0.4;
  const pods = power === "tail" ? [length * 0.76] : engines === 4 ? [from - pod * 0.6, from + pod * 2.3] : [from - pod * 0.6];
  const podTop = power === "tail" ? top + body * 0.12 : high ? wing - pod * 0.15 : propeller ? wing - pod * 0.6 : low - pod * 0.32;
  const rows = Math.floor((length * 0.62) / 1.1);
  return (
    <svg viewBox={`-0.2 0 ${length + 0.4} ${low + pod * 0.8}`} style={{ width }}>
      <path d={fin} fill={paint.tail} />
      <path d={hull} fill={paint.base} />
      <path d={`M${body * 0.42} ${top + body * 0.3} L${body * 0.95} ${top + body * 0.16} L${body * 0.95} ${top + body * 0.34} L${body * 0.42} ${top + body * 0.42}Z`} fill="#263742" />
      {Array.from({ length: rows }, (_, at) => <rect key={at} x={length * 0.17 + at * 1.1} y={middle - body * 0.12} width={0.42} height={0.62} rx={0.2} fill="#4b6270" />)}
      <path d={`M${from} ${wing} L${from + reach} ${wing - (high ? 0 : body * 0.3)} L${from + reach * 1.12} ${wing - (high ? 0 : body * 0.28)} L${from + reach * 0.75} ${wing + body * 0.12}Z`} fill="#9fb0ba" />
      <path d={`M${length * 0.87} ${top + body * 0.26} L${length} ${top + body * 0.16} L${length * 0.96} ${top + body * 0.32}Z`} fill="#9fb0ba" />
      {pods.map((x) => (
        <g key={x}>
          <rect x={x} y={podTop} width={pod * 1.7} height={pod} rx={pod * 0.35} fill={propeller ? "#c4ced4" : "#dfe5e9"} stroke="#8496a1" strokeWidth={0.12} />
          {propeller && <rect x={x - 0.3} y={podTop + pod / 2 - 1.9} width={0.3} height={3.8} rx={0.15} fill="#33434d" />}
        </g>
      ))}
    </svg>
  );
}
