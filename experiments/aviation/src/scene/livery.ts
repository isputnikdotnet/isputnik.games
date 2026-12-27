import { CanvasTexture, SRGBColorSpace } from "three";
import { angleAt as wayTo, sectionAt } from "../engine/layout.ts";
import type { Performance } from "../engine/performance.ts";
import type { Design } from "../engine/types.ts";

// Paint. The fuselage is unrolled onto one canvas: across is nose to tail, down
// is the way round from the top over the +z side, the belly and back up.

export interface Painted {
  texture: CanvasTexture;
  canvas: HTMLCanvasElement;
}

export function newPaint(width: number, height: number): Painted {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, canvas };
}

export function paintFuselage({ canvas, texture }: Painted, design: Design, { layout, cabin }: Performance): void {
  const g = canvas.getContext("2d")!;
  const { width: W, height: H } = canvas;
  const { livery, length } = design;
  const r = layout.radius;
  const px = (x: number): number => (x / length) * W;
  const round = (angle: number): number => (angle / (2 * Math.PI)) * H;
  /** Way round to a height above the centre line, on the +z side. */
  const angleAt = (x: number, y: number): number => wayTo(design, layout, x, y);
  const blended = design.body === "blended";
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = livery.base;
  g.fillRect(0, 0, W, H);

  // Both sides are painted the same: the second is the first turned upside down.
  const sides = (paint: (at: (x: number, angle: number) => [number, number], flip: boolean) => void): void => {
    paint((x, angle) => [px(x), round(angle)], false);
    paint((x, angle) => [px(x), H - round(angle)], true);
  };
  const shape = (points: [number, number][]): void => {
    g.beginPath();
    points.forEach(([x, y], index) => (index ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  const steps = (count: number): number[] => Array.from({ length: count + 1 }, (_, index) => index / count);

  // Belly.
  const line = Math.acos(-0.62);
  g.fillStyle = livery.belly;
  sides((at) => {
    shape([...steps(1).map((s) => at(length * s, line)), at(length, Math.PI), at(0, Math.PI)]);
    g.fill();
  });

  // The tail's colour runs down and forward, with the accent ahead of it.
  const edge = (angle: number, ahead: number): number =>
    length - layout.tailLength * (0.6 + 0.62 * (angle / Math.PI) ** 1.35 + ahead * (0.35 + 0.65 * (angle / Math.PI)));
  for (const [colour, ahead] of [[livery.accent, 0.2], [livery.base, 0.055], [livery.tail, 0.03]] as const) {
    g.fillStyle = colour;
    sides((at) => {
      shape([...steps(40).map((s) => at(edge(s * Math.PI, ahead), s * Math.PI)), at(length, Math.PI), at(length, 0)]);
      g.fill();
    });
  }

  // Joints between the barrels.
  g.fillStyle = "rgba(30,45,60,0.10)";
  for (let x = layout.noseLength; x < length - 2; x += 5.6) g.fillRect(px(x), 0, Math.max(1, px(0.02)), H);

  const metre = { x: px(1), y: H / (2 * Math.PI * r) };
  const box = (x: number, y: number, w: number, h: number, corner: number, flip: boolean, stroke: string | null, fill: string | null): void => {
    const middle = angleAt(x, y);
    const cy = flip ? H - round(middle) : round(middle);
    g.beginPath();
    g.roundRect(px(x) - (w * metre.x) / 2, cy - (h * metre.y) / 2, w * metre.x, h * metre.y, [corner * metre.x]);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(1.2, 0.035 * metre.x); g.stroke(); }
  };

  const windowY = r * 0.16;
  const doors = cabin.zones.filter((zone) => zone.kind !== "service" && (!blended || zone.x < length * 0.35)).map((zone) => ({ ...zone, middle: zone.x + zone.length / 2 }));
  sides((_, flip) => {
    for (let x = cabin.start + 1.6; x < (blended ? length * 0.37 : cabin.end - 1.4); x += 0.54) {
      if (doors.some((door) => Math.abs(door.middle - x) < (door.kind === "door" || cabin.aisles === 2 ? 0.85 : 0.1))) continue;
      box(x, windowY, 0.31, 0.44, 0.14, flip, null, "#c3cad1");
      box(x, windowY, 0.23, 0.35, 0.11, flip, null, "#131c26");
    }
    for (const door of doors) {
      const full = door.kind === "door" || cabin.aisles === 2;
      box(door.middle, full ? r * 0.02 : windowY - 0.12, full ? 0.95 : 0.6, full ? 1.95 : 1.05, 0.16, flip, "rgba(40,55,70,0.75)", null);
      if (full) box(door.middle, windowY + 0.12, 0.16, 0.22, 0.07, flip, null, "#131c26");
    }
  });

  // The flight deck's windows: three panes a side round the top of the nose.
  const n = layout.noseLength;
  const deg = Math.PI / 180;
  const low = (a: number): number => n * (0.255 + 0.13 * (a / (75 * deg)) ** 1.7);
  const high = (a: number): number => n * (0.425 + 0.075 * (a / (75 * deg)));
  sides((at) => {
    for (const [from, to, cut] of [[2, 33, 0], [35.5, 55, 0], [57.5, 74, 0.45]] as const) {
      const along = steps(10).map((s) => (from + (to - from) * s) * deg);
      const lower = along.map((a, index) => at(low(a) + (high(a) - low(a)) * cut * 0.25 * (index / 10), a));
      const upper = along.map((a, index) => at(high(a) - (high(a) - low(a)) * cut * (index / 10), a)).reverse();
      shape([...lower, ...upper]);
      g.fillStyle = "#0d141c";
      g.fill();
      g.strokeStyle = "#6e7883";
      g.lineWidth = Math.max(1.5, 0.03 * metre.x);
      g.stroke();
    }
  });

  // The airline's name over the windows, forward of the wing.
  if (livery.title.trim()) {
    // A blended body wears it on its back, where there is room.
    const size = blended ? 1.9 : Math.min(r * 0.5, 1.5);
    const at = { x: blended ? length * 0.3 : cabin.start + 1.9, y: windowY + 0.42 + size * 0.42 };
    const middle = blended ? H * 0.07 : round(angleAt(at.x, Math.min(at.y, r * 0.86)));
    const tall = blended ? H / (2 * Math.PI * sectionAt(design, layout, length * 0.4).half) : metre.y;
    for (const flip of [false, true]) {
      g.save();
      g.font = `700 100px "Segoe UI", Inter, system-ui, sans-serif`;
      g.textBaseline = "middle";
      g.fillStyle = livery.tail;
      g.letterSpacing = "8px";
      const wide = g.measureText(livery.title).width;
      g.translate(px(at.x), flip ? H - middle : middle);
      const scale = { x: (size * metre.x) / 100, y: (size * tall) / 100 };
      if (flip) { g.scale(-scale.x, -scale.y); g.translate(-wide, 0); } else g.scale(scale.x, scale.y);
      g.fillText(livery.title, 0, 0);
      g.restore();
    }
  }
  texture.needsUpdate = true;
}

/** The fin: the tail's colour with the accent swept across it. */
export function paintFin({ canvas, texture }: Painted, design: Design): void {
  const g = canvas.getContext("2d")!;
  const { width: W, height: H } = canvas;
  g.fillStyle = design.livery.tail;
  g.fillRect(0, 0, W, H);
  // Across is once round the section: trailing edge, leading edge, trailing edge.
  for (const side of [1, -1]) {
    g.save();
    g.translate(W / 2, 0);
    g.scale(side, 1);
    g.lineCap = "butt";
    for (const [colour, wide, shift] of [[design.livery.accent, 0.16, 0], [design.livery.base, 0.025, -0.13]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = H * wide;
      g.beginPath();
      g.moveTo(-10, H * (0.98 + shift));
      g.quadraticCurveTo(W * 0.24, H * (0.72 + shift), W * 0.52, H * (0.3 + shift));
      g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(W * 0.36, H * 0.05, 2, H * 0.9);
    g.restore();
  }
  texture.needsUpdate = true;
}

/** Wings and tailplane: slats, flaps and ailerons drawn as panel lines. */
export function paintWing({ canvas, texture }: Painted, tip: string | null, tipFrom: number): void {
  const g = canvas.getContext("2d")!;
  const { width: W, height: H } = canvas;
  g.fillStyle = "#c9cfd5";
  g.fillRect(0, 0, W, H);
  const y = (share: number): number => H * (1 - share);
  g.fillStyle = "#e6eaee";
  g.fillRect(W * 0.46, 0, W * 0.08, H);
  g.fillStyle = "rgba(35,48,62,0.6)";
  for (const u of [0.13, 0.455, 0.545, 0.87]) g.fillRect(W * u, y(tipFrom), 2.5, H * tipFrom);
  for (const share of [0.12, 0.36, 0.4, 0.68, 0.71, 0.92]) {
    if (share > tipFrom) continue;
    g.fillRect(0, y(share), W * 0.13, 2.5);
    g.fillRect(W * 0.87, y(share), W * 0.13, 2.5);
  }
  if (tip) {
    g.fillStyle = tip;
    g.fillRect(0, 0, W, y(tipFrom));
  }
  texture.needsUpdate = true;
}
