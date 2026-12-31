import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, Vector2, Vector3, type Material
} from "three";
import { engineOf } from "@isputnik/games-engine/aviation/design/catalog";
import { bodyWidth, chordAt, roofAt, sectionAt, skinAt, type Layout } from "@isputnik/games-engine/aviation/design/layout";
import type { Performance } from "@isputnik/games-engine/aviation/design/performance";
import { tipOf, type Design, type Look } from "@isputnik/games-engine/aviation/design/types";
import type { Piece } from "@isputnik/games-engine/aviation/design/pieces";
import { newPaint, paintFin, paintFuselage, paintWing } from "./livery";

// The aircraft's shape, built from the same layout the figures come from. x is
// nose to tail from 0, y up from the centre line, z to the side.

interface Station {
  /** The leading edge. */
  x: number;
  y: number;
  z: number;
  chord: number;
  /** Thickness against the chord. */
  thick: number;
  /** Which way is "up" from the surface here. */
  up: Vector3;
}

const HALF = 22;

/** Makes every face look outwards. Which way round a surface comes out depends
 *  on the direction it was drawn in; the volume it encloses tells. */
function outward(position: number[], index: number[]): number[] {
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [ax, ay, az] = [position[a]! - position[0]!, position[a + 1]! - position[1]!, position[a + 2]! - position[2]!];
    const [bx, by, bz] = [position[b]! - position[0]!, position[b + 1]! - position[1]!, position[b + 2]! - position[2]!];
    const [cx, cy, cz] = [position[c]! - position[0]!, position[c + 1]! - position[1]!, position[c + 2]! - position[2]!];
    volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (volume < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
  return index;
}

/** A surface drawn through aerofoil sections. u goes once round the section
 *  from the trailing edge, over the top; v from root to tip. */
function loft(stations: Station[], camber = 0): BufferGeometry {
  const around = HALF * 2 + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const lengths = [0];
  for (let i = 1; i < stations.length; i += 1) {
    const a = stations[i - 1]!;
    const b = stations[i]!;
    lengths.push(lengths[i - 1]! + Math.hypot(b.y - a.y, b.z - a.z));
  }
  stations.forEach((at, row) => {
    for (let k = 0; k < around; k += 1) {
      const s = k / (around - 1);
      const angle = s * 2 * Math.PI;
      const c = (1 + Math.cos(angle)) / 2;
      const shape = 5 * at.thick * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
      const off = (s <= 0.5 ? shape : -shape) + camber * 4 * c * (1 - c);
      position.push(at.x + c * at.chord, at.y + at.up.y * off * at.chord, at.z + at.up.z * off * at.chord);
      uv.push(s, lengths[row]! / (lengths.at(-1)! || 1));
      if (row && k) {
        const here = row * around + k;
        index.push(here, here - 1, here - around, here - 1, here - around - 1, here - around);
      }
    }
  });
  // Close the tip.
  const first = (stations.length - 1) * around;
  for (let k = 1; k < HALF; k += 1) {
    index.push(first + k, first + k + 1, first + 2 * HALF - k, first + k, first + 2 * HALF - k, first + 2 * HALF - k + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(outward(position, index));
  geometry.computeVertexNormals();
  return geometry;
}

function fuselage(design: Design, layout: Layout): BufferGeometry {
  const around = 72;
  const xs: number[] = [];
  for (let i = 0; i <= 44; i += 1) xs.push(layout.noseLength * (i / 44) ** 2);
  const start = design.length - layout.tailLength;
  const between = layout.bodyArea ? 32 : 8;
  for (let i = 1; i < between; i += 1) xs.push(layout.noseLength + (start - layout.noseLength) * (i / between));
  for (let i = 0; i <= 48; i += 1) xs.push(start + layout.tailLength * (1 - (1 - i / 48) ** 1.5));
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  xs.forEach((x, row) => {
    for (let k = 0; k <= around; k += 1) {
      const angle = (k / around) * 2 * Math.PI;
      const { y, z } = skinAt(design, layout, x, angle);
      position.push(x, y, z);
      uv.push(x / design.length, 1 - k / around);
      if (row && k) {
        const here = row * (around + 1) + k;
        const before = here - around - 1;
        index.push(here, before, here - 1, before, before - 1, here - 1);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(outward(position, index));
  geometry.computeVertexNormals();
  // The seam along the top is two rows of points: give both the same normal.
  const normal = geometry.getAttribute("normal");
  for (let row = 0; row < xs.length; row += 1) {
    const a = row * (around + 1);
    const b = a + around;
    const sum = new Vector3().fromBufferAttribute(normal, a).add(new Vector3().fromBufferAttribute(normal, b));
    if (row === 0) sum.set(-1, 0, 0);
    sum.normalize();
    normal.setXYZ(a, sum.x, sum.y, sum.z);
    normal.setXYZ(b, sum.x, sum.y, sum.z);
  }
  return geometry;
}

const tan = (deg: number): number => Math.tan((deg * Math.PI) / 180);

/** One wing's stations, root to tip, and the share of its length the tip device starts at. */
export function wingStations(design: Design, layout: Layout): { stations: Station[]; tipFrom: number } {
  const half = design.span / 2;
  const tip = tipOf(design);
  const bent = tip === "fin" || tip === "split" || tip === "curl";
  const tipLong = half * (tip === "curl" ? 0.17 : tip === "split" ? 0.15 : 0.135);
  const KINK = 0.37;
  const up = (deg: number): Vector3 => new Vector3(0, Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180));
  const trailing = (share: number): number => layout.wingX + share * half * layout.leadingSlope + chordAt(layout, share);
  const stations: Station[] = [];

  // The tip is measured first, so that the whole span comes out as designed.
  const curve: { dz: number; dy: number; dx: number; angle: number; s: number }[] = [];
  let reach = 0;
  if (bent) {
    let y = 0;
    let x = 0;
    for (let i = 1; i <= 14; i += 1) {
      const s = i / 14;
      // A winglet stands up at once; a curled tip bends more and more.
      const angle = layout.dihedral + (tip === "curl" ? 64 * s ** 1.5 : (76 - layout.dihedral) * Math.min(1, s * 2.2) ** 1.2);
      const step = tipLong / 14;
      reach += step * Math.cos((angle * Math.PI) / 180);
      y += step * Math.sin((angle * Math.PI) / 180);
      x += step * (layout.leadingSlope + (tip === "curl" ? 0.8 : 0.35) * s);
      curve.push({ dz: reach, dy: y, dx: x, angle, s });
    }
  }
  const main = bent ? half - reach : tip === "raked" ? half * 0.88 : half;
  const blended = layout.bodyArea > 0;
  const side = bodyWidth(design) / 2;
  const shares = blended ? Array.from({ length: 31 }, (_, i) => i / 30) : [0, 0.06, 0.12, 0.2, 0.28, KINK, 0.45, 0.55, 0.65, 0.75, 0.85, 0.93, 1];
  for (const step of shares) {
    const z = main * step;
    const share = z / half;
    const x = layout.wingX + z * layout.leadingSlope;
    const plain = chordAt(layout, share);
    const chord = !blended && share < KINK ? Math.max(plain, trailing(KINK) - x) : plain;
    // The wing bends up a little towards the tip.
    const y = layout.wingY + z * tan(layout.dihedral) + half * (design.look?.flex ?? 0.018) * share ** 2.4;
    // Next to a blended body the wing swells to meet it.
    const near = blended ? Math.min(1, Math.max(0, 1 - (z - side * 0.85) / (side * 0.95))) : 0;
    const swell = near * near * (3 - 2 * near);
    stations.push({
      x: x - layout.rootChord * 0.3 * swell, y, z, chord: chord + layout.rootChord * 0.55 * swell,
      thick: layout.thickness * (1.18 - 0.38 * share) + 0.055 * swell, up: up(layout.dihedral)
    });
  }
  const last = stations.at(-1)!;
  let tipLength = 0;
  if (bent) {
    for (const at of curve) {
      stations.push({ x: last.x + at.dx, y: last.y + at.dy, z: last.z + at.dz, chord: last.chord * (1 - (tip === "curl" ? 0.8 * at.s ** 1.2 : 0.62 * at.s)), thick: 0.09, up: up(at.angle) });
    }
    tipLength = tipLong * 0.82;
  } else if (tip === "raked") {
    for (let i = 1; i <= 6; i += 1) {
      const s = i / 6;
      const z = main + (half - main) * s;
      stations.push({
        x: last.x + (z - main) * (layout.leadingSlope + 0.75 * s), y: last.y + (z - main) * (tan(layout.dihedral) + 0.08 * s), z,
        chord: last.chord * (1 - 0.72 * s ** 1.3), thick: 0.09, up: up(layout.dihedral + 5 * s)
      });
    }
    tipLength = (half - main) * 0.6;
  } else {
    tipLength = half * 0.02;
  }
  const long = main + (bent ? tipLong : half - main);
  return { stations, tipFrom: 1 - tipLength / long };
}

export function finBase(design: Design, layout: Layout): { x: number; y: number; chord: number; tipChord: number; slope: number } {
  const taper = layout.tTail ? 0.62 : 0.34;
  const chord = ((layout.finZ ? 1 : 2) * layout.finArea) / (layout.finHeight * (1 + taper));
  const x = design.length - layout.tailLength * 0.07 - chord;
  return { x, y: roofAt(design, layout, x + chord * 0.55, layout.finZ), chord, tipChord: chord * taper, slope: layout.tTail ? 0.62 : 0.86 };
}

export class Aircraft {
  readonly group = new Group();
  private readonly shapes = new Group();
  /** Everything that folds away after take-off; it folds towards the belly. */
  readonly wheels = new Group();
  private readonly paint: { draft: ReturnType<typeof newPaint>; body: ReturnType<typeof newPaint>; fin: ReturnType<typeof newPaint>; wing: ReturnType<typeof newPaint>; stab: ReturnType<typeof newPaint> };
  private readonly body: MeshPhysicalMaterial;
  private readonly fin: MeshPhysicalMaterial;
  private readonly wing: MeshStandardMaterial;
  private readonly stab: MeshStandardMaterial;
  private readonly cowl = new MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.12 });
  private readonly fairing = new MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  private readonly metal = new MeshStandardMaterial({ color: "#d5dade", metalness: 0.95, roughness: 0.22, side: DoubleSide });
  private readonly dark = new MeshStandardMaterial({ color: "#1a1e23", metalness: 0.4, roughness: 0.6, side: DoubleSide });
  private readonly glow = new MeshStandardMaterial({ color: "#5fd4ff", emissive: "#1fb6ff", emissiveIntensity: 1.6, roughness: 0.4, side: DoubleSide });
  private readonly blade = new MeshStandardMaterial({ color: "#5d6670", metalness: 0.85, roughness: 0.35, side: DoubleSide });
  private readonly strut = new MeshStandardMaterial({ color: "#eef1f3", metalness: 0.1, roughness: 0.45 });
  private readonly tyre = new MeshStandardMaterial({ color: "#15171a", roughness: 0.85 });
  private painted = "";
  private coloured = "";
  private winged = "";
  /** Set while the fuselage wears the small quick paint. */
  private rough: { design: Design; result: Performance } | null = null;

  constructor(anisotropy: number, fine: boolean) {
    this.paint = { draft: newPaint(1024, 512), body: fine ? newPaint(4096, 2048) : newPaint(2048, 1024), fin: newPaint(1024, 512), wing: newPaint(1024, 1024), stab: newPaint(512, 512) };
    for (const { texture } of Object.values(this.paint)) texture.anisotropy = anisotropy;
    this.body = new MeshPhysicalMaterial({ map: this.paint.body.texture, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.1 });
    this.fin = new MeshPhysicalMaterial({ map: this.paint.fin.texture, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.1 });
    this.wing = new MeshStandardMaterial({ map: this.paint.wing.texture, roughness: 0.4, metalness: 0.25 });
    this.stab = new MeshStandardMaterial({ map: this.paint.stab.texture, roughness: 0.4, metalness: 0.25 });
    paintWing(this.paint.stab, null, 1);
    this.group.add(this.shapes);
  }

  private add(geometry: BufferGeometry, material: Material, into: Group = this.shapes): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }

  build(design: Design, result: Performance): void {
    this.clear();
    const { layout } = result;
    const { radius: r } = layout;

    this.add(fuselage(design, layout), this.body);

    const { stations, tipFrom } = wingStations(design, layout);
    this.pair(loft(stations, 0.012), this.wing);

    const high = design.strut || !!design.look?.blades;
    this.tips(design, stations);
    if (design.strut) this.brace(design, layout, stations);
    if (design.look?.pods) this.pods(layout, layout.radius * 1.75, 0.34);
    // Where the wing meets the belly, or the roof.
    if (design.body === "tube") {
    const fairing = this.add(new SphereGeometry(1, 48, 24), this.fairing);
    const rootLong = stations[0]!.chord;
    fairing.scale.set(rootLong * (high ? 0.95 : 0.8), r * (design.look?.blades ? 0.42 : 0.5), r * (design.look?.blades ? 0.8 : 0.97));
    fairing.position.set(layout.wingX + rootLong * 0.52, -r * (high ? -0.72 : design.look?.deck === "double" ? 0.8 : 0.62), 0);
    }

    // Flap track fairings under the trailing edge.
    for (const share of [0.22, 0.42, 0.6]) {
      const z = (design.span / 2) * share;
      if (design.look?.blades || z < layout.radius || (layout.bodyArea && z < bodyWidth(design) * 0.75)) continue;
      const station = stations.reduce((best, at) => (Math.abs(at.z - z) < Math.abs(best.z - z) ? at : best));
      for (const side of [-1, 1]) {
        const pod = this.add(new SphereGeometry(1, 20, 12), this.wing);
        pod.scale.set(station.chord * 0.24, station.chord * 0.032, station.chord * 0.028);
        pod.position.set(station.x + station.chord * 0.84, station.y - station.chord * 0.035, side * station.z);
      }
    }

    const fin = finBase(design, layout);
    const lean = layout.finZ ? 0.22 : 0;
    const side = new Vector3(0, -lean, 1).normalize();
    const finTop = fin.y + layout.finHeight;
    // A long foot runs forward along the roof.
    const foot = (design.look?.dorsal ?? 0) * layout.finHeight;
    const ahead = (s: number): number => foot * Math.max(0, 1 - s / 0.24) ** 1.6;
    const finAt = (s: number): Station => ({
      x: fin.x + layout.finHeight * s * fin.slope - ahead(s), y: fin.y - r * 0.22 * (1 - s) + layout.finHeight * s, z: layout.finZ + layout.finHeight * lean * s,
      chord: fin.chord + (fin.tipChord - fin.chord) * s + ahead(s), thick: (0.11 * fin.chord) / (fin.chord + ahead(s)), up: side
    });
    const blade = loft((foot ? [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.24, 0.5, 0.75, 0.94, 1] : [0, 0.25, 0.5, 0.75, 0.94, 1]).map(finAt));
    if (layout.finZ) this.pair(blade, this.fin);
    else this.add(blade, this.fin);

    // Tailplane: through the fuselage, or on top of the fin.
    if (layout.stabSpan) {
    const stabHalf = layout.stabSpan / 2;
    const stabRoot = (2 * layout.stabArea) / (layout.stabSpan * 1.38);
    const stabX = layout.tTail
      ? fin.x + layout.finHeight * fin.slope + fin.tipChord * 0.1
      : design.length - layout.tailLength * 0.05 - stabRoot;
    const stabY = layout.tTail ? finTop : sectionAt(design, layout, stabX + stabRoot * 0.4).top - r * 0.42;
    const flat = new Vector3(0, 1, 0);
    this.pair(loft([0, 0.3, 0.6, 0.9, 1].map((s) => ({
      x: stabX + stabHalf * s * 0.68, y: stabY + stabHalf * s * (layout.tTail ? -0.02 : 0.09), z: stabHalf * s,
      chord: stabRoot * (1 - 0.62 * s), thick: 0.1, up: flat
    }))), this.stab);
    if (layout.tTail) {
      const cap = this.add(new SphereGeometry(1, 24, 12), this.fin);
      cap.scale.set(fin.tipChord * 0.62, 0.09 * fin.tipChord, 0.09 * fin.tipChord);
      cap.position.set(fin.x + layout.finHeight * fin.slope + fin.tipChord * 0.45, finTop, 0);
    }

    }

    if (design.look?.blades) for (const at of layout.engines) this.propeller(layout, design.look, at);
    else for (const at of layout.engines) this.engine(design, layout, at, stations);
    // From the belly down, so that made shorter it goes up into it.
    this.wheels.clear();
    this.wheels.scale.y = 1;
    this.wheels.visible = true;
    this.wheels.position.y = -r * 0.7;
    this.shapes.add(this.wheels);
    this.gear(design, result);

    // Repaint only when something that shows has changed.
    const key = JSON.stringify([design.livery, design.length, design.diameter, design.tip, design.span, design.businessRows, design.seatWidth, design.place, design.pitch, design.body, design.strut, design.look, design.extras?.windows]);
    if (key !== this.painted) {
      this.painted = key;
      // The full-size paint takes a tenth of a second to reach the graphics
      // chip: too slow to follow a slider, so a small one stands in for it.
      paintFuselage(this.paint.draft, design, result);
      this.body.map = this.paint.draft.texture;
      this.rough = { design, result };
    }
    const colours = JSON.stringify(design.livery);
    if (colours !== this.coloured) {
      this.coloured = colours;
      paintFin(this.paint.fin, design);
      this.cowl.color.set(design.livery.base);
      this.fairing.color.set(design.livery.belly);
    }
    const wingKey = `${design.livery.accent} ${tipFrom.toFixed(3)}`;
    if (wingKey !== this.winged) {
      this.winged = wingKey;
      paintWing(this.paint.wing, design.livery.accent, tipFrom);
    }
  }

  /** Lights up one of the main parts. */
  light(piece: Piece | null): void {
    const parts: Record<Piece, MeshStandardMaterial[]> = { body: [this.body, this.fairing], wings: [this.wing, this.stab], engines: [this.cowl, this.blade], cockpit: [], gear: [this.strut, this.tyre] };
    for (const [id, materials] of Object.entries(parts)) for (const material of materials) {
      material.emissive.set("#ffa31a");
      material.emissiveIntensity = id === piece ? 0.38 : 0;
    }
  }

  /** Puts the sharp paint on once the design has stopped moving. */
  finish(): boolean {
    if (!this.rough) return false;
    paintFuselage(this.paint.body, this.rough.design, this.rough.result);
    this.body.map = this.paint.body.texture;
    this.rough = null;
    return true;
  }

  private pair(geometry: BufferGeometry, material: Material): void {
    this.add(geometry, material);
    this.add(geometry, material).scale.z = -1;
  }

  private engine(design: Design, layout: Layout, at: { x: number; y: number; z: number }, wing: Station[]): void {
    const { power } = design;
    if (engineOf(design).open || power?.kind === "open") return this.openFan(design, layout, at, wing);
    if (power?.kind === "many") {
      // Three small ones side by side, each a little behind the last along the wing.
      const side = Math.sign(at.z) || 1;
      for (const step of [-1, 0, 1]) {
        const out = step * layout.nacelleRadius * 1.25;
        const wings = design.place === "wing";
        this.nacelle(design, layout, { x: at.x + (wings ? out * layout.leadingSlope : 0) + layout.nacelleLength * 0.35, y: at.y + (wings ? out * tan(layout.dihedral) + layout.nacelleRadius * 0.45 : 0), z: at.z + side * out }, wing, 0.55);
      }
      return;
    }
    this.nacelle(design, layout, at, wing, power ? { usual: 1, large: 1.07, huge: 1.15 }[power.fan] : 1);
  }

  /** One engine in its cover. */
  private nacelle(design: Design, layout: Layout, at: { x: number; y: number; z: number }, wing: Station[], size: number): void {
    const kind = design.power?.kind;
    const pod = new Group();
    pod.position.set(at.x, at.y, at.z);
    this.shapes.add(pod);
    const R = layout.nacelleRadius * size;
    const long = layout.nacelleLength * (size < 1 ? size : 1);
    const turned = (points: [number, number][], material: Material): Mesh => {
      const geometry = new LatheGeometry(points.map(([x, radius]) => new Vector2(radius * R, x * long)), 56);
      geometry.rotateZ(-Math.PI / 2);
      return this.add(geometry, material, pod);
    };
    const cowl = (points: [number, number][]): void => {
      const { geometry } = turned(points, this.cowl);
      const at = geometry.getAttribute("position");
      for (let i = 0; i < at.count; i += 1) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
        // Teeth on the back edge: a zigzag that fades out forwards.
        const way = ((Math.atan2(z, y) / (2 * Math.PI) + 1) * 14) % 1;
        const back = Math.max(0, x / long - 0.84) / 0.08;
        if (design.look?.chevrons) at.setX(i, x + long * 0.055 * back * (Math.abs(way - 0.5) * 4 - 1));
        if (design.look?.flat && y < 0) at.setY(i, y * (1 - 0.1 * Math.min(1, -y / R)));
      }
      geometry.computeVertexNormals();
    };
    // Lathe turns about y; laid along x, the profile runs front to back.
    const intake = 0.8;
    cowl([[0.035, 0.95], [0.1, 0.99], [0.25, 1.03], [0.42, 1.03], [0.62, 0.97], [0.8, 0.86], [0.84, 0.83], [0.92, 0.77]]);
    turned([[0.16, intake], [0.06, 0.82], [0.015, 0.855], [0, 0.895], [0.01, 0.93], [0.035, 0.95]], this.metal);
    turned([[0.92, 0.77], [0.9, 0.73], [0.6, 0.72], [0.3, intake], [0.16, intake]], this.dark);
    turned([[0.27, 0.01], [0.27, intake]], this.dark);
    turned([[0.6, 0.56], [0.85, 0.55], [1.02, 0.44], [1.1, 0.38]], this.metal);
    turned([[1.0, 0.36], [1.12, 0.24], [1.26, 0.02]], kind === "hydrogen" ? this.glow : this.dark);
    // What drives it shows: a ring of light where electricity helps, and two for hydrogen.
    if (kind === "hybrid" || kind === "hydrogen" || kind === "many") turned([[0.3, 1.035], [0.32, 1.045], [0.345, 1.035]], this.glow);
    if (kind === "hydrogen") turned([[0.66, 0.955], [0.68, 0.955], [0.705, 0.925]], this.glow);
    turned([[0.09, 0.004], [0.11, 0.07], [0.16, 0.16], [0.22, 0.23], [0.25, 0.25]], this.cowl);

    // Fan blades: thin twisted strips, one mesh for them all.
    const count = kind === "geared" ? 14 : kind === "many" ? 11 : 20;
    const position: number[] = [];
    const index: number[] = [];
    for (let blade = 0; blade < count; blade += 1) {
      for (let step = 0; step <= 6; step += 1) {
        const s = step / 6;
        const radius = R * (0.22 + (intake - 0.235) * s);
        const twist = 0.45 + 0.65 * s;
        const wide = R * (0.13 + 0.07 * s);
        const sweep = (blade / count) * 2 * Math.PI + 0.22 * s * s;
        for (const edge of [-1, 1]) {
          const angle = sweep + (edge * wide * Math.sin(twist)) / radius / 1.2;
          position.push(long * 0.2 + edge * wide * Math.cos(twist) * 0.6, radius * Math.cos(angle), radius * Math.sin(angle));
        }
        if (step) {
          const here = blade * 14 + step * 2;
          index.push(here, here + 1, here - 1, here, here - 1, here - 2);
        }
      }
    }
    const blades = new BufferGeometry();
    blades.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    blades.setIndex(index);
    blades.computeVertexNormals();
    this.add(blades, this.blade, pod);

    this.pylon(design, layout, at, wing, R, long);
  }

  /** What stands on a wing's end: a second blade pointing down, or a fence. */
  private tips(design: Design, wing: Station[]): void {
    const tip = tipOf(design);
    const half = design.span / 2;
    if (tip === "split") {
      const from = wing[wing.length - 12]!;
      const long = half * 0.07;
      this.pair(loft([0, 0.35, 0.7, 1].map((s) => ({
        x: from.x + from.chord * 0.25 + long * s * 1.1, y: from.y - long * s * 0.8, z: from.z + long * s * 0.55,
        chord: from.chord * (0.62 - 0.42 * s), thick: 0.09, up: new Vector3(0, 0.55, 0.8)
      }))), this.wing);
    }
    if (tip === "fence") {
      const at = wing.at(-1)!;
      const tall = half * 0.027;
      this.pair(loft([-1, -0.5, 0, 0.5, 1].map((s) => ({
        x: at.x + Math.abs(s) * at.chord * 0.75, y: at.y + tall * s, z: at.z, chord: at.chord * (0.8 - 0.55 * Math.abs(s)), thick: 0.06, up: new Vector3(0, 0, 1)
      }))), this.wing);
    }
  }

  /** A turboprop: a long body under the wing, a spinner and broad curved blades. */
  private propeller(layout: Layout, look: Look, at: { x: number; y: number; z: number }): void {
    const pod = new Group();
    pod.position.set(at.x, at.y, at.z);
    this.shapes.add(pod);
    const R = layout.nacelleRadius;
    const long = layout.nacelleLength;
    const turned = (points: [number, number][], material: Material): void => {
      const geometry = new LatheGeometry(points.map(([x, radius]) => new Vector2(radius * R, x)), 40);
      geometry.rotateZ(-Math.PI / 2);
      geometry.scale(1, 1.12, 0.86);
      this.add(geometry, material, pod);
    };
    turned([[0, 0.004], [0.04, 0.14], [0.14, 0.27], [0.3, 0.39], [0.52, 0.46]], this.dark);
    turned([[0.54, 0.5], [0.62, 0.66], [0.95, 0.82], [1.6, 0.98], [long * 0.55, 1], [long * 0.75, 0.86], [long * 0.9, 0.55], [long, 0.02]], this.cowl);
    // The air goes in under the spinner, and out at the side.
    const mouth = this.add(new SphereGeometry(1, 24, 12), this.dark, pod);
    mouth.scale.set(0.16, R * 0.16, R * 0.42);
    mouth.position.set(0.7, -R * 0.66, 0);
    const pipe = this.add(new CylinderGeometry(R * 0.22, R * 0.22, 0.9, 20), this.dark, pod);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(long * 0.42, R * 0.2, Math.sign(at.z) * R * 0.78);
    const reach = (look.propeller ?? 3.9) / 2;
    const count = look.blades!;
    for (let each = 0; each < count; each += 1) {
      const blade = this.add(loft([0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((s) => {
        const chord = reach * 0.17 * (0.6 + 1.5 * s - 1.55 * s ** 3);
        return { x: -chord / 2 + reach * 0.1 * s * s, y: 0.12 + (reach - 0.12) * s, z: 0, chord, thick: 0.1, up: new Vector3(0, 0, 1) };
      })), this.dark, pod);
      blade.rotation.set((each / count) * 2 * Math.PI, 0.75, 0);
      blade.position.x = 0.3;
    }
  }

  /** Holds an engine: to the wing above it, the body below it or the tail beside it. */
  private pylon(design: Design, layout: Layout, at: { x: number; y: number; z: number }, wing: Station[], R: number, long = layout.nacelleLength): void {
    if (design.place === "buried") return;
    if (design.place === "top") {
      const up = new Vector3(0, 0, 1);
      const x = at.x + long * 0.2;
      this.add(loft([
        { x: x - long * 0.05, y: roofAt(design, layout, x + long * 0.3, at.z) - 0.6, z: at.z, chord: long * 0.95, thick: 0.16, up },
        { x, y: at.y - R * 0.8, z: at.z, chord: long * 0.7, thick: 0.14, up }
      ]), this.cowl);
      return;
    }
    if (design.place === "wing") {
      const reach = Math.abs(at.z);
      const near = wing.reduce((best, station) => (Math.abs(station.z - reach) < Math.abs(best.z - reach) ? station : best));
      const edge = layout.wingX + reach * layout.leadingSlope;
      const under = layout.wingY + reach * tan(layout.dihedral) - near.chord * 0.01;
      const up = new Vector3(0, 0, 1);
      this.add(loft([
        { x: at.x + long * 0.3, y: at.y + R * 0.8, z: at.z, chord: long * 0.95, thick: 0.13, up },
        { x: at.x + long * 0.36, y: at.y + R * 1.05, z: at.z, chord: edge + near.chord * 0.4 - (at.x + long * 0.36), thick: 0.1, up },
        { x: edge - near.chord * 0.01, y: under, z: at.z, chord: near.chord * 0.6, thick: 0.08, up }
      ]), this.cowl);
    } else {
      const up = new Vector3(0, 1, 0);
      this.add(loft([
        { x: at.x + long * 0.22, y: at.y, z: at.z, chord: long * 0.72, thick: 0.12, up },
        { x: at.x + long * 0.12, y: at.y - 0.05, z: Math.sign(at.z) * layout.radius * 0.35, chord: long * 0.95, thick: 0.12, up }
      ]), this.cowl);
    }
  }

  /** Blades turning in the open: a big slow fan in front, and behind it a ring
   *  of fixed ones that straighten the air. */
  private openFan(design: Design, layout: Layout, at: { x: number; y: number; z: number }, wing: Station[]): void {
    const pod = new Group();
    pod.position.set(at.x, at.y, at.z);
    this.shapes.add(pod);
    const R = layout.nacelleRadius;
    const long = layout.nacelleLength;
    const turned = (points: [number, number][], material: Material): void => {
      const geometry = new LatheGeometry(points.map(([x, radius]) => new Vector2(radius * R, x * long)), 48);
      geometry.rotateZ(-Math.PI / 2);
      this.add(geometry, material, pod);
    };
    turned([[0, 0.004], [0.02, 0.09], [0.07, 0.18], [0.14, 0.24], [0.2, 0.26]], this.cowl);
    turned([[0.2, 0.26], [0.225, 0.26]], this.dark);
    turned([[0.225, 0.27], [0.32, 0.33], [0.5, 0.36], [0.75, 0.33], [0.95, 0.25]], this.cowl);
    turned([[0.95, 0.23], [1.06, 0.14], [1.2, 0.01]], this.dark);
    const ring = (count: number, x: number, reach: number, twisted: number, curl: number, material: Material): void => {
      for (let each = 0; each < count; each += 1) {
        const stations: Station[] = [0, 0.2, 0.4, 0.6, 0.8, 0.93, 1].map((s) => {
          const radius = R * (0.2 + (reach - 0.2) * s);
          const chord = R * 0.3 * (0.75 + 0.7 * s - 1.05 * s ** 3);
          return { x: -chord / 2 + R * curl * s * s, y: radius, z: 0, chord, thick: 0.07, up: new Vector3(0, 0, 1) };
        });
        const blade = this.add(loft(stations), material, pod);
        // Each blade is set at an angle to the air, then sent to its place.
        blade.rotation.order = "XYZ";
        blade.rotation.set((each / count) * 2 * Math.PI, twisted, 0);
        blade.position.x = x * long;
      }
    };
    ring(12, 0.17, 1, 0.85, 0.22, this.blade);
    ring(10, 0.42, 0.86, 0.12, 0.12, this.strut);
    this.pylon(design, layout, at, wing, R * 0.4);
  }

  /** The strut from the belly to the wing, with a short post half way. */
  private brace(design: Design, layout: Layout, wing: Station[]): void {
    const half = (design.span / 2) * layout.strutAt;
    const at = (z: number): Station => wing.reduce((best, station) => (Math.abs(station.z - z) < Math.abs(best.z - z) ? station : best));
    const end = at(half);
    const from = { x: end.x + end.chord * 0.32, y: -layout.radius * 0.72, z: layout.radius * 0.72 };
    const chord = layout.meanChord * 0.34;
    const flat = new Vector3(0, 1, 0);
    const point = (s: number): Station => ({
      x: from.x, y: from.y + (end.y - end.chord * 0.02 - from.y) * s, z: from.z + (end.z - from.z) * s,
      chord: chord * (1.25 - 0.35 * Math.sin(s * Math.PI)), thick: 0.14, up: flat
    });
    this.pair(loft([0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map(point)), this.stab);
    const foot = point(0.62);
    const head = at(foot.z);
    const side = new Vector3(0, 0, 1);
    this.pair(loft([
      { x: foot.x + chord * 0.2, y: foot.y, z: foot.z, chord: chord * 0.45, thick: 0.14, up: side },
      { x: foot.x + chord * 0.2, y: head.y, z: foot.z, chord: chord * 0.45, thick: 0.14, up: side }
    ]), this.stab);
    this.pods(layout, layout.radius * 1.9, 0.42);
  }

  /** The wheels fold into pods on the belly's sides. */
  private pods(layout: Layout, long: number, tall: number): void {
    for (const way of [-1, 1]) {
      const pod = this.add(new SphereGeometry(1, 36, 20), this.fairing);
      pod.scale.set(long, layout.radius * tall, layout.radius * 0.45);
      pod.position.set(layout.mainGearX, -layout.radius * 0.72, way * layout.radius * 0.82);
    }
  }

  private gear(design: Design, { layout, takeoffWeight }: Performance): void {
    const legs = new Group();
    legs.position.y = -this.wheels.position.y;
    this.wheels.add(legs);
    const heavy = takeoffWeight ?? 80000;
    const wheel = Math.min(0.72, 0.4 + heavy / 700000);
    const leg = (x: number, z: number, axles: number, size: number, top: number): void => {
      const foot = layout.ground + size;
      const strut = this.add(new CylinderGeometry(size * 0.27, size * 0.2, top - foot, 14), this.strut, legs);
      strut.position.set(x, (top + foot) / 2, z);
      const brace = this.add(new CylinderGeometry(size * 0.12, size * 0.12, (top - foot) * 0.95, 10), this.strut, legs);
      brace.position.set(x + (top - foot) * 0.24, (top + foot) / 2 + (top - foot) * 0.1, z);
      brace.rotation.z = -0.5;
      const spread = axles > 1 ? size * 2.25 : 0;
      if (axles > 1) {
        const beam = this.add(new BoxGeometry(spread * (axles - 1), size * 0.22, size * 0.26), this.strut, legs);
        beam.position.set(x, foot, z);
      }
      for (let axle = 0; axle < axles; axle += 1) {
        const wx = x + (axle - (axles - 1) / 2) * spread;
        const bar = this.add(new CylinderGeometry(size * 0.12, size * 0.12, size * 1.5, 10), this.strut, legs);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(wx, foot, z);
        for (const side of [-1, 1]) {
          const w = size * 0.32;
          const tyre = new LatheGeometry([[0.55, -w], [0.86, -w], [0.97, -w * 0.7], [1, 0], [0.97, w * 0.7], [0.86, w], [0.55, w]].map(([a, b]) => new Vector2(a! * size, b!)), 32);
          const mesh = this.add(tyre, this.tyre, legs);
          mesh.rotation.x = Math.PI / 2;
          mesh.position.set(wx, foot, z + side * size * 0.62);
          const hub = this.add(new CylinderGeometry(size * 0.56, size * 0.56, w * 1.5, 24), this.strut, legs);
          hub.rotation.x = Math.PI / 2;
          hub.position.copy(mesh.position);
        }
      }
    };
    const { radius: r } = layout;
    const axles = heavy > 290000 ? 3 : heavy > 105000 ? 2 : 1;
    // A blended body's belly is shallow at the nose; a high wing is out of reach.
    const belly = layout.bodyArea ? sectionAt(design, layout, layout.noseGearX).bottom : -r;
    const top = layout.bodyArea ? -r * 0.3 : design.strut || design.look?.pods ? -r * 0.7 : layout.wingY + layout.mainGearZ * tan(layout.dihedral);
    leg(layout.noseGearX, 0, 1, wheel * 0.72, belly * 0.75);
    for (const side of [-1, 1]) {
      leg(layout.mainGearX, side * layout.mainGearZ, axles, wheel, top);
      if (heavy > 380000) leg(layout.mainGearX + wheel * 3, side * r * 0.45, 2, wheel, -r * 0.8);
      const door = this.add(new BoxGeometry(wheel * 2, (belly - layout.ground) * 0.55, 0.05), this.fairing, legs);
      door.position.set(layout.noseGearX - wheel * 0.4, belly - (belly - layout.ground) * 0.18, side * wheel * 0.75);
    }
  }

  private clear(): void {
    this.shapes.traverse((item) => { if (item instanceof Mesh) (item.geometry as BufferGeometry).dispose(); });
    this.shapes.clear();
  }

  dispose(): void {
    this.clear();
    for (const { texture } of Object.values(this.paint)) texture.dispose();
    for (const material of [this.body, this.fin, this.wing, this.stab, this.cowl, this.fairing, this.metal, this.dark, this.glow, this.blade, this.strut, this.tyre]) material.dispose();
  }
}
