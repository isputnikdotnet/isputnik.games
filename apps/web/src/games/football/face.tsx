// A drawn face for every player (docs/football-plan.md › Branding: the game
// ships no photographs). Picked from his id within the world, so he keeps it
// all his career; only age changes it, greying and thinning the hair. Skin tone
// is drawn at random like the rest, never from his nationality.

const SKIN = ["#f6d7c3", "#ecc0a1", "#d9a47f", "#c08660", "#9a6544", "#714630", "#4f3021"];
const HAIR = ["#1c1410", "#3b2416", "#5f3a1d", "#8b5a2b", "#b7834a", "#d8b878", "#7a2e12"];
const GREY = "#a8a29a";
const WHITE = "#dcd8d2";

/** A small deterministic generator from a text seed (FNV-1a + xorshift). */
function generator(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let state = h >>> 0 || 1;
  return (n: number) => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % n;
  };
}

export interface FaceLook {
  skin: string;
  hair: string;
  /** 0 shaved, 1 short, 2 crop with a fringe, 3 curly, 4 long, 5 bun. */
  style: number;
  /** How far the hairline has gone back, 0–2. */
  receding: number;
  /** 0 none, 1 stubble, 2 full beard, 3 moustache. */
  beard: number;
  brows: number;
  eyes: number;
  mouth: number;
  ears: number;
  shirt: string;
}

/** What a player looks like: the same every time for the same world and id. */
export function faceFor(worldId: string, playerId: number, age: number): FaceLook {
  const pick = generator(`${worldId}:${playerId}`);
  const skin = SKIN[pick(SKIN.length)];
  let hair = HAIR[pick(HAIR.length)];
  let style = pick(6);
  const beard = [0, 0, 0, 1, 1, 2, 3][pick(7)];
  const greyAt = 31 + pick(8);
  const thinAt = 30 + pick(10);
  if (age >= greyAt) hair = age >= greyAt + 5 ? WHITE : GREY;
  const receding = age < thinAt ? 0 : age < thinAt + 4 ? 1 : 2;
  if (receding === 2 && style > 2 && pick(2)) style = 0;
  return {
    skin,
    hair,
    style,
    receding,
    beard,
    brows: pick(3),
    eyes: pick(3),
    mouth: pick(3),
    ears: pick(2),
    shirt: `hsl(${pick(360)} ${35 + pick(30)}% ${32 + pick(16)}%)`
  };
}

