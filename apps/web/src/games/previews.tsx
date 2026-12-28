import { PieceGlyph } from "./chess/pieces";
import { pipsOf } from "./dominoes/DominoTile";

// A small picture of each game for its lobby card: a corner of a game under
// way, drawn as the game itself draws it. Dots follows the theme; Star Battle
// keeps its space, Chess its wooden board, Dominoes its felt, Sputnik Catch
// its handheld, Torpedo Run its periscope and Crossmath its paper on every
// theme, as their pages do.
export function GamePreview({ game }: { game: string }) {
  if (game === "checkers") return <CheckersPreview />;
  if (game === "dots") return <DotsPreview />;
  if (game === "starbattle") return <StarBattlePreview />;
  if (game === "chess") return <ChessPreview />;
  if (game === "dominoes") return <DominoesPreview />;
  if (game === "sputnik") return <SputnikPreview />;
  if (game === "torpedo") return <TorpedoPreview />;
  if (game === "crossmath") return <CrossmathPreview />;
  if (game === "football") return <FootballPreview />;
  if (game === "aviation") return <AviationPreview />;
  return null;
}

/** Torpedo Run: the periscope's lens by day, a torpedo's wake closing on a destroyer. */
function TorpedoPreview() {
  const ship = "#121a1c";
  return (
    <svg className="game-preview is-torpedo" viewBox={VIEW} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="torpedo-preview-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a86a4" />
          <stop offset="1" stopColor="#9fc2cb" />
        </linearGradient>
        <linearGradient id="torpedo-preview-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f5b64" />
          <stop offset="1" stopColor="#0b3037" />
        </linearGradient>
        <clipPath id="torpedo-preview-lens">
          <rect x="12" y="10" width="176" height="92" rx="46" />
        </clipPath>
      </defs>
      <rect width="200" height="112" fill="#0b2422" />
      <g clipPath="url(#torpedo-preview-lens)">
        <rect x="0" y="0" width="200" height="52" fill="url(#torpedo-preview-sky)" />
        <rect x="0" y="52" width="200" height="60" fill="url(#torpedo-preview-sea)" />
        <path d="M40 34 C44 30 52 30 56 32 C60 27 70 27 73 32 C78 31 84 32 86 34 Z M128 24 C131 21 137 21 140 23 C143 19 151 19 153 23 C157 22 161 23 163 24 Z" fill="#ecdfc0" />
        <path d="M118 57 L160 57 L166 52 L164 59 L119 59 Z M130 57 V53 H140 V57 Z M135 53 V46 H136 V53 Z" fill={ship} />
        <path d="M30 70 L76 70 L72 74 L33 74 Z M34 70 V64 H42 V70 Z M36 64 V61 H39 V64 Z" fill={ship} />
        {[[100, 98, 3.4], [104, 88, 3], [108, 79, 2.6], [112, 71, 2.2], [116, 65, 1.8]].map(([x, y, r]) => (
          <circle key={y} cx={x} cy={y} r={r} fill="#ffd27a" opacity={0.5 + r / 8} />
        ))}
        <g stroke="#f6ecd4" strokeOpacity="0.75" strokeWidth="1">
          <line x1="100" y1="16" x2="100" y2="46" />
          <line x1="100" y1="58" x2="100" y2="96" />
          <line x1="30" y1="52" x2="94" y2="52" />
          <line x1="106" y1="52" x2="170" y2="52" />
        </g>
      </g>
      <rect x="12" y="10" width="176" height="92" rx="46" fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="6" />
    </svg>
  );
}

