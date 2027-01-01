import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3, type Material
} from "three";
import type { Trim } from "./trim";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// The things a cabin is made of, in metres. Passengers face -z, y is up, and the window
// is on the +x side. Shapes and materials are made once and used in every picture.

function noise(seed: number): () => number {
  let at = seed;
  return () => { at = (at * 16807) % 2147483647; return at / 2147483647; };
}
function paper(wide: number, high: number, draw: (pen: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  draw(canvas.getContext("2d")!);
  return canvas;
}
function tiled(canvas: HTMLCanvasElement, colour = false): CanvasTexture {
  const made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.anisotropy = 4;
  if (colour) made.colorSpace = SRGBColorSpace;
  return made;
}
const picture = (canvas: HTMLCanvasElement): CanvasTexture => { const made = new CanvasTexture(canvas); made.colorSpace = SRGBColorSpace; made.anisotropy = 4; return made; };

/** Threads over and under each other. */
const weave = (): HTMLCanvasElement => paper(128, 128, (pen) => {
  const luck = noise(7);
  for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) {
    const light = ((x + y) % 2 ? 150 : 88) + luck() * 54;
    pen.fillStyle = `rgb(${light} ${light} ${light})`;
    pen.fillRect(x * 4, y * 4, 4, 4);
    pen.fillStyle = "rgb(30 30 30 / 0.35)";
    if ((x + y) % 2) pen.fillRect(x * 4, y * 4, 1, 4); else pen.fillRect(x * 4, y * 4, 4, 1);
  }
});
/** Yarn is never one even colour. */
const yarn = (): HTMLCanvasElement => paper(256, 256, (pen) => {
  const luck = noise(19);
  pen.fillStyle = "#e6e6e6";
  pen.fillRect(0, 0, 256, 256);
  for (let at = 0; at < 9000; at++) { const light = 150 + luck() * 105; pen.fillStyle = `rgb(${light} ${light} ${light} / 0.55)`; if (luck() > 0.5) pen.fillRect(luck() * 256, luck() * 256, 2, 5); else pen.fillRect(luck() * 256, luck() * 256, 5, 2); }
});
/** Small pores and wrinkles. */
const hide = (): HTMLCanvasElement => paper(256, 256, (pen) => {
  const luck = noise(11);
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, 256, 256);
  for (let at = 0; at < 5200; at++) {
    const light = 70 + luck() * 120;
    pen.fillStyle = `rgb(${light} ${light} ${light} / 0.5)`;
    pen.beginPath();
    pen.ellipse(luck() * 256, luck() * 256, 1 + luck() * 2.6, 0.8 + luck() * 1.6, luck() * 3, 0, 7);
    pen.fill();
  }
});
const pile = (): HTMLCanvasElement => paper(256, 256, (pen) => {
  const luck = noise(5);
  pen.fillStyle = "#4a525c";
  pen.fillRect(0, 0, 256, 256);
  for (let at = 0; at < 15000; at++) { const light = 48 + luck() * 60; pen.fillStyle = `rgb(${light} ${light + 6} ${light + 15} / 0.8)`; pen.fillRect(luck() * 256, luck() * 256, 2, 2); }
});
const wood = (): HTMLCanvasElement => paper(256, 256, (pen) => {
  const luck = noise(3);
  pen.fillStyle = "#7a5437";
  pen.fillRect(0, 0, 256, 256);
  for (let at = 0; at < 150; at++) {
    const y = luck() * 256;
    pen.strokeStyle = luck() > 0.5 ? `rgb(60 36 20 / ${0.1 + luck() * 0.25})` : `rgb(176 128 84 / ${0.1 + luck() * 0.2})`;
    pen.lineWidth = 0.6 + luck() * 2.4;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(80, y + luck() * 14 - 7, 170, y + luck() * 14 - 7, 256, y);
    pen.stroke();
  }
});
const sky = (night: boolean): HTMLCanvasElement => paper(128, 192, (pen) => {
  const luck = noise(23);
  const depth = pen.createLinearGradient(0, 0, 0, 192);
  for (const [at, colour] of (night ? [[0, "#040a1c"], [0.6, "#14264e"], [1, "#46598c"]] : [[0, "#3f8fd2"], [0.55, "#a5d2f0"], [1, "#eef7fc"]]) as [number, string][]) depth.addColorStop(at, colour);
  pen.fillStyle = depth;
  pen.fillRect(0, 0, 128, 192);
  pen.filter = "blur(6px)";
  for (let at = 0; at < 26; at++) { pen.fillStyle = night ? "rgb(120 140 190 / 0.13)" : "rgb(255 255 255 / 0.55)"; pen.beginPath(); pen.ellipse(luck() * 128, 122 + luck() * 60, 12 + luck() * 22, 5 + luck() * 8, 0, 0, 7); pen.fill(); }
});
/** A film: the sun going down over hills and a lake. */
const film = (): HTMLCanvasElement => paper(512, 288, (pen) => {
  const glow = pen.createLinearGradient(0, 0, 0, 180);
  for (const [at, colour] of [[0, "#16244e"], [0.5, "#a7516d"], [0.82, "#f09a5a"], [1, "#ffd58e"]] as const) glow.addColorStop(at, colour);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 512, 288);
  const sun = pen.createRadialGradient(330, 150, 4, 330, 150, 90);
  sun.addColorStop(0, "#fff3c8"); sun.addColorStop(0.18, "#ffe09a"); sun.addColorStop(1, "rgb(255 190 110 / 0)");
  pen.fillStyle = sun;
  pen.fillRect(200, 30, 260, 200);
  const luck = noise(41);
  [["#6d3f63", 150, 46], ["#432c52", 172, 38], ["#241d3c", 196, 28]].forEach(([colour, base, high]) => {
    pen.fillStyle = colour as string;
    pen.beginPath();
    pen.moveTo(0, 288);
    for (let x = 0; x <= 512; x += 16) pen.lineTo(x, (base as number) - (Math.sin(x / 61 + (base as number)) + Math.sin(x / 23) * 0.35 + luck() * 0.18) * (high as number) * 0.6);
    pen.lineTo(512, 288);
    pen.fill();
  });
  pen.fillStyle = "rgb(8 10 22 / 0.72)";
  pen.fillRect(0, 252, 512, 36);
  pen.fillStyle = "#ffffff";
  pen.fillRect(60, 268, 390, 3);
  pen.fillStyle = "#ff9e3d";
  pen.fillRect(60, 267, 150, 5);
  pen.beginPath(); pen.moveTo(24, 260); pen.lineTo(40, 270); pen.lineTo(24, 280); pen.fill();
});
const signal = (on: boolean): HTMLCanvasElement => paper(512, 352, (pen) => {
  pen.fillStyle = on ? "#f4f8fb" : "#2a3138";
  pen.fillRect(0, 0, 512, 352);
  pen.fillStyle = on ? "#0f6f86" : "#3b444c";
  pen.fillRect(0, 0, 512, 46);
  if (on) { pen.fillStyle = "#c9dbe4"; for (const [x, y, wide] of [[40, 262, 430], [40, 286, 360], [40, 310, 400]] as const) pen.fillRect(x, y, wide, 12); }
  pen.strokeStyle = pen.fillStyle = on ? "#10879d" : "#8b959d";
  pen.lineWidth = 17;
  pen.lineCap = "round";
  for (const far of [92, 60, 28]) { pen.beginPath(); pen.arc(256, 214, far, Math.PI * 1.25, Math.PI * 1.75); pen.stroke(); }
  pen.beginPath(); pen.arc(256, 218, 10, 0, 7); pen.fill();
  if (!on) { pen.strokeStyle = "#e0574c"; pen.lineWidth = 13; pen.beginPath(); pen.moveTo(176, 230); pen.lineTo(334, 106); pen.stroke(); }
});