/** Draws the face in a 120×120 box, round like the photos. */
export function PlayerFace({ look, size }: { look: FaceLook; size: number }) {
  const { skin, hair, style, receding, beard } = look;
  const top = 26 + receding * 5;
  const eyeY = 54;
  return (
    <svg className="fb-photo fb-face" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="60" fill="var(--fb-face-ground, #e7ebef)" />
      {style === 4 && <path d={`M30 ${top + 14} Q28 92 40 100 L80 100 Q92 92 90 ${top + 14} Z`} fill={hair} />}
      {/* Shirt and neck. */}
      <path d="M14 120 Q18 92 46 86 L74 86 Q102 92 106 120 Z" fill={look.shirt} />
      <path d="M48 86 L60 98 L72 86" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="3" />
      <rect x="51" y="70" width="18" height="18" rx="6" fill={skin} />
      <rect x="51" y="78" width="18" height="6" fill="rgba(0,0,0,.08)" />
      {/* Ears and head. */}
      <ellipse cx="35" cy={eyeY + 4} rx={look.ears ? 6 : 5} ry={look.ears ? 9 : 8} fill={skin} />
      <ellipse cx="85" cy={eyeY + 4} rx={look.ears ? 6 : 5} ry={look.ears ? 9 : 8} fill={skin} />
      <ellipse cx="60" cy="54" rx="25" ry="30" fill={skin} />
      {/* Hair. */}
      {style === 1 && <path d={`M35 ${top + 18} Q36 ${top - 4} 60 ${top - 6} Q84 ${top - 4} 85 ${top + 18} Q72 ${top + 6} 60 ${top + 6} Q48 ${top + 6} 35 ${top + 18} Z`} fill={hair} />}
      {style === 2 && <path d={`M34 ${top + 22} Q34 ${top - 6} 60 ${top - 7} Q86 ${top - 6} 86 ${top + 22} Q80 ${top + 8} 70 ${top + 12} Q58 ${top + 4} 46 ${top + 13} Q40 ${top + 12} 34 ${top + 22} Z`} fill={hair} />}
      {style === 3 && (
        <g fill={hair}>
          {[36, 44, 52, 60, 68, 76, 84].map((x, i) => <circle key={x} cx={x} cy={top + 6 - (i % 2) * 4 - (x > 40 && x < 80 ? 4 : 0)} r="8" />)}
        </g>
      )}
      {style === 4 && <path d={`M33 ${top + 24} Q32 ${top - 8} 60 ${top - 8} Q88 ${top - 8} 87 ${top + 24} Q78 ${top + 4} 60 ${top + 6} Q42 ${top + 4} 33 ${top + 24} Z`} fill={hair} />}
      {style === 5 && (
        <g fill={hair}>
          <circle cx="60" cy={top - 10} r="9" />
          <path d={`M35 ${top + 16} Q36 ${top - 5} 60 ${top - 6} Q84 ${top - 5} 85 ${top + 16} Q72 ${top + 5} 60 ${top + 5} Q48 ${top + 5} 35 ${top + 16} Z`} />
        </g>
      )}
      {style === 0 && <path d={`M37 ${top + 14} Q40 ${top - 2} 60 ${top - 3} Q80 ${top - 2} 83 ${top + 14} Q72 ${top + 6} 60 ${top + 6} Q48 ${top + 6} 37 ${top + 14} Z`} fill={hair} opacity="0.35" />}
      {/* Brows, eyes, nose, mouth. */}
      <g stroke={hair === WHITE || hair === GREY ? "#6b6560" : hair} strokeWidth={look.brows === 2 ? 3.4 : 2.6} strokeLinecap="round" fill="none">
        <path d={look.brows === 1 ? `M44 ${eyeY - 8} L54 ${eyeY - 9}` : `M44 ${eyeY - 7} Q49 ${eyeY - 11} 54 ${eyeY - 8}`} />
        <path d={look.brows === 1 ? `M66 ${eyeY - 9} L76 ${eyeY - 8}` : `M66 ${eyeY - 8} Q71 ${eyeY - 11} 76 ${eyeY - 7}`} />
      </g>
      {look.eyes === 2 ? (
        <g stroke="#2a211c" strokeWidth="2.4" strokeLinecap="round">
          <path d={`M46 ${eyeY} L52 ${eyeY}`} />
          <path d={`M68 ${eyeY} L74 ${eyeY}`} />
        </g>
      ) : (
        <g fill="#2a211c">
          <circle cx="49" cy={eyeY} r={look.eyes ? 3.2 : 2.6} />
          <circle cx="71" cy={eyeY} r={look.eyes ? 3.2 : 2.6} />
        </g>
      )}
      <path d={`M60 ${eyeY + 2} Q57 ${eyeY + 12} 61 ${eyeY + 13}`} stroke="rgba(0,0,0,.25)" strokeWidth="2" fill="none" strokeLinecap="round" />
      {beard === 1 && <path d="M38 62 Q40 86 60 86 Q80 86 82 62 Q78 78 60 79 Q42 78 38 62 Z" fill={hair} opacity="0.3" />}
      {beard === 2 && <path d="M36 58 Q38 90 60 90 Q82 90 84 58 Q80 76 72 74 Q60 70 48 74 Q40 76 36 58 Z" fill={hair} />}
      {beard === 3 && <path d="M50 70 Q60 65 70 70 Q60 69 50 70 Z" stroke={hair} strokeWidth="3" fill={hair} />}
      <path
        d={look.mouth === 0 ? "M52 74 Q60 80 68 74" : look.mouth === 1 ? "M53 75 L67 75" : "M51 73 Q60 82 69 73 Q60 77 51 73 Z"}
        stroke="#7a3b2e"
        strokeWidth="2.4"
        fill={look.mouth === 2 ? "#fff" : "none"}
        strokeLinecap="round"
      />
    </svg>
  );
}