/** Sputnik Catch: a corner of the handheld's LCD mid-run. */
function SputnikPreview() {
  const ink = "#1b2119";
  const lcd = "#c5cbb2";
  const sputnik = (x: number, y: number, opacity = 1) => (
    <g opacity={opacity}>
      <path d={`M${x - 3},${y - 1} l-8,-5 M${x - 3},${y} l-9,-1 M${x - 3},${y + 1} l-8,3`} stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
      <circle cx={x} cy={y} r="3.4" fill={lcd} stroke={ink} strokeWidth="1.4" />
    </g>
  );
  return (
    <svg className="game-preview is-sputnik" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect width="200" height="112" fill="#dcd8cd" />
      <rect x="20" y="6" width="160" height="100" rx="8" fill="#123f3c" />
      <rect x="24" y="10" width="152" height="92" rx="5" fill={lcd} />
      <g fill="#5a6976">
        {[[70, 20], [120, 28], [150, 46], [40, 72], [160, 86], [96, 18]].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="1" />)}
      </g>
      <g opacity="0.08" fill={ink}>
        <rect x="134" y="16" width="7" height="13" rx="1" />
        <rect x="144" y="16" width="7" height="13" rx="1" />
      </g>
      <text x="153" y="29" fill={ink} fontSize="14" fontFamily="'Arial Black', sans-serif">7</text>
      <rect x="28" y="24" width="28" height="15" rx="3" fill="#b1b79e" stroke="#5a6976" strokeWidth="1.2" />
      <circle cx="35" cy="31.5" r="3.2" fill="#9fb1b6" stroke="#5a6976" strokeWidth="1" />
      <path d="M47 27.5l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.5-2.5 1.5.6-2.8-2.1-1.9 2.8-.3z" fill="#b8322a" />
      <line x1="58" y1="37" x2="96" y2="52" stroke="#6f6c62" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="144" y="60" width="28" height="15" rx="3" fill="#b1b79e" stroke="#5a6976" strokeWidth="1.2" />
      <line x1="142" y1="73" x2="118" y2="83" stroke="#6f6c62" strokeWidth="2.5" strokeLinecap="round" />
      {sputnik(70, 37)}
      {sputnik(88, 44)}
      <g transform="translate(138 70) scale(-1 1)">{sputnik(0, 0, 0.12)}</g>
      <g stroke={ink} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M84 52 Q86 62 92 63 Q98 62 100 52" fill={lcd} />
        <ellipse cx="92" cy="52" rx="8" ry="2.4" fill="none" strokeWidth="1.8" />
        <path d="M108 72 L101 64 L99 54" fill="none" strokeWidth="3" strokeLinecap="round" />
        <path d="M118 46 L120 36" fill="none" />
        <rect x="104" y="46" width="24" height="18" rx="4" fill={lcd} />
        <circle cx="111" cy="54" r="3" fill={lcd} />
        <circle cx="120" cy="54" r="3" fill={lcd} />
        <rect x="106" y="65" width="20" height="21" rx="3" fill={lcd} />
      </g>
      <circle cx="120.5" cy="35" r="2" fill={ink} />
      <circle cx="110" cy="54.5" r="1.4" fill={ink} />
      <circle cx="119" cy="54.5" r="1.4" fill={ink} />
      <path d="M116 70l1 2.2 2.4.2-1.8 1.6.5 2.3-2.1-1.2-2.1 1.2.5-2.3-1.8-1.6 2.4-.2z" fill={ink} />
      <rect x="103" y="87" width="26" height="8" rx="4" fill={ink} />
    </svg>
  );
}

const VIEW = "0 0 200 112";

function DotsPreview() {
  const lines = [16, 36, 56, 76, 96, 116, 136, 156, 176, 196];
  const ring = [[76, 36], [96, 16], [116, 36], [116, 56], [96, 76], [76, 56]];
  return (
    <svg className="game-preview is-dots" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect className="game-preview-ground" width="200" height="112" />
      <g className="game-preview-grid">
        {lines.map((x) => <line key={`v${x}`} x1={x} y1={0} x2={x} y2={112} />)}
        {[16, 36, 56, 76, 96].map((y) => <line key={`h${y}`} x1={0} y1={y} x2={200} y2={y} />)}
      </g>
      <polygon className="game-preview-ring" points={ring.map((p) => p.join(",")).join(" ")} />
      <g className="game-preview-red">
        {[...ring, [156, 76], [36, 96]].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="5" />)}
      </g>
      <g className="game-preview-blue">
        <circle cx="96" cy="36" r="5" opacity="0.45" />
        <circle cx="96" cy="56" r="5" opacity="0.45" />
        {[[56, 76], [136, 36], [156, 56], [36, 36], [176, 96]].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="5" />)}
      </g>
    </svg>
  );
}