/** A cushion: a box with round edges whose faces stand out a little in the middle. */
export function cushion(wide: number, high: number, deep: number, round: number, bulge = 0.12): BufferGeometry {
  const box = new BoxGeometry(wide, high, deep, 22, 18, 12);
  box.deleteAttribute("normal");
  box.deleteAttribute("uv");
  const made = mergeVertices(box, 1e-5);
  const place = made.getAttribute("position") as BufferAttribute;
  const [half, tall, thick] = [wide / 2, high / 2, deep / 2];
  const edge = Math.min(round, half, tall, thick) * 0.999;
  const [at, core] = [new Vector3(), new Vector3()];
  // The grid is drawn towards the edges, where the shape turns.
  const pull = (value: number, most: number): number => Math.sin((value / most) * Math.PI * 0.5) * most;
  for (let index = 0; index < place.count; index++) {
    at.set(pull(place.getX(index), half), pull(place.getY(index), tall), pull(place.getZ(index), thick));
    core.set(Math.max(-half + edge, Math.min(half - edge, at.x)), Math.max(-tall + edge, Math.min(tall - edge, at.y)), Math.max(-thick + edge, Math.min(thick - edge, at.z)));
    at.sub(core);
    if (at.lengthSq() > 1e-12) at.setLength(edge);
    at.add(core);
    const [x, y, z] = [at.x / half, at.y / tall, at.z / thick];
    at.x *= 1 + bulge * 0.35 * (1 - y * y) * (1 - z * z);
    at.y *= 1 + bulge * (1 - x ** 4) * (1 - z ** 4) * (high < deep ? 1 : 0.3);
    at.z *= 1 + bulge * (1 - x ** 4) * (1 - y ** 4) * (deep < high ? 1 : 0.3);
    place.setXYZ(index, at.x, at.y, at.z);
  }
  made.computeVertexNormals();
  const spots = new Float32Array(place.count * 2);
  for (let index = 0; index < place.count; index++) { spots[index * 2] = (place.getX(index) + place.getZ(index) * 0.7) * 9; spots[index * 2 + 1] = (place.getY(index) + place.getZ(index) * 0.7) * 9; }
  made.setAttribute("uv", new BufferAttribute(spots, 2));
  return made;
}
/** A panel with round corners, lying in x and y. */
export function panel(wide: number, high: number, deep: number, round: number, hole = 0): BufferGeometry {
  const outline = (into: Shape, w: number, h: number, r: number): Shape => {
    into.moveTo(-w + r, -h);
    into.lineTo(w - r, -h); into.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    into.lineTo(w, h - r); into.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    into.lineTo(-w + r, h); into.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    into.lineTo(-w, -h + r); into.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
    return into;
  };
  const shape = outline(new Shape(), wide / 2, high / 2, round);
  if (hole) shape.holes.push(outline(new Shape(), wide / 2 - hole, high / 2 - hole, Math.max(0.004, round - hole)));
  const slope = Math.min(0.008, deep / 3, round / 2);
  const made = new ExtrudeGeometry(shape, { depth: Math.max(0.001, deep - slope * 2), bevelEnabled: true, bevelThickness: slope, bevelSize: slope, bevelOffset: -slope, bevelSegments: 3, curveSegments: 10 });
  made.translate(0, 0, -deep / 2 + slope);
  return made;
}

