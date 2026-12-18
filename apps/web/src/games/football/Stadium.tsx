import { useId } from "react";
import { usePictureUrl } from "./parts";

/** Original vector ground artwork; decorative, so it never substitutes for fixture data. */
export function Stadium() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="fb-stadium" viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}sky`} x2="0" y2="1">
          <stop stopColor="#0a1528" /><stop offset="1" stopColor="#33576b" />
        </linearGradient>
        <linearGradient id={`${id}grass`} x2="0" y2="1">
          <stop stopColor="#36734b" /><stop offset="1" stopColor="#102e24" />
        </linearGradient>
        <radialGradient id={`${id}light`}>
          <stop stopColor="#e5fbff" stopOpacity=".65" /><stop offset="1" stopColor="#b8eaff" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}seats`} width="12" height="9" patternUnits="userSpaceOnUse">
          <rect width="12" height="9" fill="#162b3b" /><rect x="3" y="2" width="5" height="3" rx="1" fill="#547888" />
        </pattern>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h900v360H0z" />
      <path fill="#101f30" d="M0 110Q450 240 900 110v160H0z" />
      <path fill={`url(#${id}seats)`} d="M0 132Q450 246 900 132v105Q450 300 0 237z" />
      <path fill="none" stroke="#829aa7" strokeWidth="3" d="M0 130Q450 244 900 130M0 182Q450 282 900 182" />
      <path fill="#0c1825" d="M0 50Q450 190 900 50v40Q450 225 0 90z" />
      <path fill="none" stroke="#3b5267" strokeWidth="2" d="M0 55Q450 195 900 55M0 87Q450 222 900 87" />
      {Array.from({ length: 15 }, (_, i) => {
        const x = i * 64;
        const y = 86 + 65 * Math.sin((i / 14) * Math.PI);
        return <g key={i}>
          <path d={`M${x} ${y - 34}v34`} stroke="#4d6476" strokeWidth="2" />
          <ellipse cx={x} cy={y} rx="60" ry="60" fill={`url(#${id}light)`} />
          <rect x={x - 10} y={y - 2} width="20" height="4" rx="2" fill="#e1faff" />
        </g>;
      })}
      <path fill={`url(#${id}grass)`} d="M0 262Q450 244 900 262v98H0z" />
      <g stroke="#76ab86" strokeOpacity=".55" fill="none">
        <path d="M160 275h580l148 80H12zM450 275v80" />
        <ellipse cx="450" cy="311" rx="70" ry="13" />
        <path d="M123 295h105l-36 38H53M777 295H672l36 38h139" />
      </g>
      <path fill="none" stroke="#c2d5db" strokeWidth="2" d="M50 291v-24h64v24M786 291v-24h64v24" />
    </svg>
  );
}

// Photos of grounds by stage (grounds/stage-1.webp … stage-5.webp), when
// they are there; the drawn stadium stands in for any that are missing.
const PHOTOS = import.meta.glob<string>("./grounds/stage-*.{webp,jpg}", { eager: true, query: "?url", import: "default" });

export function groundPhoto(stage: number): string | null {
  const key = Object.keys(PHOTOS).find((path) => path.includes(`stage-${stage}.`));
  return key ? PHOTOS[key] : null;
}

/** A ground's picture: the club's own photo from its roster (its picture
 *  name), else its stage's photo, else the drawing. Decorative. */
export function GroundPicture({ stage, photo: own }: { stage: 1 | 2 | 3 | 4 | 5; photo?: string | null }) {
  const photo = usePictureUrl(own) ?? groundPhoto(stage);
  return photo ? <img className="fb-stadium fb-stadium-photo" src={photo} alt="" aria-hidden="true" /> : <Stadium />;
}