function StarBattlePreview() {
  const stars = [[14, 18, 1], [52, 9, 0.8], [91, 30, 1.2], [133, 12, 0.8], [176, 26, 1], [22, 74, 0.9], [70, 100, 1.1], [118, 84, 0.8], [160, 102, 1], [188, 66, 0.8]];
  return (
    <svg className="game-preview is-starbattle" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect width="200" height="112" fill="#0a1422" />
      <g fill="#ffffff">{stars.map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} />)}</g>
      <path d="M40 0V112M80 0V112M120 0V112M160 0V112M0 37H200M0 75H200" stroke="#6fa3c8" strokeOpacity="0.22" />
      <rect x="44" y="44" width="72" height="24" rx="12" fill="#2b4a63" stroke="#8ec5e8" strokeWidth="1.5" />
      <circle cx="104" cy="56" r="6" fill="#8ec5e8" />
      <rect x="128" y="81" width="24" height="24" rx="12" fill="#2b4a63" stroke="#8ec5e8" strokeWidth="1.5" />
      <g transform="translate(60 56)">
        <circle r="12" fill="#f2a33a" opacity="0.35" />
        <path d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3z" fill="#f5c45e" />
      </g>
      <circle cx="160" cy="18" r="4" fill="none" stroke="#6fa3c8" strokeWidth="1.5" />
      <circle cx="20" cy="94" r="4" fill="none" stroke="#6fa3c8" strokeWidth="1.5" />
    </svg>
  );
}

const SQUARE = 25;
// White's half of a game a few moves in, ranks 1 to 5 (the fifth cut by the edge).
const PIECES: [string, string][] = [
  ["a1", "R"], ["c1", "B"], ["d1", "Q"], ["f1", "R"], ["g1", "K"],
  ["a2", "P"], ["b2", "P"], ["c2", "P"], ["f2", "P"], ["g2", "P"], ["h2", "P"],
  ["c3", "N"], ["f3", "N"],
  ["b4", "b"], ["d4", "P"], ["e4", "P"],
  ["d5", "p"], ["f5", "p"]
];

const xOf = (square: string) => (square.charCodeAt(0) - 97) * SQUARE;
const yOf = (square: string) => 112 - Number(square[1]) * SQUARE;

function ChessPreview() {
  const squares: { x: number; y: number; dark: boolean }[] = [];
  for (let rank = 1; rank <= 5; rank++) {
    for (let file = 0; file < 8; file++) {
      squares.push({ x: file * SQUARE, y: 112 - rank * SQUARE, dark: (file + rank) % 2 === 1 });
    }
  }
  return (
    <svg className="game-preview is-chess" viewBox={VIEW} aria-hidden="true" focusable="false">
      {squares.map(({ x, y, dark }) => (
        <rect key={`${x},${y}`} x={x} y={y} width={SQUARE} height={SQUARE} className={dark ? "game-preview-dark" : "game-preview-light"} />
      ))}
      {["e2", "e4"].map((square) => (
        <rect key={square} x={xOf(square)} y={yOf(square)} width={SQUARE} height={SQUARE} className="game-preview-last" />
      ))}
      {PIECES.map(([square, letter]) => <PieceGlyph key={square} letter={letter} x={xOf(square)} y={yOf(square)} size={SQUARE} />)}
    </svg>
  );
}

const PIP = 11;
// A stretch of a line on the felt, doubles crosswise, with a tile in hand below.
const LINE: { x: number; y: number; v: boolean; a: number; b: number }[] = [
  { x: 10, y: 38, v: false, a: 6, b: 2 },
  { x: 46, y: 29, v: true, a: 2, b: 2 },
  { x: 64, y: 38, v: false, a: 2, b: 5 },
  { x: 100, y: 38, v: false, a: 5, b: 3 },
  { x: 136, y: 29, v: true, a: 3, b: 3 },
  { x: 154, y: 38, v: false, a: 3, b: 1 },
  { x: 172, y: 56, v: true, a: 1, b: 4 }
];