/** The colours that cloth and leather take from what was chosen. */
function dyes({ fabric, own }: Trim): { cloth: Color; leather: Color } {
  const given = new Color(fabric);
  const tone = { h: 0, s: 0, l: 0 };
  given.getHSL(tone);
  if (!own) return { cloth: given, leather: given.clone().multiplyScalar(0.86) };
  // Cloth is never as bright as paint on a tail, nor quite black.
  return { cloth: new Color().setHSL(tone.h, Math.min(0.72, tone.s * 0.86), Math.min(0.3, Math.max(0.035, tone.l * 0.72))), leather: new Color().setHSL(tone.h, Math.min(0.5, tone.s * 0.65), Math.min(0.22, Math.max(0.025, tone.l * 0.6))) };
}
/** A wing of three feathers on the linen: the airline's sign. */
function sign(pen: CanvasRenderingContext2D, { accent, logo }: Trim): void {
  pen.clearRect(0, 0, 256, 128);
  if (!logo) return;
  const colour = new Color(accent);
  const tone = { h: 0, s: 0, l: 0 };
  colour.getHSL(tone);
  // It has to be seen on white linen.
  pen.fillStyle = `#${colour.setHSL(tone.h, tone.s, Math.min(0.3, tone.l)).getHexString()}`;
  for (const [drop, long] of [[0, 226], [30, 176], [58, 124]] as const) {
    pen.beginPath();
    pen.moveTo(14 + drop * 0.5, 20 + drop);
    pen.bezierCurveTo(70, 50 + drop, 120, 54 + drop * 0.75, 20 + long, 12 + drop * 0.9);
    pen.bezierCurveTo(150, 78 + drop * 0.55, 76, 76 + drop * 0.7, 14 + drop * 0.5, 20 + drop);
    pen.fill();
  }
}
/** Other colours on the same materials: nothing has to be made again. */
export function dye(stuff: Stuff, trim: Trim): void {
  const { cloth, leather } = dyes(trim);
  stuff.cloth.color.copy(cloth);
  stuff.cloth.sheenColor.copy(cloth).lerp(new Color("#ffffff"), 0.22);
  stuff.leather.color.copy(leather);
  stuff.door.color.copy(leather);
  stuff.thread.color.copy(cloth).multiplyScalar(0.45);
  stuff.blanket.color.copy(cloth).lerp(new Color("#cfc6b6"), 0.55);
  stuff.piping.color.set(trim.accent);
  stuff.shell.color.set(trim.shell);
  stuff.frame.color.set(trim.shell).multiplyScalar(0.82);
  const map = stuff.sign.map as CanvasTexture;
  sign((map.image as HTMLCanvasElement).getContext("2d")!, trim);
  map.needsUpdate = true;
}

export function materials(trim: Trim) {
  const { cloth, leather } = dyes(trim);
  const [threads, pores, tufts, grain] = [tiled(weave()), tiled(hide()), tiled(pile(), true), tiled(wood(), true)];
  tufts.repeat.set(5, 14);
  grain.repeat.set(1.4, 1.4);
  const plain = (shade: string, roughness: number, metalness = 0): MeshStandardMaterial => new MeshStandardMaterial({ color: shade, roughness, metalness });
  const made = {
    // Geometry is in metres: upholstery grain needs submillimetre relief.
    cloth: new MeshPhysicalMaterial({ color: cloth, map: tiled(yarn(), true), roughness: 0.94, bumpMap: threads, bumpScale: 0.0016, sheen: 0.3, sheenRoughness: 0.8, sheenColor: cloth.clone().lerp(new Color("#ffffff"), 0.22) }),
    leather: new MeshPhysicalMaterial({ color: leather, roughness: 0.44, bumpMap: pores, bumpScale: 0.00045, clearcoat: 0.16, clearcoatRoughness: 0.48 }),
    pale: new MeshPhysicalMaterial({ color: "#d6cfc2", roughness: 0.55, bumpMap: pores, bumpScale: 0.0004 }),
    linen: new MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 0.95, bumpMap: threads, bumpScale: 0.0005, sheen: 0.3 }),
    blanket: new MeshPhysicalMaterial({ color: cloth.clone().lerp(new Color("#cfc6b6"), 0.55), roughness: 0.97, bumpMap: threads, bumpScale: 0.001, sheen: 0.6 }),
    piping: plain("#ffffff", 0.5), thread: plain("#101010", 0.9), door: plain("#ffffff", 0.42), frame: plain("#a8adb2", 0.36, 0.45), glow: new MeshBasicMaterial({ color: "#ffe2b0" }),
    sign: new MeshStandardMaterial({ map: picture(paper(256, 128, () => {})), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }),
    belt: plain("#32353a", 0.95),
    shell: plain("#c9ced3", 0.42), dark: plain("#33393f", 0.5), wall: plain("#f6f4ef", 0.62), bin: plain("#fbfaf6", 0.4), seam: plain("#9ba2a6", 0.7),
    metal: plain("#b9bec2", 0.28, 0.9), black: plain("#0b0d10", 0.18), brass: plain("#c39a5c", 0.3, 0.85),
    carpet: new MeshStandardMaterial({ map: tufts, roughness: 1, bumpMap: tufts, bumpScale: 0.0015 }), wood: new MeshPhysicalMaterial({ map: grain, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    china: new MeshPhysicalMaterial({ color: "#fbfbf9", roughness: 0.18, clearcoat: 0.6 }), glass: new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, transparent: true, opacity: 0.24, clearcoat: 1 }),
    wine: new MeshPhysicalMaterial({ color: "#5c0f20", roughness: 0.08, clearcoat: 1 }), day: new MeshBasicMaterial({ map: picture(sky(false)) }), night: new MeshBasicMaterial({ map: picture(sky(true)) }),
    film: new MeshBasicMaterial({ map: picture(film()) }), online: new MeshBasicMaterial({ map: picture(signal(true)) }), offline: new MeshBasicMaterial({ map: picture(signal(false)) }),
    lamp: new MeshBasicMaterial({ color: "#ffe9c4" }), led: new MeshBasicMaterial({ color: "#6fe3a1" }), strip: new MeshBasicMaterial({ color: "#ffffff" }), star: new MeshBasicMaterial({ color: "#ffffff" }), ceiling: plain("#fbfaf7", 0.7)
  };
  dye(made, trim);
  return made;
}
export type Stuff = ReturnType<typeof materials>;

