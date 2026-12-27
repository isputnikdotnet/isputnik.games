import { useId, useState } from "react";
import type { GroundLook } from "./api";
import { usePictureUrl } from "./parts";

type Stage = 1 | 2 | 3 | 4 | 5;

// Matches the capacity bands in the server's ground view, including saved clubs.
export function stadiumStage(capacity: number): Stage {
  return capacity < 8000 ? 1 : capacity < 15000 ? 2 : capacity < 25000 ? 3 : capacity < 40000 ? 4 : 5;
}

/** Actual ground stage drives the scale: promotion doesn't grant unbuilt facilities. */
export function Stadium({ stage = 5, floodlights = stage > 1, stands }: { stage?: Stage; floodlights?: boolean; stands?: GroundLook["stands"] }) {
  const id = useId().replace(/:/g, "");
  const top = 226 - stage * 29;
  const width = 290 + stage * 112;
  const left = (900 - width) / 2;
  const roof = stands ? stands.some((stand) => stand.roof) : stage >= 2;
  return (
    <svg className="fb-stadium" data-stage={stage} viewBox="0 0 900 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}sky`} x2="0" y2="1"><stop stopColor={stage < 3 ? "#426d83" : "#101c36"} /><stop offset="1" stopColor="#b28377" /></linearGradient>
        <linearGradient id={`${id}grass`} x2="0" y2="1"><stop stopColor="#438e5a" /><stop offset="1" stopColor="#143b30" /></linearGradient>
        <linearGradient id={`${id}roof`} x2="0" y2="1"><stop stopColor="#8b9eae" /><stop offset="1" stopColor="#263747" /></linearGradient>
        <radialGradient id={`${id}light`}><stop stopColor="#e1faff" stopOpacity=".7" /><stop offset="1" stopColor="#b8eaff" stopOpacity="0" /></radialGradient>
        <pattern id={`${id}seats`} width="13" height="10" patternUnits="userSpaceOnUse"><rect width="13" height="10" fill="#253e53" /><rect x="2" y="3" width="8" height="4" rx="1" fill="#7498b0" /><rect x="3" y="2" width="6" height="2" fill="#adc4cc" /></pattern>
        <pattern id={`${id}net`} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0h5v5" fill="none" stroke="#e5eeee" strokeOpacity=".45" strokeWidth=".6" /></pattern>
        <clipPath id={`${id}pitch`}><path d="M240 273h420l198 132H42z" /></clipPath>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h900v420H0z" />
      <circle cx="716" cy="64" r="24" fill="#f4d6b4" opacity=".5" />
      <path d="M0 201l30-35 28 28 30-47 22 40 27-24 37 38 35-40 32 40 33-21 28 25 58-16 41 22 40-34 38 35 42-40 30 37 41-24 36 29 24-35 44 32 41-45 30 40 45-27 55 42v80H0z" fill="#233f44" />
      <path d="M0 242Q450 219 900 242v178H0z" fill="#18392f" />
      <path d={`M${left} ${top + 15}Q450 ${top - 28} ${900 - left} ${top + 15}v115H${left}z`} fill="#172a39" />
      {Array.from({ length: stage }, (_, deck) => {
        const y = 240 - deck * 29;
        return <g key={deck} data-deck={deck}>
          <path d={`M${left} ${y - 23}Q450 ${y - 57} ${900 - left} ${y - 23}v23Q450 ${y - 11} ${left} ${y}z`} fill={`url(#${id}seats)`} />
          <path d={`M${left} ${y}Q450 ${y - 34} ${900 - left} ${y}`} fill="none" stroke="#9badb7" strokeWidth="3" />
          {Array.from({ length: stage + 3 }, (_, aisle) => {
            const x = left + (width * (aisle + 1)) / (stage + 4);
            return <path key={aisle} d={`M${x} ${y - 35}v25`} stroke="#1c3040" strokeWidth="7" />;
          })}
        </g>;
      })}
      {stage >= 3 && <g fill={`url(#${id}seats)`} stroke="#526f80" strokeWidth="3">
        <path d={`M0 ${top + 20}L${left + 28} ${top + 58}l90 190L0 347z`} />
        <path d={`M900 ${top + 20}L${872 - left} ${top + 58}l-90 190L900 347z`} />
      </g>}
      {roof && <g>
        <path d={`M${left - 20} ${top - 8}Q450 ${top - 60} ${920 - left} ${top - 8}l-15 23Q450 ${top - 28} ${left - 5} ${top + 15}z`} fill={`url(#${id}roof)`} stroke="#9dabb7" />
        {Array.from({ length: stage * 3 + 2 }, (_, i) => {
          const x = left + (width * i) / (stage * 3 + 1);
          return <path key={i} d={`M${x} ${top - 9 - 24 * Math.sin(i / (stage * 3 + 1) * Math.PI)}v22`} stroke="#c1ced4" strokeOpacity=".5" />;
        })}
      </g>}
      <path d="M180 257h540l160 120H20z" fill="#203743" />
      <path d="M230 260h115m12 0h85m16 0h85m12 0h115" stroke="#93c6ce" strokeWidth="5" opacity=".8" />
      <path d="M240 273h420l198 132H42z" fill={`url(#${id}grass)`} />
      <g clipPath={`url(#${id}pitch)`} fill="#a1d485" opacity=".1">
        {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${240 + i * 60} 273h30l${i * 9 - 50} 132h-58z`} />)}
      </g>
      <g stroke="#dfefdb" strokeOpacity=".7" strokeWidth="1.7" fill="none">
        <path d="M246 278h408l182 118H64zM450 278v118" /><ellipse cx="450" cy="327" rx="64" ry="19" />
        <path d="M216 298h82l-40 64H119M684 298h-82l40 64h139M201 310h38l-19 34h-71M699 310h-38l19 34h71" />
      </g>
      <g fill={`url(#${id}net)`} stroke="#e6f0ef" strokeWidth="2"><path d="M133 336v-31l43-20v31zM767 336v-31l-43-20v31z" /></g>
      {floodlights && [70, 830].map((x) => <g key={x}>
        <path d={`M${x} 278V62m-5 216V62`} stroke="#a2b3be" strokeWidth="3" />
        <path d={`M${x - 22} 65l${450 - x} 260h${x < 450 ? -260 : 260}z`} fill="#c2e8f2" opacity=".035" />
        <circle cx={x} cy="61" r="86" fill={`url(#${id}light)`} />
        <rect x={x - 24} y="54" width="48" height="15" rx="2" fill="#e4f9ff" />
        <path d={`M${x - 22} 61h44`} stroke="#9db8c6" strokeDasharray="3 5" strokeWidth="10" />
      </g>)}
      {stage >= 4 && <g><rect x="409" y={top - 12} width="82" height="28" rx="3" fill="#0a1525" stroke="#7c9aaf" /><path d={`M425 ${top + 2}h15m20 0h15`} stroke="#8bf2ba" strokeWidth="5" /></g>}
      <path d="M0 414Q450 378 900 414" fill="none" stroke="#0b2226" strokeWidth="16" />
    </svg>
  );
}

const PHOTOS = import.meta.glob<string>("./grounds/stage-*.{webp,jpg}", { eager: true, query: "?url", import: "default" });
export function groundPhoto(stage: number): string | null {
  const key = Object.keys(PHOTOS).find((path) => path.includes(`stage-${stage}.`));
  return key ? PHOTOS[key] : null;
}

export function GroundPicture({ stage, ground }: { stage: Stage; ground?: Pick<GroundLook, "stands" | "floodlights"> & { photo?: string | null } }) {
  // The club's own photo from its roster first, then the stage's.
  const own = usePictureUrl(ground?.photo);
  const photo = own ?? groundPhoto(stage);
  const [failed, setFailed] = useState<string | null>(null);
  return photo && failed !== photo
    ? <img className="fb-stadium fb-stadium-photo" src={photo} alt="" aria-hidden="true" onError={() => setFailed(photo)} />
    : <Stadium stage={stage} stands={ground?.stands} floodlights={ground?.floodlights} />;
}