function PreviewTile({ x, y, v, a, b }: { x: number; y: number; v: boolean; a: number; b: number }) {
  const half = 18;
  const w = v ? half : 2 * half;
  const h = v ? 2 * half : half;
  const pips = (n: number, ox: number, oy: number) =>
    pipsOf(n, v).map(([px, py]) => <circle key={`${ox},${oy},${px},${py}`} cx={x + ox + (px / 100) * half} cy={y + oy + (py / 100) * half} r={PIP / 6} fill="#1d1a16" />);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill="#f4ecd8" stroke="#cbbd99" />
      <line x1={v ? x + 3 : x + half} y1={v ? y + half : y + 3} x2={v ? x + half - 3 : x + half} y2={v ? y + half : y + half - 3} stroke="#a99b7b" />
      {pips(a, 0, 0)}
      {pips(b, v ? 0 : half, v ? half : 0)}
    </g>
  );
}

function DominoesPreview() {
  return (
    <svg className="game-preview is-dominoes" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect width="200" height="112" fill="#1f4d3c" />
      {LINE.map((tile) => <PreviewTile key={`${tile.x},${tile.y}`} {...tile} />)}
      <rect x="40" y="86" width="18" height="36" rx="3" fill="#6b2a24" stroke="#4a1c18" />
      <rect x="62" y="86" width="18" height="36" rx="3" fill="#6b2a24" stroke="#4a1c18" />
    </svg>
  );
}

function CheckersPreview() {
  return <svg className="game-preview is-checkers" viewBox="0 0 200 112" aria-hidden="true"><rect width="200" height="112" fill="#77543a" />{Array.from({length:32},(_,i)=>{const r=Math.floor(i/8),c=i%8;return <rect key={i} x={c*25} y={r*28} width={25} height={28} fill={(r+c)%2 ? "#73523c" : "#dfc99e"}/>;})}{[[1,0],[3,0],[5,0],[7,0],[0,1],[6,1],[1,2],[3,2],[2,3],[6,3]].map(([c,r],i)=><circle key={i} cx={c*25+12.5} cy={r*28+14} r={10} fill={r<2?"#2e231d":"#ead9b2"} stroke={r<2?"#b49760":"#a88852"} strokeWidth="2"/>)}</svg>;
}

/** Crossmath: the corner of an easy puzzle on its paper — given numbers shaded,
 *  tiles laid, one square still dashed, the totals printed at the row ends. */
function CrossmathPreview() {
  const S = 24;
  const xs = [26, 64, 102];
  const ys = [24, 62, 100];
  // Row by row: [value, kind] — g given, t tile, e empty.
  const grid: [string, "g" | "t" | "e"][][] = [
    [["2", "g"], ["3", "t"], ["", "e"]],
    [["4", "t"], ["1", "g"], ["5", "t"]],
    [["6", "t"], ["", "e"], ["10", "g"]]
  ];
  const totals = ["10", "10", "20"];
  const fills = { g: { fill: "#e2d9c5", stroke: "#cfc4ad", dash: undefined }, t: { fill: "#ebd3a6", stroke: "#c8a874", dash: undefined }, e: { fill: "none", stroke: "#cfc4ad", dash: "3 2" } };
  return (
    <svg className="game-preview is-crossmath" viewBox={VIEW} aria-hidden="true" focusable="false" fontFamily="'Source Serif 4', Georgia, serif" textAnchor="middle">
      <rect width="200" height="112" fill="#f4edde" />
      {grid.map((row, r) =>
        row.map(([value, kind], c) => (
          <g key={`${r}-${c}`}>
            <rect x={xs[c]} y={ys[r]} width={S} height={S} rx="2.5" fill={fills[kind].fill} stroke={fills[kind].stroke} strokeDasharray={fills[kind].dash} />
            {value && <text x={xs[c] + S / 2} y={ys[r] + 17} fontSize="15" fontWeight={kind === "g" ? 700 : 600} fill="#1c1915">{value}</text>}
          </g>
        ))
      )}
      {ys.map((y, r) => (
        <g key={`ops${r}`} fill="#8b8476" fontSize="15">
          <text x={xs[0] + S + 7} y={y + 17}>+</text>
          <text x={xs[1] + S + 7} y={y + 17}>+</text>
          <text x={xs[2] + S + 10} y={y + 17}>=</text>
          <text x={172} y={y + 17} fill="#1c1915" fontWeight="700">{totals[r]}</text>
        </g>
      ))}
      {[0, 1].map((r) => xs.map((x) => <text key={`down${r}-${x}`} x={x + S / 2} y={ys[r] + S + 11} fill="#8b8476" fontSize="12">+</text>))}
    </svg>
  );
}