const shapes = new Map<string, BufferGeometry>();
/** The same shape is made once. */
export function shaped(key: string, make: () => BufferGeometry): BufferGeometry {
  let made = shapes.get(key);
  if (!made) shapes.set(key, (made = make()));
  return made;
}
export function put(into: Group, shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0], shadow = true): Mesh {
  const mesh = new Mesh(shape, stuff);
  mesh.position.set(x, y, z);
  mesh.rotation.set(...turn);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  into.add(mesh);
  return mesh;
}
export const pad = (wide: number, high: number, deep: number, round: number, bulge?: number): BufferGeometry => shaped(`pad${wide},${high},${deep},${round},${bulge}`, () => cushion(wide, high, deep, round, bulge));
export const plate = (wide: number, high: number, deep: number, round: number, hole?: number): BufferGeometry => shaped(`plate${wide},${high},${deep},${round},${hole}`, () => panel(wide, high, deep, round, hole));
export const rod = (round: number, long: number): BufferGeometry => shaped(`rod${round},${long}`, () => new CylinderGeometry(round, round, long, 20));

export interface SeatBack { screens: 0 | 1 | 2 | 3; power: 0 | 1 | 2; tray?: "open" }
const THICK = { slim: 0.065, usual: 0.105, soft: 0.155 };

/** Tailored seams and a resting lap belt give the seats a human scale. */
function lapBelt(seat: Group, stuff: Stuff, wide: number, y: number): void {
  for (const way of [-1, 1]) put(seat, pad(wide * 0.46, 0.008, 0.043, 0.003, 0), stuff.belt, way * wide * 0.24, y, -0.065, [0, way * 0.16, way * -0.035]);
  put(seat, plate(0.052, 0.04, 0.01, 0.005), stuff.metal, 0, y + 0.009, -0.065, [-Math.PI / 2, 0, 0.12]);
  put(seat, plate(0.03, 0.023, 0.004, 0.003), stuff.dark, 0, y + 0.015, -0.065, [-Math.PI / 2, 0, 0.12]);
}

/** The back of a seat as the one behind sees it, in the plane of the back: screen, sockets, pocket. */
function behind(into: Group, stuff: Stuff, at: number, { screens, power, tray }: SeatBack): void {
  if (screens > 1) {
    const [wide, high, y] = screens === 3 ? [0.345, 0.2, 0.53] : [0.235, 0.138, 0.55];
    put(into, plate(wide + 0.03, high + 0.034, 0.024, 0.016), stuff.black, 0, y, at + 0.008);
    put(into, shaped(`view${wide}`, () => new PlaneGeometry(wide, high)), stuff.film, 0, y, at + 0.0215, [0, 0, 0], false);
  } else if (screens === 1) {
    put(into, plate(0.12, 0.022, 0.034, 0.006), stuff.dark, 0, 0.475, at + 0.018);
    put(into, plate(0.158, 0.082, 0.009, 0.011), stuff.black, 0, 0.525, at + 0.018, [-0.1, 0, 0]);
    put(into, shaped("phone", () => new PlaneGeometry(0.143, 0.071)), stuff.film, 0, 0.525, at + 0.024, [-0.1, 0, 0], false);
  }
  // A narrow plate for the sockets, under the screen.
  put(into, plate(0.17, 0.046, 0.012, 0.01), stuff.dark, 0, 0.392, at + 0.004);
  if (power) {
    const left = power === 2 ? -0.055 : -0.022;
    put(into, plate(0.021, 0.011, 0.006, 0.0015, 0.0014), stuff.metal, left, 0.392, at + 0.0105);
    put(into, plate(0.0145, 0.0035, 0.004, 0.0005), stuff.shell, left, 0.3935, at + 0.0105);
    put(into, plate(0.0145, 0.0062, 0.006, 0.003, 0.0011), stuff.metal, left + 0.032, 0.392, at + 0.0105);
    put(into, shaped("led", () => new SphereGeometry(0.0017, 10, 8)), stuff.led, left + 0.049, 0.392, at + 0.0105, [0, 0, 0], false);
  }
  if (power === 2) {
    put(into, plate(0.04, 0.036, 0.007, 0.006), stuff.shell, 0.052, 0.392, at + 0.0105);
    for (const [x, y] of [[-0.0085, 0.003], [0.0085, 0.003], [0, -0.009]] as const) put(into, shaped("pin", () => new CylinderGeometry(0.0027, 0.0027, 0.002, 14)), stuff.black, 0.052 + x, 0.392 + y, at + 0.0142, [Math.PI / 2, 0, 0], false);
  }
  if (!tray) {
    put(into, plate(0.385, 0.235, 0.02, 0.022), stuff.shell, 0, 0.235, at + 0.011);
    put(into, plate(0.05, 0.018, 0.012, 0.005), stuff.dark, 0, 0.338, at + 0.024);
  }
  put(into, plate(0.36, 0.15, 0.016, 0.02), stuff.dark, 0, 0.035, at + 0.01);
}

