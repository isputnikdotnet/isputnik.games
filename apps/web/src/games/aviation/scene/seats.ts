import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, PlaneGeometry, Shape, SphereGeometry, TubeGeometry, Vector3, type Material } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { SeatId } from "@isputnik/games-engine/aviation/airline/seats";
import { pad, plate, put, reading, rod, shaped, type Stuff } from "./cabin-parts";

// The seats one by one, as in a maker's catalogue: in metres, the front to -z, the floor at 0.

/** A line across a cushion: along x at a height, or along y at a side, bent in the middle. */
interface Seam { along: "x" | "y"; at: number; bend?: number; from?: number; to?: number }
interface Soft { wide: number; high: number; deep: number; round: number; bulge?: number; seams?: Seam[]; piping?: Seam[]; /** Bends the whole shape; called with the point and how far it is towards the front, 0 to 1. */ warp?: (at: Vector3, front: number) => void; /** Small ones need no fine surface. */ plain?: boolean }

const seamAt = ({ at, bend = 0, along }: Seam, along01: number): number => at + bend * (along === "x" ? along01 ** 2 : Math.cos(along01 * Math.PI * 0.5));
const [GROOVE, GROOVE_WIDE] = [0.0075, 0.011];

/** A cushion with sewn lines, its front to +z, and the lines themselves. */
function sewn(into: Group, key: string, { wide, high, deep, round, bulge = 0.12, seams = [], piping = [], warp, plain }: Soft, stuff: Stuff, cover: Material, place: [number, number, number], turn: [number, number, number]): Group {
  const [half, tall, thick] = [wide / 2, high / 2, deep / 2];
  const edge = Math.min(round, half, tall, thick) * 0.999;
  const core = new Vector3();
  const shape = (at: Vector3): void => {
    core.set(Math.max(-half + edge, Math.min(half - edge, at.x)), Math.max(-tall + edge, Math.min(tall - edge, at.y)), Math.max(-thick + edge, Math.min(thick - edge, at.z)));
    at.sub(core);
    if (at.lengthSq() > 1e-12) at.setLength(edge);
    at.add(core);
    const [x, y, z] = [at.x / half, at.y / tall, at.z / thick];
    const front = Math.max(0, z);
    at.x *= 1 + bulge * 0.12 * (1 - y * y) * (1 - z * z);
    at.z += thick * bulge * 2 * (1 - x ** 4) * (1 - y ** 4) * front;
    for (const seam of seams) {
      const [run, off, size] = seam.along === "x" ? [x, at.y, half] : [y, at.x, tall];
      const way = run * size;
      if ((seam.from !== undefined && way < seam.from) || (seam.to !== undefined && way > seam.to)) continue;
      const far = (off - seamAt(seam, run)) / GROOVE_WIDE;
      at.z -= GROOVE * Math.exp(-far * far) * front;
    }
    warp?.(at, front);
  };
  const group = new Group();
  group.position.set(...place);
  group.rotation.set(...turn);
  put(group, shaped(`sewn ${key}`, () => {
    const box = plain ? new BoxGeometry(wide, high, deep, 22, 22, 8) : new BoxGeometry(wide, high, deep, Math.round(wide / 0.0075), Math.round(high / 0.0075), 12);
    box.deleteAttribute("normal");
    box.deleteAttribute("uv");
    const made = mergeVertices(box, 1e-5);
    const spots = made.getAttribute("position") as BufferAttribute;
    const at = new Vector3();
    for (let index = 0; index < spots.count; index++) { at.fromBufferAttribute(spots, index); shape(at); spots.setXYZ(index, at.x, at.y, at.z); }
    made.computeVertexNormals();
    const uv = new Float32Array(spots.count * 2);
    for (let index = 0; index < spots.count; index++) { uv[index * 2] = (spots.getX(index) + spots.getZ(index) * 0.7) * 9; uv[index * 2 + 1] = (spots.getY(index) + spots.getZ(index) * 0.7) * 9; }
    made.setAttribute("uv", new BufferAttribute(uv, 2));
    return made;
  }), cover);
  const line = (seam: Seam, thick2: number, name: string): BufferGeometry => shaped(`line ${key} ${name}`, () => {
    const size = seam.along === "x" ? half : tall;
    const [from, to] = [Math.max(seam.from ?? -size, -size * 0.985), Math.min(seam.to ?? size, size * 0.985)];
    const points = Array.from({ length: 29 }, (_, step) => {
      const way = from + ((to - from) * step) / 28;
      const off = seamAt(seam, way / size);
      const at = seam.along === "x" ? new Vector3(way, off, thick) : new Vector3(off, way, thick);
      shape(at);
      at.z += thick2 * 0.25;
      return at;
    });
    return new TubeGeometry(new CatmullRomCurve3(points), 56, thick2, 8);
  });
  seams.forEach((seam, at) => put(group, line(seam, 0.0011, `s${at}`), stuff.thread, 0, 0, 0, [0, 0, 0], false));
  piping.forEach((seam, at) => put(group, line(seam, 0.0032, `p${at}`), stuff.piping));
  into.add(group);
  return group;
}