/** Football Dynasty: a floodlit pitch from the stand, a move down the wing to a header. */
function FootballPreview() {
  const stripes = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <svg className="game-preview is-football" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect width="200" height="112" fill="#0f2a1a" />
      {stripes.map((i) => <rect key={i} x={i * 25} y="0" width="25" height="112" fill={i % 2 ? "#2f7a3a" : "#2a6d34"} />)}
      <g fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.2">
        <rect x="8" y="8" width="184" height="96" />
        <line x1="100" y1="8" x2="100" y2="104" />
        <circle cx="100" cy="56" r="14" />
        <rect x="8" y="32" width="22" height="48" />
        <rect x="170" y="32" width="22" height="48" />
        <rect x="192" y="47" width="4" height="18" />
      </g>
      <path d="M60 86 Q110 100 150 70 L176 54" fill="none" stroke="#f2d9ad" strokeWidth="1.4" strokeDasharray="3 3" />
      {[[60, 86, "#c8402d"], [150, 70, "#c8402d"], [176, 54, "#c8402d"], [182, 60, "#1e4b8f"], [140, 50, "#1e4b8f"], [186, 56, "#e8c34a"]].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="4" fill={c as string} stroke="#0b1a10" strokeWidth="1" />
      ))}
      <circle cx="176" cy="50" r="2.4" fill="#fff" stroke="#222" strokeWidth=".6" />
    </svg>
  );
}

/** Aviation Dynasty: the globe at night, the routes from one city, an airliner over it. */
function AviationPreview() {
  const cities: [number, number][] = [[42, 74], [64, 96], [158, 92], [176, 66]];
  return (
    <svg className="game-preview is-aviation" viewBox={VIEW} aria-hidden="true" focusable="false">
      <rect width="200" height="112" fill="#0b1720" />
      <circle cx="104" cy="132" r="92" fill="#12303f" stroke="#1f5163" strokeWidth="1.5" />
      <g fill="#2b5c57">
        <path d="M38 78 Q50 58 74 60 Q90 62 84 74 Q78 88 62 86 Q58 100 44 98 Q34 92 38 78Z" />
        <path d="M112 56 Q136 48 158 62 Q180 76 172 92 Q156 86 146 94 Q128 92 124 78 Q108 72 112 56Z" />
      </g>
      <g fill="none" stroke="#35c9d6" strokeWidth="1.3">
        {cities.map(([x, y]) => <path key={x} d={`M116 76 Q${(116 + x) / 2} ${Math.min(76, y) - 24} ${x} ${y}`} />)}
      </g>
      <g fill="#f1f6f8">{cities.map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.2" />)}<circle cx="116" cy="76" r="3.4" fill="#f2a33a" /></g>
      <g transform="translate(58 34) rotate(-6)">
        <path d="M70 -4 L80 -22 L87 -22 L82 -3Z" fill="#f2a33a" />
        <path d="M0 1 Q3 -6 14 -6 L80 -6 Q86 -5 85 -2 L64 5 L12 5 Q2 5 0 1Z" fill="#f4f6f8" />
        <path d="M34 2 L58 18 L64 18 L52 1Z" fill="#9fb0ba" />
        <rect x="33" y="5" width="13" height="7" rx="3" fill="#dfe5e9" />
        <path d="M5 -2 L10 -3.5 L10 -1 L4 0Z" fill="#263742" />
      </g>
    </svg>
  );
}