/** One economy seat on its place on the floor, its front to -z. */
export function economySeat(stuff: Stuff, kind: "slim" | "usual" | "soft", back: SeatBack): Group {
  const seat = new Group();
  const thick = THICK[kind];
  const deep = kind === "slim" ? 0.075 : kind === "soft" ? 0.17 : 0.125;
  put(seat, pad(0.445, deep, 0.45, Math.min(0.055, deep * 0.46), kind === "soft" ? 0.2 : 0.12), stuff.cloth, 0, 0.45 - deep / 2 + 0.02, -0.03, [-0.05, 0, 0]);
  put(seat, plate(0.43, 0.4, 0.028, 0.03), stuff.dark, 0, 0.45 - deep - 0.004, -0.01, [Math.PI / 2, 0, 0]);
  const upper = new Group();
  upper.position.set(0, 0.44, 0.19);
  upper.rotation.x = 0.21;
  put(upper, plate(0.445, 0.735, 0.03, 0.055), stuff.shell, 0, 0.345, thick - 0.01);
  if (kind === "slim") {
    put(upper, pad(0.42, 0.5, thick, 0.03, 0.12), stuff.cloth, 0, 0.27, thick / 2 - 0.02);
    put(upper, pad(0.36, 0.15, thick * 0.95, 0.028, 0.1), stuff.pale, 0, 0.615, thick / 2 - 0.022);
  } else {
    const soft = kind === "soft";
    put(upper, pad(0.435, 0.235, thick * 1.12, 0.05, 0.22), stuff.cloth, 0, 0.125, thick / 2 - 0.03);
    put(upper, pad(0.43, 0.27, thick, 0.045, 0.14), stuff.cloth, 0, 0.375, thick / 2 - 0.02);
    put(upper, pad(soft ? 0.31 : 0.385, 0.2, thick * 0.95, 0.045, 0.16), stuff.pale, 0, 0.62, thick / 2 - 0.02);
    // Wings that hold the head.
    if (soft) for (const way of [-1, 1]) put(upper, pad(0.085, 0.2, 0.17, 0.035, 0.12), stuff.pale, way * 0.185, 0.62, thick / 2 - 0.055, [0, way * 0.42, 0]);
  }
  behind(upper, stuff, thick + 0.005, back);
  for (const way of [-1, 1]) {
    put(upper, pad(0.003, 0.4, 0.003, 0.001, 0), stuff.piping, way * 0.165, 0.29, -0.027);
    put(seat, pad(0.003, 0.003, 0.32, 0.001, 0), stuff.piping, way * 0.18, 0.476, -0.03);
  }
  seat.add(upper);
  lapBelt(seat, stuff, 0.4, 0.486);
  for (const way of [-1, 1]) {
    put(seat, pad(0.042, 0.036, 0.36, 0.016, 0.05), stuff.dark, way * 0.242, 0.655, 0.03);
    put(seat, plate(0.3, 0.2, 0.024, 0.04), stuff.shell, way * 0.242, 0.555, 0.06, [0, Math.PI / 2, 0]);
  }
  // Bars from seat to seat, and the legs on their rails.
  for (const z of [-0.14, 0.13]) put(seat, rod(0.019, 0.49), stuff.metal, 0, 0.29, z, [0, 0, Math.PI / 2]);
  for (const [z, lean] of [[-0.13, 0.2], [0.16, -0.24]] as const) put(seat, shaped("leg", () => panel(0.035, 0.3, 0.03, 0.012)), stuff.metal, 0, 0.15, z, [lean, 0, 0]);
  return seat;
}

/** A wide armchair of leather that leans back. */
export function armchair(stuff: Stuff, screen: boolean): Group {
  const seat = new Group();
  put(seat, pad(0.57, 0.16, 0.54, 0.06, 0.2), stuff.leather, 0, 0.42, -0.06, [-0.08, 0, 0]);
  put(seat, pad(0.53, 0.09, 0.4, 0.04, 0.16), stuff.leather, 0, 0.29, -0.47, [0.62, 0, 0]);
  put(seat, pad(0.6, 0.26, 0.6, 0.05, 0.02), stuff.dark, 0, 0.19, 0);
  const upper = new Group();
  upper.position.set(0, 0.46, 0.2);
  upper.rotation.x = 0.4;
  put(upper, pad(0.66, 0.88, 0.075, 0.036, 0.03), stuff.shell, 0, 0.36, 0.155);
  for (const [y, high, thick] of [[0.09, 0.2, 0.19], [0.29, 0.2, 0.175], [0.49, 0.2, 0.17]] as const) put(upper, pad(0.52, high, thick, 0.055, 0.2), stuff.leather, 0, y, 0.05);
  put(upper, pad(0.38, 0.17, 0.15, 0.055, 0.18), stuff.pale, 0, 0.69, 0.035);
  for (const way of [-1, 1]) put(upper, pad(0.08, 0.17, 0.2, 0.036, 0.1), stuff.pale, way * 0.225, 0.69, 0.005, [0, way * 0.4, 0]);
  for (const way of [-1, 1]) put(upper, pad(0.07, 0.56, 0.2, 0.034, 0.1), stuff.leather, way * 0.285, 0.29, 0.03);
  if (screen) { put(upper, plate(0.4, 0.245, 0.026, 0.018), stuff.black, 0, 0.52, 0.202); put(upper, shaped("large", () => new PlaneGeometry(0.37, 0.215)), stuff.film, 0, 0.52, 0.2165, [0, 0, 0], false); }
  seat.add(upper);
  for (const way of [-1, 1]) {
    put(seat, pad(0.075, 0.2, 0.56, 0.025, 0.04), stuff.shell, way * 0.325, 0.49, -0.015);
    put(seat, pad(0.085, 0.04, 0.53, 0.018, 0.04), stuff.leather, way * 0.325, 0.61, -0.015);
    put(upper, pad(0.003, 0.5, 0.003, 0.001, 0), stuff.piping, way * 0.21, 0.29, -0.048);
  }
  lapBelt(seat, stuff, 0.5, 0.52);
  return seat;
}
export function sideTable(stuff: Stuff, wide = 0.2, long = 0.72): Group {
  const table = new Group();
  put(table, pad(wide, 0.52, long, 0.03, 0.02), stuff.shell, 0, 0.3, 0);
  put(table, pad(wide + 0.012, 0.028, long + 0.012, 0.012, 0), stuff.wood, 0, 0.574, 0);
  return table;
}
export function reading(stuff: Stuff): Group {
  const lamp = new Group();
  put(lamp, rod(0.006, 0.22), stuff.brass, 0, 0.11, 0);
  put(lamp, shaped("shade", () => new CylinderGeometry(0.036, 0.062, 0.095, 28, 1, true)), stuff.lamp, 0, 0.25, 0, [0, 0, 0], false);
  put(lamp, shaped("foot", () => new CylinderGeometry(0.045, 0.05, 0.012, 28)), stuff.brass, 0, 0.006, 0);
  return lamp;
}