/** A flat part drawn from the side: points are [towards the back, up]. Its thickness is along x. */
function side(key: string, points: [number, number][], thick: number, soft = 0.006): BufferGeometry {
  return shaped(`side ${key}`, () => {
    const line = new CatmullRomCurve3(points.map(([z, y]) => new Vector3(z, y, 0)), true, "catmullrom", 0.35).getPoints(90);
    const shape = new Shape();
    line.forEach(({ x, y }, at) => (at ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    const made = new ExtrudeGeometry(shape, { depth: thick - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 4 });
    made.translate(0, 0, -thick / 2 + soft);
    made.rotateY(-Math.PI / 2);
    return made;
  });
}
/** A wall standing on a line on the floor, its height changing along it. */
function wall(key: string, line: [number, number][], high: (at: number) => number, thick: number, low = 0.04): { face: BufferGeometry; rim: BufferGeometry; ends: Vector3[]; round: number } {
  const steps = 96;
  const curve = new CatmullRomCurve3(line.map(([x, z]) => new Vector3(x, 0, z)), false, "centripetal");
  const points = curve.getSpacedPoints(steps);
  const out = points.map((_, at) => { const way = points[Math.min(steps, at + 1)]!.clone().sub(points[Math.max(0, at - 1)]!).normalize(); return new Vector3(way.z, 0, -way.x); });
  const face = shaped(`wall ${key}`, () => {
    const place: number[] = [];
    const index: number[] = [];
    const strip = (pairs: [Vector3, Vector3][]): void => {
      const base = place.length / 3;
      for (const [a, b] of pairs) place.push(...a.toArray(), ...b.toArray());
      for (let at = 0; at < pairs.length - 1; at++) { const a = base + at * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    };
    const spot = (at: number, way: number, y: number): Vector3 => points[at]!.clone().addScaledVector(out[at]!, (way * thick) / 2).setY(y);
    const all = points.map((_, at) => at);
    strip(all.map((at) => [spot(at, 1, high(at / steps)), spot(at, 1, low)]));
    strip(all.map((at) => [spot(at, -1, low), spot(at, -1, high(at / steps))]));
    strip(all.map((at) => [spot(at, -1, high(at / steps)), spot(at, 1, high(at / steps))]));
    for (const [at, way] of [[0, 1], [steps, -1]] as const) strip([[spot(at, way, high(at / steps)), spot(at, way, low)], [spot(at, -way, high(at / steps)), spot(at, -way, low)]]);
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
    made.setAttribute("uv", new BufferAttribute(new Float32Array(place.flatMap((_, at) => (at % 3 ? [] : [(place[at]! + place[at + 2]!) * 1.2, place[at + 1]! * 1.2]))), 2));
    made.setIndex(index);
    made.computeVertexNormals();
    return made;
  });
  const top = points.map((at, step) => at.clone().setY(high(step / steps)));
  const rim = shaped(`rim ${key}`, () => new TubeGeometry(new CatmullRomCurve3(top), 120, thick * 0.56, 12));
  return { face, rim, ends: [top[0]!, top[steps]!], round: thick * 0.56 };
}

function stand(into: Group, stuff: Stuff, { face, rim, ends, round }: ReturnType<typeof wall>): void {
  put(into, face, stuff.shell);
  put(into, rim, stuff.shell);
  for (const { x, y, z } of ends) put(into, shaped(`end${round}`, () => new SphereGeometry(round, 20, 14)), stuff.shell, x, y, z);
}

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const BACK: [number, number, number] = [0, Math.PI, 0];
const smooth = (value: number): number => { const at = Math.max(0, Math.min(1, value)); return at * at * (3 - 2 * at); };

function belt(into: Group, stuff: Stuff, wide: number, y: number, z: number): void {
  for (const way of [-1, 1]) put(into, pad(wide * 0.5, 0.007, 0.046, 0.0032, 0), stuff.belt, way * wide * 0.25, y + 0.012, z + 0.012, [0, way * 0.2, way * 0.03]);
  put(into, plate(0.058, 0.044, 0.014, 0.006), stuff.metal, 0, y + 0.017, z, [-Math.PI / 2, 0, 0.1]);
  put(into, plate(0.034, 0.028, 0.006, 0.004), stuff.shell, 0, y + 0.025, z, [-Math.PI / 2, 0, 0.1]);
}

/** Two splayed legs on a rail each, and the bars between them. */
function legs(into: Group, stuff: Stuff, far: number, top: number, deep = 0.21): void {
  for (const x of [-far, far]) {
    for (const [from, to] of [[[-0.11, top], [-deep, 0.035]], [[0.12, top], [deep + 0.02, 0.035]]] as [[number, number], [number, number]][]) {
      const [dz, dy] = [to[0] - from[0], to[1] - from[1]];
      const beam = put(into, pad(0.022, Math.hypot(dz, dy), 0.042, 0.008, 0), stuff.frame, x, (from[1] + to[1]) / 2, (from[0] + to[0]) / 2);
      beam.rotation.x = Math.atan2(dz, dy);
      put(into, pad(0.05, 0.018, 0.1, 0.006, 0), stuff.frame, x, 0.014, to[0]);
      for (const way of [-0.03, 0.03]) put(into, rod(0.0075, 0.012), stuff.metal, x, 0.027, to[0] + way);
      put(into, rod(0.012, 0.03), stuff.metal, x, to[1] + 0.02, to[0], [0, 0, Math.PI / 2]);
    }
    // A brace from the front foot to the rear bar.
    const brace = put(into, pad(0.014, 0.3, 0.018, 0.005, 0), stuff.metal, x, top * 0.55, 0.0);
    brace.rotation.x = 1.05;
  }
  for (const z of [-0.11, 0.12]) put(into, rod(0.019, far * 2 + 0.09), stuff.metal, 0, top, z, [0, 0, Math.PI / 2]);
  put(into, rod(0.008, far * 2), stuff.metal, 0, 0.1, -deep + 0.03, [0, 0, Math.PI / 2]);
}

/** The head of the seat with its wings, a cover of linen and the airline's sign. */
function head(into: Group, stuff: Stuff, key: string, wide: number, high: number, deep: number, wings: number, y: number, z: number): void {
  const half = wide / 2;
  const warp = (at: Vector3, front: number): void => {
    const off = Math.abs(at.x) / half;
    at.z += wings * smooth((off - 0.45) / 0.55) * (0.35 + 0.65 * front);
    at.y -= 0.012 * off ** 3;
  };
  const bend = -0.018;
  sewn(into, `head${key}`, { wide, high, deep, round: deep * 0.44, bulge: 0.12, warp, seams: [-1, 1].map((way) => ({ along: "y", at: way * half * 0.62, bend: way * bend })), piping: [-1, 1].map((way) => ({ along: "y", at: way * half * 0.76, bend: way * bend })) }, stuff, stuff.cloth, [0, y, z], BACK);
  const cover = high * 0.82;
  sewn(into, `linen${key}`, { wide: wide * 0.47, high: cover, deep: deep + 0.014, round: 0.016, bulge: 0.11, plain: true }, stuff, stuff.linen, [0, y + (high - cover) / 2 + 0.006, z], BACK);
  put(into, shaped("sign", () => new PlaneGeometry(0.1, 0.05)), stuff.sign, 0, y + 0.012, z - deep / 2 - 0.007 - deep * 0.125, BACK, false);
}

interface Chair { wide: number; seat: number; back: number; high: number; lean: number; cushion: number; seams: (half: number) => Seam[]; piping?: (half: number) => Seam[]; bolster: number; head: [number, number, number, number]; key: string; top?: number }
/** The seat itself: what people sit on and lean against. Gives back the height of the cushion. */
function chair(into: Group, stuff: Stuff, { wide, seat, back, high, lean, cushion, seams, piping, bolster, head: [headWide, headHigh, headDeep, wings], key, top = 0.47 }: Chair): void {
  const half = wide / 2;
  const sit = top - cushion / 2;
  sewn(into, `sit${key}`, {
    wide, high: seat, deep: cushion, round: cushion * 0.42, bulge: 0.16,
    seams: [{ along: "x", at: seat * 0.3, bend: 0.012 }, ...[-1, 1].map((way): Seam => ({ along: "y", at: way * half * 0.74, to: seat * 0.3 }))],
    // The front edge falls away under the knees, the sides hold a little.
    warp: (at, front) => { const fore = smooth((at.y / (seat / 2) - 0.55) / 0.45); at.z -= 0.032 * fore * front; at.z += bolster * 0.5 * smooth((Math.abs(at.x) / half - 0.6) / 0.4) * front; }
  }, stuff, stuff.cloth, [0, sit, -0.035], [FLAT[0] + 0.045, 0, 0]);
  put(into, pad(wide - 0.02, 0.04, seat - 0.05, 0.014, 0), stuff.dark, 0, top - cushion - 0.014, -0.02, [-0.045, 0, 0]);
  const upper = new Group();
  upper.position.set(0, top - 0.035, seat / 2 - 0.05);
  upper.rotation.x = lean;
  const whole = high + headHigh;
  const taper = (y: number): number => 1 - 0.1 * smooth((y - 0.3) / 0.45);
  // The shell stands out round the cloth, as a light edge.
  sewn(upper, `shell${key}`, { wide: wide + 0.026, high: whole - 0.005, deep: 0.04, round: 0.019, bulge: 0, plain: true, warp: (at) => { at.x *= taper(at.y + whole / 2); at.z -= 0.02 * (Math.abs(at.x) / half) ** 3; } }, stuff, stuff.shell, [0, whole / 2 - 0.005, back + 0.006], BACK);
  sewn(upper, `back${key}`, {
    wide, high, deep: back, round: Math.min(0.04, back * 0.45), bulge: 0.07, seams: seams(half), piping: piping?.(half),
    warp: (at, front) => {
      const up = (at.y + high / 2) / high;
      at.x *= taper(at.y + high / 2);
      at.z += (0.014 * Math.sin(Math.min(1, up * 1.9) * Math.PI) + bolster * smooth((Math.abs(at.x) / half - 0.55) / 0.4) * (1 - 0.6 * up)) * front;
    }
  }, stuff, stuff.cloth, [0, high / 2, back / 2 - 0.012], BACK);
  head(upper, stuff, key, headWide, headHigh, headDeep, wings, high + headHigh / 2 - 0.006, headDeep / 2 - 0.022);
  into.add(upper);
  belt(into, stuff, wide * 0.92, top + cushion * 0.06, 0.0);
}

/** An arm of an economy seat: a bracket from the back, and a pad on it. */
function arm(into: Group, stuff: Stuff, x: number): void {
  put(into, side("bracket", [[0.19, 0.37], [0.255, 0.46], [0.27, 0.62], [0.2, 0.668], [-0.17, 0.662], [-0.215, 0.64], [-0.17, 0.612], [0.06, 0.606], [0.135, 0.55], [0.12, 0.4]], 0.036), stuff.shell, x);
  put(into, pad(0.046, 0.026, 0.33, 0.011, 0.05), stuff.dark, x, 0.677, -0.015);
  put(into, rod(0.017, 0.041), stuff.piping, x, 0.64, -0.184, [0, 0, Math.PI / 2]);
  put(into, rod(0.02, 0.042), stuff.metal, x, 0.445, 0.19, [0, 0, Math.PI / 2]);
}
/** A solid arm with a cupboard inside: of a premium or a business seat. */
function console_(into: Group, stuff: Stuff, x: number, thick: number, tall: number, key: string): void {
  const way = Math.sign(x);
  put(into, side(`console${key}`, [[0.27, 0.2], [0.285, 0.4], [0.27, tall - 0.05], [0.2, tall - 0.012], [-0.24, tall - 0.012], [-0.3, tall - 0.05], [-0.305, 0.42], [-0.285, 0.2], [-0.2, 0.17], [0.19, 0.17]], thick, 0.012), stuff.shell, x);
  put(into, pad(thick * 0.94, 0.036, 0.49, 0.015, 0.06), stuff.dark, x, tall + 0.004, -0.02);
  // The line in the airline's second colour runs up along the outside.
  const line = put(into, pad(0.004, 0.011, 0.5, 0.0019, 0), stuff.piping, x + way * (thick / 2 + 0.0005), tall - 0.19, -0.01);
  line.rotation.x = 0.2;
  // Buttons and sockets where the hand finds them.
  put(into, plate(thick * 0.66, 0.066, 0.012, 0.012), stuff.black, x, tall - 0.085, -0.303, [0, 0, 0]);
  for (const [dx, dy] of [[-0.2, 0.012], [0.02, 0.012], [0.22, 0.012]] as const) put(into, shaped("knob", () => new CylinderGeometry(0.0062, 0.0062, 0.006, 20)), stuff.metal, x + dx * thick, tall - 0.085 + dy, -0.311, [Math.PI / 2, 0, 0], false);
  put(into, plate(thick * 0.3, 0.012, 0.004, 0.003), stuff.metal, x - thick * 0.05, tall - 0.103, -0.311);
}
function legRest(into: Group, stuff: Stuff, key: string, wide: number, top: number, out: number): void {
  const rest = new Group();
  rest.position.set(0, top, -0.285);
  rest.rotation.x = out;
  const high = 0.2;
  sewn(rest, `rest${key}`, { wide, high, deep: 0.075, round: 0.032, bulge: 0.16, seams: [{ along: "x", at: 0.0 }] }, stuff, stuff.cloth, [0, -high / 2, 0], BACK);
  put(rest, pad(wide - 0.02, 0.05, 0.05, 0.022, 0.05), stuff.cloth, 0, -high - 0.032, -0.006);
  for (const x of [-wide * 0.43, wide * 0.43]) put(rest, pad(0.014, high + 0.06, 0.03, 0.005, 0), stuff.metal, x, -high * 0.55, 0.045);
  into.add(rest);
}

const rows = (from: number, to: number, count: number, half: number): Seam[] => Array.from({ length: count }, (_, at): Seam => ({ along: "x", at: from + ((to - from) * at) / (count - 1), from: -half * 0.64, to: half * 0.64 }));
const sides = (half: number, at = 0.7, bend = 0): Seam[] => [-1, 1].map((way): Seam => ({ along: "y", at: way * half * at, bend: -way * bend }));

function economy(stuff: Stuff, id: "slim" | "usual" | "soft"): Group {
  const seat = new Group();
  const wide = 0.452;
  if (id === "slim") chair(seat, stuff, { key: id, wide, seat: 0.46, back: 0.062, high: 0.545, lean: 0.2, cushion: 0.075, bolster: 0.008, seams: (half) => [...sides(half, 0.66, 0.012), ...rows(-0.2, 0.22, 7, half)], piping: (half) => sides(half, 0.84, 0.014), head: [0.33, 0.195, 0.07, 0.014] });
  if (id === "usual") chair(seat, stuff, { key: id, wide, seat: 0.47, back: 0.098, high: 0.545, lean: 0.21, cushion: 0.108, bolster: 0.016, seams: (half) => [...sides(half, 0.56, -0.03), { along: "x", at: -0.075, bend: -0.02, from: -half * 0.66, to: half * 0.66 }, { along: "x", at: 0.095, bend: 0.016, from: -half * 0.56, to: half * 0.56 }], head: [0.425, 0.205, 0.098, 0.03] });
  if (id === "soft") chair(seat, stuff, { key: id, wide, seat: 0.48, back: 0.138, high: 0.55, lean: 0.23, cushion: 0.145, bolster: 0.032, top: 0.485, seams: (half) => [...sides(half, 0.6, -0.018), ...rows(-0.14, 0.17, 3, half)], piping: (half) => sides(half, 0.8, -0.012), head: [0.45, 0.215, 0.13, 0.062] });
  for (const way of [-1, 1]) arm(seat, stuff, way * 0.252);
  put(seat, pad(0.3, 0.055, 0.2, 0.02, 0.05), stuff.dark, 0, 0.285, 0.02);
  legs(seat, stuff, 0.17, 0.315);
  return seat;
}
function premium(stuff: Stuff): Group {
  const seat = new Group();
  chair(seat, stuff, { key: "premium", wide: 0.492, seat: 0.5, back: 0.128, high: 0.57, lean: 0.25, cushion: 0.14, bolster: 0.026, top: 0.485, seams: (half) => [...sides(half, 0.58, -0.02), ...rows(-0.08, 0.14, 2, half)], head: [0.46, 0.215, 0.12, 0.05] });
  for (const way of [-1, 1]) console_(seat, stuff, way * 0.31, 0.105, 0.65, "premium");
  legRest(seat, stuff, "premium", 0.44, 0.38, -0.32);
  legs(seat, stuff, 0.21, 0.24, 0.24);
  return seat;
}
function recliner(stuff: Stuff): Group {
  const seat = new Group();
  chair(seat, stuff, { key: "recliner", wide: 0.545, seat: 0.53, back: 0.155, high: 0.59, lean: 0.33, cushion: 0.165, bolster: 0.036, top: 0.49, seams: (half) => [...sides(half, 0.6, -0.012), ...rows(-0.17, 0.18, 3, half)], piping: (half) => sides(half, 0.78, -0.01), head: [0.5, 0.225, 0.14, 0.066] });
  for (const way of [-1, 1]) console_(seat, stuff, way * 0.35, 0.135, 0.665, "recliner");
  legRest(seat, stuff, "recliner", 0.49, 0.385, -0.62);
  legs(seat, stuff, 0.23, 0.22, 0.26);
  return seat;
}

/** The armchair inside a shell of its own: the cushion goes on towards the feet. */
function lounge(stuff: Stuff, key: string, wide: number, long: number): Group {
  const seat = new Group();
  chair(seat, stuff, { key, wide, seat: 0.54, back: 0.15, high: 0.57, lean: 0.27, cushion: 0.15, bolster: 0.03, seams: (half) => [...sides(half, 0.6, -0.012), ...rows(-0.16, 0.18, 3, half)], piping: (half) => sides(half, 0.78, -0.01), head: [wide * 0.88, 0.215, 0.135, 0.06] });
  put(seat, pad(wide + 0.02, 0.27, 0.56, 0.03, 0), stuff.dark, 0, 0.17, -0.02);
  const foot = new Group();
  foot.position.set(0, 0.395, -0.315);
  foot.rotation.x = -0.52;
  sewn(foot, `foot${key}`, { wide: wide - 0.03, high: long, deep: 0.085, round: 0.036, bulge: 0.14, seams: [{ along: "x", at: 0 }] }, stuff, stuff.cloth, [0, -long / 2, 0], BACK);
  put(foot, pad(wide - 0.05, long - 0.03, 0.03, 0.01, 0), stuff.dark, 0, -long / 2, 0.055);
  seat.add(foot);
  return seat;
}
/** A table at the side with a shelf in it, a light under its edge and the buttons. */
function cabinet(stuff: Stuff, wide: number, long: number, tall: number): Group {
  const made = new Group();
  put(made, pad(wide, tall - 0.03, long, 0.022, 0), stuff.shell, 0, tall / 2, 0);
  put(made, pad(wide + 0.02, 0.026, long + 0.02, 0.011, 0), stuff.wood, 0, tall, 0);
  put(made, plate(wide * 0.62, tall * 0.44, 0.012, 0.014), stuff.black, 0, tall * 0.33, -long / 2 - 0.001);
  put(made, plate(wide * 0.72, tall * 0.5, 0.01, 0.018, 0.012), stuff.metal, 0, tall * 0.33, -long / 2 - 0.004);
  put(made, plate(wide * 0.7, 0.07, 0.012, 0.012), stuff.black, 0, tall * 0.78, -long / 2 - 0.002);
  for (const x of [-0.22, 0, 0.22]) put(made, shaped("knob", () => new CylinderGeometry(0.0062, 0.0062, 0.006, 20)), stuff.metal, x * wide, tall * 0.78, -long / 2 - 0.01, [Math.PI / 2, 0, 0], false);
  put(made, pad(wide * 0.9, 0.006, 0.006, 0.002, 0), stuff.glow, 0, tall - 0.02, -long / 2 - 0.007, [0, 0, 0], false);
  return made;
}

/** Turns into a bed, behind a shell that bends round it. */
function flat(stuff: Stuff): Group {
  const room = new Group();
  const seat = lounge(stuff, "bed", 0.54, 0.42);
  seat.position.set(-0.11, 0, 0);
  room.add(seat);
  // From the window side round the head, and down along the aisle.
  const shell = wall("bed", [[0.5, -0.36], [0.51, 0.1], [0.47, 0.47], [0.22, 0.64], [-0.13, 0.66], [-0.38, 0.52], [-0.455, 0.2], [-0.46, -0.3]], (at) => 0.66 + 0.5 * smooth(at / 0.26) - 0.5 * smooth((at - 0.6) / 0.34), 0.05);
  stand(room, stuff, shell);
  const table = cabinet(stuff, 0.26, 0.74, 0.58);
  table.position.set(0.345, 0, -0.02);
  room.add(table);
  put(room, pad(0.1, 0.035, 0.44, 0.015, 0.05), stuff.dark, -0.405, 0.668, -0.1);
  // The line on the outside, and the lamp over the shoulder.
  const line = put(room, pad(0.004, 0.011, 0.5, 0.0019, 0), stuff.piping, -0.487, 0.45, -0.06);
  line.rotation.x = 0.28;
  put(room, pad(0.11, 0.026, 0.03, 0.011, 0), stuff.metal, 0.22, 0.93, 0.585, [0, 0.45, 0]);
  put(room, pad(0.09, 0.012, 0.012, 0.005, 0), stuff.glow, 0.215, 0.917, 0.572, [0, 0.45, 0], false);
  return room;
}

/** A small room with a door. In first class it is larger, lined with wood, and has a lamp. */
function suite(stuff: Stuff, grand: boolean): Group {
  const room = new Group();
  const [half, deep, high] = grand ? [0.66, 0.72, 1.34] : [0.53, 0.66, 1.2];
  const key = grand ? "first" : "suite";
  const seat = lounge(stuff, key, grand ? 0.6 : 0.54, grand ? 0.34 : 0.42);
  seat.position.set(grand ? -0.15 : -0.12, 0, grand ? 0.08 : 0.04);
  room.add(seat);
  put(room, pad(half * 2 + 0.05, 0.05, deep * 2 + 0.02, 0.018, 0), stuff.frame, 0, 0.026, 0);
  put(room, pad(half * 2 - 0.02, 0.012, deep * 2 - 0.04, 0.005, 0), stuff.dark, 0, 0.056, 0);
  const shell = wall(key, [[half, -deep], [half, 0], [half, deep - 0.16], [half - 0.045, deep - 0.045], [half - 0.16, deep], [0, deep], [-half + 0.16, deep], [-half + 0.045, deep - 0.045], [-half, deep - 0.16], [-half, 0.16]], () => high, 0.05);
  stand(room, stuff, shell);
  // The wall behind the head and beside the table.
  put(room, plate(half * 2 - 0.16, high * 0.46, 0.014, 0.02), grand ? stuff.wood : stuff.dark, 0, high * 0.72, deep - 0.032);
  put(room, plate(deep * 2 - 0.34, high * 0.46, 0.014, 0.02), grand ? stuff.wood : stuff.dark, half - 0.032, high * 0.72, -0.06, [0, Math.PI / 2, 0]);
  const table = cabinet(stuff, grand ? 0.34 : 0.25, grand ? 1.16 : 0.96, 0.6);
  table.position.set(half - (grand ? 0.2 : 0.155), 0, -0.08);
  room.add(table);
  put(room, pad(0.012, 0.008, deep * 1.4, 0.003, 0), stuff.glow, half - 0.04, high * 0.955, -0.06, [0, 0, 0], false);
  // The door stands half open along the aisle.
  const door = new Group();
  door.position.set(-half - 0.045, 0, grand ? 0.02 : 0.04);
  const long = grand ? 0.66 : 0.56;
  put(door, plate(long, high - 0.07, 0.03, 0.03), stuff.door, 0, high / 2 + 0.02, 0, [0, Math.PI / 2, 0]);
  put(door, plate(long + 0.03, high - 0.04, 0.022, 0.036, 0.02), stuff.frame, 0, high / 2 + 0.02, 0, [0, Math.PI / 2, 0]);
  const line = put(door, pad(0.004, 0.012, long * 0.98, 0.0019, 0), stuff.piping, -0.0175, high * 0.47, 0);
  line.rotation.x = 0.5;
  put(door, pad(0.014, 0.17, 0.026, 0.006, 0), stuff.metal, -0.02, high * 0.56, long * 0.36);
  room.add(door);
  if (grand) {
    const lamp = reading(stuff);
    lamp.position.set(half - 0.17, 0.614, 0.34);
    room.add(lamp);
  } else {
    put(room, pad(0.11, 0.026, 0.03, 0.011, 0), stuff.metal, 0.24, 0.96, deep - 0.05);
    put(room, pad(0.09, 0.012, 0.012, 0.005, 0), stuff.glow, 0.24, 0.945, deep - 0.06, [0, 0, 0], false);
  }
  return room;
}

export function seatModel(stuff: Stuff, id: SeatId): Group {
  switch (id) {
    case "slim": case "usual": case "soft": return economy(stuff, id);
    case "premium": return premium(stuff);
    case "recliner": return recliner(stuff);
    case "bed": return flat(stuff);
    case "suite": return suite(stuff, false);
    case "first": return suite(stuff, true);
  }
}