/** Creases in cloth that lies loosely. */
function creased(wide: number, high: number, long: number, deep: number): BufferGeometry {
  const made = cushion(wide, high, long, 0.045, 0.2);
  const place = made.getAttribute("position") as BufferAttribute;
  for (let at = 0; at < place.count; at++) {
    const [x, y, z] = [place.getX(at), place.getY(at), place.getZ(at)];
    if (y > 0) place.setY(at, y + deep * (Math.sin(z * 11 + x * 7) + Math.sin(z * 23 - x * 13) * 0.5 + Math.sin(x * 19 + z * 5) * 0.4));
  }
  made.computeVertexNormals();
  return made;
}

/** A bed behind a curved wall; with `doors` it is a small room, and `large` is first class. */
export function bed(stuff: Stuff, { doors, large, screen }: { doors: boolean; large: boolean; screen: boolean }): Group {
  const room = new Group();
  const wide = large ? 0.92 : 0.68;
  const wall = large ? 1.32 : doors ? 1.2 : 1.02;
  const shell = large ? stuff.wood : stuff.shell;
  const edge = wide / 2 + 0.07;
  put(room, pad(wide + 0.02, 0.33, 1.98, 0.04, 0), stuff.dark, 0, 0.19, 0);
  put(room, pad(wide, 0.15, 1.94, 0.055, 0.12), stuff.leather, 0, 0.41, 0);
  put(room, pad(wide - 0.03, 0.05, 1.9, 0.022, 0.1), stuff.linen, 0, 0.49, 0);
  put(room, shaped(`blanket${wide}`, () => creased(wide + 0.02, 0.09, 1.22, 0.011)), stuff.blanket, 0, 0.52, -0.33);
  put(room, shaped(`fold${wide}`, () => creased(wide + 0.024, 0.075, 0.2, 0.006)), stuff.linen, 0, 0.553, 0.3);
  put(room, pad(wide * 0.72, 0.14, 0.36, 0.066, 0.4), stuff.linen, 0, 0.58, 0.7, [-0.24, 0, 0]);
  put(room, pad(wide * 0.5, 0.12, 0.28, 0.056, 0.4), stuff.cloth, wide * 0.05, 0.665, 0.62, [-0.62, 0.12, 0]);
  // The wall round the head, and along the aisle.
  put(room, pad(wide + 0.22, wall, 0.075, 0.036, 0), shell, 0, wall / 2, 1.05);
  put(room, pad(wide + 0.06, wall * 0.42, 0.06, 0.028, 0.14), stuff.leather, 0, wall - 0.3, 0.995);
  put(room, pad(0.065, wall, doors || large ? 0.78 : 0.62, 0.031, 0), shell, -edge, wall / 2, doors || large ? 0.68 : 0.76);
  if (doors || large) {
    put(room, pad(0.036, wall - 0.05, 0.62, 0.017, 0), large ? stuff.wood : stuff.pale, -edge - 0.045, wall / 2, 0.12);
    put(room, rod(0.007, 0.2), stuff.brass, -edge - 0.07, wall * 0.66, -0.13);
    put(room, pad(0.065, wall, 0.5, 0.031, 0), shell, -edge, wall / 2, -0.86);
  }
  // The wall at the feet carries the screen.
  put(room, pad(wide + 0.22, wall, 0.075, 0.036, 0), shell, 0, wall / 2, -1.09);
  if (screen) {
    const across = large ? 0.78 : 0.5;
    put(room, plate(across, across * 0.58, 0.026, 0.016), stuff.black, 0, wall - across * 0.29 - 0.11, -1.04);
    put(room, shaped(`wall${across}`, () => new PlaneGeometry(across - 0.03, across * 0.58 - 0.03)), stuff.film, 0, wall - across * 0.29 - 0.11, -1.0255, [0, 0, 0], false);
  }
  const table = sideTable(stuff, large ? 0.3 : 0.2, 1.3);
  table.position.set(wide / 2 + (large ? 0.17 : 0.12), 0, 0.3);
  room.add(table);
  const lamp = reading(stuff);
  lamp.position.set(wide / 2 + (large ? 0.17 : 0.12), 0.588, 0.75);
  room.add(lamp);
  return room;
}

export const lathe = (key: string, line: [number, number][]): BufferGeometry => shaped(key, () => new LatheGeometry(line.map(([x, y]) => new Vector2(x, y)), 40));
/** The table folded down, with what is served on it. Its middle is where it stands. */
export function table(stuff: Stuff, food: 0 | 1 | 2): Group {
  const made = new Group();
  put(made, plate(0.41, 0.265, 0.017, 0.024), stuff.shell, 0, 0, 0, [Math.PI / 2, 0, 0]);
  for (const way of [-1, 1]) put(made, plate(0.022, 0.2, 0.012, 0.006), stuff.metal, way * 0.2, -0.012, -0.16, [Math.PI / 2, 0, 0]);
  const round = (size: number, colour: string, x: number, y: number, z: number, flat = 1, long = 1): void => {
    const mesh = put(made, shaped("ball", () => { const ball = new SphereGeometry(1, 28, 20); const place = ball.getAttribute("position") as BufferAttribute; for (let at = 0; at < place.count; at++) { const by = 1 + 0.07 * Math.sin(place.getX(at) * 5 + place.getY(at) * 4) + 0.05 * Math.sin(place.getZ(at) * 9); place.setXYZ(at, place.getX(at) * by, place.getY(at) * by, place.getZ(at) * by); } ball.computeVertexNormals(); return ball; }), foodStuff(colour), x, y, z, [0, x * 40, 0]);
    mesh.scale.set(size * long, size * flat, size);
  };
  const cup = (x: number, z: number, full: Material): void => {
    put(made, lathe("cup", [[0, 0], [0.026, 0], [0.033, 0.082], [0.0315, 0.082], [0.0245, 0.003], [0, 0.003]]), stuff.glass, x, 0.009, z);
    put(made, shaped("drink", () => new CylinderGeometry(0.0295, 0.0248, 0.046, 32)), full, x, 0.035, z);
  };
  if (food === 1) {
    const packet = put(made, pad(0.15, 0.045, 0.11, 0.02, 0.5), stuff.cloth, -0.1, 0.03, 0, [0, 0.35, 0]);
    packet.scale.y = 0.85;
    put(made, plate(0.075, 0.034, 0.002, 0.008), stuff.linen, -0.1, 0.061, 0, [-Math.PI / 2, 0, 0.35]);
    put(made, lathe("saucer", [[0, 0], [0.045, 0.001], [0.058, 0.009], [0.057, 0.011], [0.044, 0.004], [0, 0.004]]), stuff.china, 0.035, 0.009, 0.045);
    for (const [x, z] of [[0.02, 0.04], [0.05, 0.05]] as const) round(0.022, "#b98a4e", x, 0.021, z, 0.28);
    cup(0.14, -0.03, foodStuff("#d9892b"));
  }
  if (food === 2) {
    put(made, plate(0.37, 0.235, 0.008, 0.02), stuff.dark, 0, 0.013, 0, [Math.PI / 2, 0, 0]);
    const dish = put(made, lathe("dish", [[0, 0], [0.056, 0], [0.074, 0.016], [0.088, 0.021], [0.087, 0.024], [0.072, 0.02], [0.054, 0.005], [0, 0.005]]), stuff.china, -0.075, 0.017, 0.012);
    dish.scale.x = 1.12;
    round(0.034, "#8a4a22", -0.1, 0.034, 0.02, 0.5, 1.35); round(0.03, "#9a5a2c", -0.078, 0.036, 0.042, 0.45, 1.3);
    for (let at = 0; at < 9; at++) round(0.0085, "#4f8a35", -0.052 + (at % 3) * 0.015, 0.03 + (at % 2) * 0.006, -0.028 + Math.floor(at / 3) * 0.013);
    for (let at = 0; at < 6; at++) round(0.0095, "#e08a2c", -0.113 + (at % 3) * 0.017, 0.03, -0.034 + Math.floor(at / 3) * 0.016, 0.7, 1.3);
    put(made, lathe("bowl", [[0, 0], [0.026, 0], [0.041, 0.03], [0.039, 0.031], [0.025, 0.003], [0, 0.003]]), stuff.china, 0.062, 0.017, 0.06);
    round(0.021, "#d8455a", 0.056, 0.04, 0.058, 0.6); round(0.014, "#f1e9d6", 0.074, 0.043, 0.066, 0.7);
    round(0.03, "#c98f4d", 0.055, 0.034, -0.05, 0.62, 1.15);
    cup(0.142, -0.045, stuff.wine);
    for (const x of [0.112, 0.128]) put(made, plate(0.006, 0.12, 0.002, 0.0025), stuff.metal, x, 0.019, 0.045, [Math.PI / 2, 0, 0]);
  }
  return made;
}
const foods = new Map<string, MeshPhysicalMaterial>();
export function foodStuff(colour: string): MeshPhysicalMaterial {
  let made = foods.get(colour);
  if (!made) foods.set(colour, (made = new MeshPhysicalMaterial({ color: colour, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 })));
  return made;
}
/** A tablet that leans on its cover. */
export function tablet(stuff: Stuff, online: boolean): Group {
  const made = new Group();
  put(made, plate(0.245, 0.172, 0.009, 0.013), stuff.black, 0, 0.083, 0, [-0.32, 0, 0]);
  put(made, shaped("page", () => new PlaneGeometry(0.226, 0.153)), online ? stuff.online : stuff.offline, 0, 0.0846, 0.0053, [-0.32, 0, 0], false);
  put(made, plate(0.2, 0.09, 0.006, 0.01), stuff.dark, 0, 0.045, -0.05, [0.62, 0, 0]);
  return made;
}
/** A phone that charges on the table, its cable going up to the socket. */
export const cable = (from: Vector3, to: Vector3): BufferGeometry => new TubeGeometry(new CatmullRomCurve3([from, from.clone().add(new Vector3(0, 0, 0.04)), to.clone().lerp(from, 0.45).add(new Vector3(0.03, -0.05, 0.07)), to]), 40, 0.0019, 10);

/** The walls, bins, ceiling and floor of a cabin with one aisle. */
export function hull(stuff: Stuff, light: 0 | 1 | 2, long: number, both: boolean): Group {
  const made = new Group();
  const bend = (line: [number, number][], way: number): BufferGeometry => {
    const curve = new CatmullRomCurve3(line.map(([x, y]) => new Vector3(x * way, y, 0)), false, "centripetal").getPoints(40);
    const place: number[] = [];
    const index: number[] = [];
    curve.forEach(({ x, y }) => place.push(x, y, -long / 2, x, y, long / 2));
    for (let at = 0; at < curve.length - 1; at++) { const a = at * 2; index.push(...(way > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  for (const way of both ? [1, -1] : [1]) {
    const name = `${way},${long}`;
    put(made, shaped(`side${name}`, () => bend([[1.7, 0], [1.78, 0.3], [1.82, 0.75], [1.81, 1.15], [1.73, 1.45], [1.6, 1.63]], way)), stuff.wall, 0, 0, 0, [0, 0, 0], false);
    put(made, shaped(`under${name}`, () => bend([[1.62, 1.62], [1.3, 1.64], [0.96, 1.66], [0.83, 1.71], [0.78, 1.82], [0.8, 1.98], [0.9, 2.1]], way)), stuff.bin, 0, 0, 0, [0, 0, 0], false);
    put(made, shaped(`strip${long}`, () => new BoxGeometry(0.03, 0.02, long)), stuff.strip, way * 1.61, 1.612, 0, [0, 0, 0], false);
    put(made, shaped(`strip${long}`, () => new BoxGeometry(0.03, 0.02, long)), stuff.strip, way * 0.9, 2.1, 0, [0, 0, 0], false);
    // Seams between the bins, a handle on each, and lamps and air above the seats.
    for (let z = -long / 2 + 0.4; z < long / 2; z += 1.06) {
      put(made, shaped(`seam${way}`, () => { const line = bend([[1.3, 1.635], [0.96, 1.655], [0.825, 1.708], [0.774, 1.82], [0.795, 1.98], [0.89, 2.1]], way); line.scale(1, 1, 0.008 / long); return line; }), stuff.seam, 0, 0, z, [0, 0, 0], false);
      put(made, plate(0.13, 0.03, 0.012, 0.012), stuff.metal, way * 0.776, 1.79, z + 0.53, [0, (way * Math.PI) / 2, 0], false);
      put(made, plate(0.34, 0.12, 0.012, 0.03), stuff.wall, way * 1.18, 1.637, z + 0.53, [Math.PI / 2, 0, Math.PI / 2], false);
      for (const at of [-0.1, 0, 0.1]) put(made, shaped("spot", () => new CylinderGeometry(0.016, 0.016, 0.01, 20)), stuff.lamp, way * 1.18 + at * 0.9, 1.628, z + 0.5, [0, 0, 0], false);
    }
    for (let z = -long / 2 + 0.25; z < long / 2; z += 0.53) {
      put(made, shaped("window", () => panel(0.3, 0.42, 0.055, 0.12, 0.04)), stuff.bin, way * 1.79, 1.04, z, [0, (-way * Math.PI) / 2, 0], false);
      put(made, shaped("pane", () => { const face = panel(0.225, 0.345, 0.004, 0.088); const place = face.getAttribute("position") as BufferAttribute; const spots = face.getAttribute("uv") as BufferAttribute; for (let at = 0; at < place.count; at++) spots.setXY(at, place.getX(at) / 0.225 + 0.5, place.getY(at) / 0.345 + 0.5); return face; }), light === 2 ? stuff.night : stuff.day, way * 1.806, 1.04, z, [0, (-way * Math.PI) / 2, 0], false);
    }
  }
  put(made, shaped(`ceiling${long}`, () => new PlaneGeometry(1.86, long)), stuff.ceiling, 0, 2.14, 0, [Math.PI / 2, 0, 0], false);
  if (light === 2) { const luck = noise(77); for (let at = 0; at < 90; at++) { const dot = put(made, shaped("dot", () => new SphereGeometry(1, 8, 6)), stuff.star, luck() * 1.7 - 0.85, 2.135, (luck() - 0.5) * long, [0, 0, 0], false); dot.scale.setScalar(0.0025 + luck() * 0.004); } }
  // A wall with a way through closes each end.
  for (const end of [-1, 1]) {
    for (const way of [-1, 1]) put(made, shaped("bulkhead", () => new BoxGeometry(1.5, 2.2, 0.06)), stuff.pale, way * 1.16, 1.08, (end * long) / 2, [0, 0, 0], false);
    put(made, shaped("curtain", () => new BoxGeometry(0.9, 2.2, 0.03)), stuff.leather, 0, 1.08, (end * long) / 2 + end * 0.05, [0, 0, 0], false);
  }
  put(made, shaped(`floor${long}`, () => new PlaneGeometry(3.6, long)), stuff.carpet, 0, 0, 0, [-Math.PI / 2, 0, 0], false);
  return made;
}
