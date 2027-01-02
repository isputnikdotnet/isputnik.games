import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Object3D, RepeatWrapping, SRGBColorSpace, Scene, SphereGeometry, Vector3, WebGLRenderer,
  type Material
} from "three";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { Aircraft } from "./aircraft";
import { dressed } from "./dress";

// A picture of the airline's own terminal: its name over the glass, its own aircraft at the
// gates. Before it stands there is a building site that grows. Metres.

export interface TerminalShot {
  /** How much of it is open: none, half of the ground for a small terminal, or all. */
  open: 0 | 0.5 | 1;
  /** How far the builders are with the rest, from 0, before they begin, to 1. `null` when nobody builds. */
  built: number | null;
  /** How much they build: a small terminal is half. */
  wide: 0.5 | 1;
  name: string;
  paint: { tail: string; accent: string; base: string; belly: string };
  /** The aircraft at the gates, the most usual one first. */
  designs: Design[];
  /** Which light and land: each of the airline's cities has its own. */
  place: number;
}
/** A building site looks the same for some months. */
const STEPS = 5;
const stepOf = (built: number | null): number => (built === null ? 0 : Math.min(STEPS, 1 + Math.floor(Math.max(0, built) * STEPS)));
export const terminalKey = ({ built, ...shot }: TerminalShot): string => JSON.stringify([stepOf(built), shot]);

const [WIDE, HIGH] = [1280, 720];
/** Half of its length, where its glass and its back stand, and how high its roof is. */
const HALF = 128;
const [GLASS, BACK] = [-34, -82];
const GATES = [-90, -30, 30, 90];
const LIGHTS = [
  { sky: ["#27406b", "#8b93ad", "#f3b98a"], sun: "#ffc890", power: 2.7, from: [-130, 52, 120], around: 0.95, inside: 1.2, fog: "#c9a798" },
  { sky: ["#2c6fb4", "#7fb2df", "#dcebf5"], sun: "#fff3df", power: 3.3, from: [110, 120, 130], around: 0.8, inside: 0.24, fog: "#cfdfeb" },
  { sky: ["#16233f", "#4a5580", "#c98f8d"], sun: "#ffb59a", power: 2.5, from: [-170, 52, 90], around: 1.25, inside: 1.45, fog: "#8f7f92" }
] as const;

function scatter(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}
function drawn(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The hall behind the glass: two floors, their lights, people and plants. */
const hall = (day: boolean): CanvasTexture => drawn(2048, 256, (g) => {
  const next = scatter(7);
  const back = g.createLinearGradient(0, 0, 0, 256);
  (day ? ["#3d5468", "#6f8698", "#33454f", "#728797"] : ["#6d5238", "#b98d5c", "#5a4430", "#a88664"]).forEach((colour, at) => back.addColorStop([0, 0.45, 0.5, 1][at]!, colour));
  g.fillStyle = back;
  g.fillRect(0, 0, 2048, 256);
  for (let at = 0; at < 2048; at += 64) { g.fillStyle = `rgba(255, 226, 180, ${0.08 + next() * 0.2})`; g.fillRect(at, 0, 30 + next() * 30, 120); g.fillRect(at + next() * 30, 130, 34, 110); }
  // Shops and boards with flights.
  for (let at = 40; at < 2048; at += 150 + next() * 130) { g.fillStyle = ["#f6e7c7", "#8fd0e8", "#f2c98d", "#dfe9ef"][Math.floor(next() * 4)]!; g.globalAlpha = 0.75; g.fillRect(at, 150, 46 + next() * 50, 34); g.globalAlpha = 1; }
  g.fillStyle = "#ffeecb";
  for (let at = 8; at < 2048; at += 22) { g.fillRect(at, 12, 5, 3); g.fillRect(at + 9, 138, 5, 3); }
  g.fillStyle = "#3a2f26";
  for (const floor of [118, 250]) for (let at = 0; at < 2048; at += 7 + next() * 26) { const tall = 17 + next() * 7; g.globalAlpha = 0.55 + next() * 0.4; g.fillRect(at, floor - tall, 4 + next() * 2, tall); g.beginPath(); g.arc(at + 2.5, floor - tall - 2, 2.6, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  g.fillStyle = "#e4e7ea"; g.fillRect(0, 118, 2048, 10);
  // The frame of the glass.
  g.fillStyle = "#39434c";
  for (let at = 0; at < 2048; at += 16) g.fillRect(at, 0, at % 64 ? 1.2 : 3.4, 256);
  for (const at of [40, 80, 168, 210]) g.fillRect(0, at, 2048, 1.6);
});
/** Concrete slabs, darker where engines and tyres have been, and the yellow lines to each gate. */
const apron = (): CanvasTexture => drawn(2048, 1024, (g) => {
  const next = scatter(3);
  g.fillStyle = "#8d9092"; g.fillRect(0, 0, 2048, 1024);
  for (let x = 0; x < 2048; x += 32) for (let y = 0; y < 1024; y += 32) { g.fillStyle = `rgba(${next() > 0.5 ? "255,255,255" : "30,34,38"}, ${next() * 0.035})`; g.fillRect(x, y, 32, 32); }
  for (let at = 0; at < 2600; at++) { g.fillStyle = `rgba(40, 42, 44, ${next() * 0.06})`; g.beginPath(); g.ellipse(next() * 2048, next() * 1024, next() * 34, next() * 12, next() * 3, 0, 7); g.fill(); }
  // Dark trails where tyres and engines pass, along each line to a gate.
  for (const gate of GATES) { const at = ((gate + 210) / 420) * 2048; for (let line = 0; line < 60; line++) { const x = at + (next() - 0.5) * 70; g.strokeStyle = `rgba(32, 34, 36, ${next() * 0.07})`; g.lineWidth = 1 + next() * 6; g.beginPath(); g.moveTo(x, next() * 260); g.lineTo(x + (next() - 0.5) * 20, 500 + next() * 524); g.stroke(); } }
  g.strokeStyle = "rgba(58, 62, 65, .22)"; g.lineWidth = 1;
  for (let x = 0; x < 2048; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y < 1024; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
  // Red edges of the stands and a road for the cars.
  g.strokeStyle = "rgba(186, 52, 42, .8)"; g.lineWidth = 2.4;
  for (const gate of [-120, -60, 0, 60, 120]) { const x = ((gate + 210) / 420) * 2048; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 540); g.stroke(); }
  g.strokeStyle = "rgba(240, 240, 238, .85)"; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(0, 590); g.lineTo(2048, 590); g.moveTo(0, 650); g.lineTo(2048, 650); g.stroke();
  g.setLineDash([22, 18]); g.beginPath(); g.moveTo(0, 620); g.lineTo(2048, 620); g.stroke(); g.setLineDash([]);
});
const grass = (): CanvasTexture => {
  const texture = drawn(512, 512, (g) => {
    const next = scatter(11);
    g.fillStyle = "#56693a"; g.fillRect(0, 0, 512, 512);
    for (let at = 0; at < 9000; at++) { g.fillStyle = `rgba(${60 + next() * 70}, ${80 + next() * 60}, ${30 + next() * 30}, .4)`; g.fillRect(next() * 512, next() * 512, 1 + next() * 3, 1 + next() * 4); }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(26, 26);
  return texture;
};
/** The name over the glass, in letters that are lit. */
const sign = (name: string): CanvasTexture => drawn(1024, 96, (g) => {
  g.clearRect(0, 0, 1024, 96);
  g.fillStyle = "#ffffff";
  let size = 78;
  do { g.font = `600 ${size}px system-ui, sans-serif`; size -= 4; } while (size > 20 && g.measureText(name.toUpperCase()).width > 1000);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(name.toUpperCase(), 512, 50);
});

/** How high the roof is over a point: a long calm wave that lifts towards the aircraft. */
const roofAt = (x: number, z: number): number => 19 + ((z - BACK) / (GLASS - BACK)) * 7 + Math.cos((x / HALF) * Math.PI * 1.5) * 2.1;

class Airport {
  private readonly renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(28, WIDE / HIGH, 1, 4000);
  private readonly world = new Group();
  private readonly fleet: Aircraft[] = [];
  private readonly used: { dispose: () => void }[] = [];

  take({ open, built, wide, name, paint, designs, place }: TerminalShot): string {
    const step = stepOf(built);
    const light = LIGHTS[place % LIGHTS.length]!;
    this.renderer.setSize(WIDE, HIGH, false);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.add(this.world);
    this.sky(light);
    this.land(place, open === 0.5 && !step ? 150 : 78);
    const [from, to] = [-HALF + 2 * HALF * open, -HALF + 2 * HALF * wide];
    if (open) { this.hall(from, light.inside, name, paint.accent); this.gates(designs, paint, name, GATES.filter((x) => x < from)); }
    else this.gates(designs, paint, name, [30], 34);
    if (step) this.site(step, from, to, open > 0);
    // A small one is looked at from closer by.
    if (open === 0.5 && !step) { this.camera.position.set(-152, 30, 96); this.camera.lookAt(-38, 8, -30); }
    else { this.camera.position.set(-146, open === 1 ? 34 : 46, 128); this.camera.lookAt(8, open === 1 ? 7 : 4, -26); }
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.88);
  }

  private keep<T extends { dispose: () => void }>(made: T): T { this.used.push(made); return made; }
  private stuff(colour: string, roughness = 0.7, metalness = 0): MeshStandardMaterial { return this.keep(new MeshStandardMaterial({ color: colour, roughness, metalness })); }
  private put(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, into: Object3D = this.world): Mesh {
    const mesh = new Mesh(this.keep(shape), stuff);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }
  private box(wide: number, high: number, deep: number, stuff: Material, x: number, y: number, z: number, into?: Object3D): Mesh { return this.put(new BoxGeometry(wide, high, deep), stuff, x, y, z, into); }
  /** A bar from one point to another. */
  private bar(from: Vector3, to: Vector3, thick: number, stuff: Material): Mesh {
    const mesh = this.box(thick, thick, from.distanceTo(to), stuff, 0, 0, 0);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.lookAt(to);
    return mesh;
  }

  private sky(light: (typeof LIGHTS)[number]): void {
    const next = scatter(23);
    const paper = this.keep(drawn(2048, 1024, (g) => {
      const fall = g.createLinearGradient(0, 180, 0, 515);
      fall.addColorStop(0, light.sky[0]); fall.addColorStop(0.62, light.sky[1]); fall.addColorStop(1, light.sky[2]);
      g.fillStyle = fall;
      g.fillRect(0, 0, 2048, 1024);
      // Long thin clouds that catch the light.
      for (let at = 0; at < 130; at++) {
        const [x, y, wide] = [next() * 2048, 250 + next() * 235, 60 + next() * 260];
        for (let puff = 0; puff < 9; puff++) {
          const [px, py, r] = [x + (next() - 0.5) * wide, y + (next() - 0.5) * 9, 10 + next() * 34];
          const soft = g.createRadialGradient(0, 0, 0, 0, 0, r);
          soft.addColorStop(0, `rgba(255, ${226 + next() * 20}, ${212 + next() * 30}, .09)`); soft.addColorStop(1, "rgba(255, 240, 230, 0)");
          g.save(); g.translate(px, py); g.scale(2.6, 0.5); g.fillStyle = soft; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
        }
      }
      g.fillStyle = "#6f7468"; g.fillRect(0, 514, 2048, 510);
    }));
    const dome = new Mesh(this.keep(new SphereGeometry(2000, 48, 32)), this.keep(new MeshBasicMaterial({ map: paper, side: BackSide, fog: false, toneMapped: false })));
    const maker = new PMREMGenerator(this.renderer);
    const around = new Scene();
    around.add(dome);
    this.scene.environment = this.keep(maker.fromScene(around, 0.02, 1, 3000).texture);
    this.scene.environmentIntensity = light.around;
    maker.dispose();
    this.scene.add(dome);
    this.scene.fog = new Fog(light.fog, 330, 1500);
    const sun = new DirectionalLight(light.sun, light.power);
    sun.position.set(light.from[0], light.from[1], light.from[2]);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(Math.min(4096, this.renderer.capabilities.maxTextureSize));
    Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 150, bottom: -150, near: 10, far: 520 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.12;
    this.scene.add(sun, new HemisphereLight(light.sky[1], "#58604e", 0.35));
  }

  /** Ground, trees or a town far away, and the tower. */
  private land(place: number, tower: number): void {
    const next = scatter(place * 97 + 5);
    const lawn = this.put(new PlaneGeometry(3600, 3600), this.keep(new MeshStandardMaterial({ map: this.keep(grass()), roughness: 1 })), 0, -0.12, -400);
    lawn.rotation.x = -Math.PI / 2;
    const ground = this.put(new PlaneGeometry(420, 230), this.keep(new MeshStandardMaterial({ map: this.keep(apron()), roughness: 0.86 })), 0, 0, 82);
    ground.rotation.x = -Math.PI / 2;
    const windows = this.keep(drawn(128, 256, (g) => { g.fillStyle = "#8b939d"; g.fillRect(0, 0, 128, 256); for (let y = 4; y < 256; y += 8) for (let x = 3; x < 128; x += 8) { g.fillStyle = next() > 0.86 ? "#ffe2ae" : next() > 0.5 ? "#55616e" : "#6c7885"; g.fillRect(x, y, 5, 5); } }));
    const [leaf, house] = [this.stuff("#8fa06c", 1), this.keep(new MeshStandardMaterial({ map: windows, roughness: 0.6 }))];
    const ball = this.keep(new SphereGeometry(1, 9, 7));
    // A wood far off is many small crowns close together, each of its own green.
    const wood = new InstancedMesh(this.keep(new IcosahedronGeometry(1, 1)), leaf, 7000);
    const [spot, shade] = [new Object3D(), new Color()];
    for (let at = 0; at < wood.count; at++) {
      const [x, deep] = [(next() - 0.5) * 1900, next()];
      const high = 7 + 5 * Math.sin(x * 0.021 + place) * Math.sin(x * 0.0057) + deep * 5;
      const size = 1.6 + next() * 2.5;
      spot.position.set(x, Math.max(1.5, high * (0.35 + next() * 0.75)), -290 - deep * 150);
      spot.scale.set(size * 1.2, size * (0.9 + next() * 0.6), size);
      spot.rotation.set(next() * 6, next() * 6, next() * 6);
      spot.updateMatrix();
      wood.setMatrixAt(at, spot.matrix);
      wood.setColorAt(at, shade.setHSL(0.22 + next() * 0.07, 0.2 + next() * 0.12, 0.34 + next() * 0.3));
    }
    this.world.add(wood);
    this.used.push(wood);
    if (place % 3 !== 1) for (let at = 0; at < 60; at++) { const high = 18 + next() * (at < 12 ? 105 : 45); this.box(16 + next() * 20, high, 20, house, (at < 12 ? 180 : 0) + (next() - 0.5) * (at < 12 ? 260 : 1500), high / 2, -760 - next() * 120).castShadow = false; }
    else for (let at = 0; at < 16; at++) { const hill = new Mesh(ball, this.stuff("#5d6f78", 1)); hill.scale.set(190 + next() * 190, 50 + next() * 75, 100); hill.position.set(-950 + at * 125, -12, -1050); this.world.add(hill); }
    const [wall, glass, dark] = [this.stuff("#dfe2e4", 0.6), this.stuff("#22313d", 0.08, 0.5), this.stuff("#4b545c", 0.5)];
    const [x, z] = [tower, -138];
    this.put(new CylinderGeometry(4, 5.4, 46, 20), wall, x, 23, z);
    this.put(new CylinderGeometry(9, 5, 5, 20), wall, x, 47, z);
    this.put(new CylinderGeometry(10.5, 8.8, 5, 20), glass, x, 52, z);
    this.put(new CylinderGeometry(9.4, 10.8, 1.3, 20), wall, x, 55, z);
    this.put(new CylinderGeometry(0.2, 0.3, 11, 8), dark, x, 61, z);
  }

  /** The curved roof from one end to another, with its edge. */
  private roof(from: number, to: number): void {
    const white = this.keep(new MeshStandardMaterial({ color: "#eef0f1", roughness: 0.42, metalness: 0.15, side: DoubleSide }));
    const wood = this.keep(new MeshStandardMaterial({ color: "#a87b4e", roughness: 0.6, side: DoubleSide }));
    const [back, front] = [BACK - 6, GLASS + 15];
    const sheet = (drop: number): BufferGeometry => {
      const [points, faces]: [number[], number[]] = [[], []];
      const [long, deep] = [90, 14];
      for (let i = 0; i <= long; i++) for (let j = 0; j <= deep; j++) { const [x, z] = [from + ((to - from) * i) / long, back + ((front - back) * j) / deep]; const edge = j / deep; points.push(x, roofAt(x, z) + 1.6 - drop * (1 - 0.72 * edge ** 2), z); }
      for (let i = 0; i < long; i++) for (let j = 0; j < deep; j++) { const at = i * (deep + 1) + j; faces.push(at, at + 1, at + deep + 1, at + 1, at + deep + 2, at + deep + 1); }
      const made = new BufferGeometry();
      made.setAttribute("position", new Float32BufferAttribute(points, 3));
      made.setIndex(faces);
      made.computeVertexNormals();
      return made;
    };
    this.put(sheet(0), white);
    this.put(sheet(1.9), wood);
    for (let at = 0; at < 60; at++) { const [x0, x1] = [from + ((to - from) * at) / 60, from + ((to - from) * (at + 1)) / 60]; const edge = this.bar(new Vector3(x0, roofAt(x0, front) + 1.35, front), new Vector3(x1, roofAt(x1, front) + 1.35, front), 0.72, white); edge.castShadow = false; }
  }
  private glass(from: number, to: number, inside: number): void {
    const paper = this.keep(hall(inside < 1));
    // By day it mirrors the sky and the hall is a darker room behind it; in the evening the hall shines out.
    const day = inside < 1;
    const stuff = this.keep(new MeshPhysicalMaterial({ map: paper, color: day ? "#9fc4de" : "#b9a48e", emissiveMap: paper, emissive: new Color(day ? "#ffe2bd" : "#ffcf94"), emissiveIntensity: inside, roughness: 0.05, metalness: day ? 0.25 : 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: day ? 2.4 : 1 }));
    const [points, around, faces]: [number[], number[], number[]] = [[], [], []];
    const long = 90;
    for (let i = 0; i <= long; i++) { const x = from + ((to - from) * i) / long; const share = (x + HALF) / (2 * HALF); points.push(x, 0, GLASS + 2.4, x, roofAt(x, GLASS) + 0.2, GLASS); around.push(share, 0, share, 1); if (i < long) faces.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const made = new BufferGeometry();
    made.setAttribute("position", new Float32BufferAttribute(points, 3));
    made.setAttribute("uv", new Float32BufferAttribute(around, 2));
    made.setIndex(faces);
    made.computeVertexNormals();
    this.put(made, stuff).castShadow = false;
  }

  private hall(to: number, inside: number, name: string, accent: string): void {
    const [wall, steel, paint] = [this.stuff("#d5d8da", 0.7), this.stuff("#e9ebec", 0.35, 0.3), this.stuff(accent, 0.45)];
    const [long, middle] = [to + HALF, (to - HALF) / 2];
    this.roof(-HALF - 5, to + 5);
    this.glass(-HALF, to, inside);
    for (const x of [-HALF, to]) this.box(1.2, 20, GLASS - BACK, this.stuff("#2c3a45", 0.1, 0.4), x, 10, (GLASS + BACK) / 2);
    this.box(long, 18, 1, wall, middle, 9, BACK);
    // Slender pillars carry the roof in front of the glass.
    for (let x = -HALF + 8; x < to; x += 20) for (const lean of [-3.4, 3.4]) this.bar(new Vector3(x, 0, GLASS + 6), new Vector3(x + lean, roofAt(x, GLASS + 10) + 0.5, GLASS + 11), 0.55, steel);
    this.box(long, 1.1, 1, paint, middle, 5.2, GLASS + 2).castShadow = false;
    const letters = this.keep(sign(name));
    const board = this.put(new PlaneGeometry(74, 7), this.keep(new MeshBasicMaterial({ map: letters, transparent: true, color: "#fffaf0", toneMapped: false })), -42, roofAt(-42, GLASS + 15) + 5.6, GLASS + 14);
    board.castShadow = false;
    board.rotation.y = -0.1;
    for (const x of [-74, -42, -10]) this.bar(new Vector3(x, roofAt(x, GLASS + 13), GLASS + 13), new Vector3(x, roofAt(x, GLASS + 13) + 4, GLASS + 13), 0.35, steel);
  }

  /** The airline's aircraft with their noses to the building, and all that stands around them. */
  private gates(designs: Design[], paint: TerminalShot["paint"], name: string, places: number[], away = 0): void {
    const [steel, cabin, dark, yellow, white, tyre] = [this.stuff("#c3c8cc", 0.4, 0.3), this.stuff("#eef0f1", 0.5), this.stuff("#2f3a43", 0.12, 0.4), this.stuff("#e9b21f", 0.5), this.stuff("#f2f3f3", 0.45), this.stuff("#1d2023", 0.9)];
    const line = this.keep(new MeshStandardMaterial({ color: "#e3b62c", roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    for (const x of GATES) { const mark = this.put(new PlaneGeometry(0.55, 150), line, x, 0.03, 62); mark.rotation.x = -Math.PI / 2; mark.castShadow = false; }
    const models = designs.slice(0, 2).map((shape) => {
      const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
      const figures = dressed(design, evaluate(design));
      const made = new Aircraft(8, false);
      this.fleet.push(made);
      made.build(design, figures);
      made.finish();
      return { made, figures, design };
    });
    if (!models.length) return;
    places.forEach((x, at) => {
      const { made, figures, design } = models[at % models.length]!;
      const nose = -8 + away;
      const parked = made.group.clone();
      parked.rotation.y = -Math.PI / 2;
      parked.position.set(x, -figures.layout.ground, nose);
      this.world.add(parked);
      const side = figures.layout.radius;
      const truck = (tx: number, tz: number, turn: number, body: Material, long = 7): void => {
        const car = new Group();
        this.box(2.4, 2.3, long * 0.68, body, 0, 2, long * 0.14, car); this.box(2.3, 1.9, long * 0.26, white, 0, 1.7, -long * 0.36, car); this.box(2.1, 0.8, 0.1, dark, 0, 2.1, -long * 0.495, car);
        for (const [wx, wz] of [[-1, -0.32], [1, -0.32], [-1, 0.3], [1, 0.3]] as const) { const wheel = this.put(new CylinderGeometry(0.5, 0.5, 0.35, 12), tyre, wx * 1.08, 0.5, wz * long, car); wheel.rotation.z = Math.PI / 2; }
        car.position.set(tx, 0, tz);
        car.rotation.y = turn;
        this.world.add(car);
      };
      truck(x + side + 7, nose + design.length * 0.3, 1.2, white);
      if (at % 2 === 0) truck(x + side + 6, nose + design.length * 0.72, 1.45, yellow, 6);
      for (let cart = 0; cart < 3; cart++) this.box(1.6, 1.5, 2.6, at % 2 ? steel : yellow, x + side + 13 + cart * 0.5, 1.15, nose + design.length * 0.46 + cart * 3.1);
      for (const [cx, cz] of [[side + 3, -1], [-side - 3, design.length * 0.5], [side + 3, design.length * 0.5]] as const) this.put(new CylinderGeometry(0.08, 0.32, 0.9, 8), this.stuff("#e8641b", 0.7), x + cx, 0.45, nose + cz);
      if (away) return;
      // The bridge: a round room at the glass, a long arm and a head at the front door.
      const door = new Vector3(x - side - 1.3, -figures.layout.ground + 0.5, nose + Math.min(7, design.length * 0.15));
      const room = new Vector3(x - 21, 6.2, GLASS + 9);
      this.put(new CylinderGeometry(2.7, 2.7, 3.7, 24), cabin, room.x, room.y, room.z);
      this.put(new CylinderGeometry(0.9, 1.1, 4.6, 16), steel, room.x, 2.3, room.z);
      this.bar(new Vector3(room.x, room.y, GLASS + 1), room, 3, cabin);
      const arm = this.bar(room, door, 3, cabin);
      const strip = this.bar(room.clone().add(new Vector3(0, 0.3, 0)), door.clone().add(new Vector3(0, 0.3, 0)), 1.2, dark);
      strip.scale.set(2.58, 1, 0.94);
      arm.updateMatrix();
      this.box(3.6, 3.6, 3.8, cabin, door.x + 0.1, door.y, door.z);
      const leg = room.clone().lerp(door, 0.72);
      for (const wide of [-1.5, 1.5]) this.box(0.45, leg.y, 0.45, steel, leg.x + wide, leg.y / 2, leg.z);
      this.box(4.6, 1, 1.1, tyre, leg.x, 0.5, leg.z);
    });
    // Tall lamps over the apron.
    for (const x of [-62, 0, 62]) { this.put(new CylinderGeometry(0.22, 0.4, 27, 10), steel, x, 13.5, -14); this.box(4.6, 0.5, 1, white, x, 27, -14); }
  }

  /** First the floor, then the pillars, the frame of the roof, and the roof and the glass from one end. */
  private site(step: number, from: number, to: number, beside: boolean): void {
    const [long, middle] = [to - from, (from + to) / 2];
    const [earth, concrete, steel, yellow, fence, load] = [this.stuff("#8a7155", 1), this.stuff("#b5b6b3", 0.9), this.stuff("#8c3f2c", 0.55, 0.3), this.stuff("#f0b323", 0.5), this.stuff("#dfe3e5", 0.6), this.stuff("#3e6f9e", 0.6)];
    const dirt = this.put(new PlaneGeometry(long + (beside ? 22 : 44), 88), earth, middle + (beside ? 11 : 0), 0.02, -62);
    dirt.rotation.x = -Math.PI / 2;
    this.box(long, 0.9, GLASS - BACK, concrete, middle, 0.45, (GLASS + BACK) / 2);
    const columns: number[] = [];
    for (let x = from + 4; x <= to - 4; x += 20) columns.push(x);
    const standing = step === 1 ? 0.3 : 1;
    const beams = step >= 3 ? 1 : step === 2 ? 0.45 : 0;
    columns.forEach((x, at) => {
      if (at / columns.length >= standing) { for (const z of [GLASS, BACK]) this.box(1.8, 1, 1.8, concrete, x, 1.2, z); return; }
      for (const z of [GLASS, -58, BACK]) this.bar(new Vector3(x, 0.9, z), new Vector3(x, roofAt(x, z), z), 0.9, steel);
      if (at / columns.length >= beams) return;
      const ends = [new Vector3(x, roofAt(x, BACK), BACK), new Vector3(x, roofAt(x, GLASS + 13), GLASS + 13)] as const;
      this.bar(ends[0], ends[1], 0.8, steel);
      this.box(0.6, 0.6, GLASS - BACK, steel, x, 11, (GLASS + BACK) / 2);
      if (at && at - 1 < columns.length * beams) for (const z of [GLASS, -58, BACK]) { const was = columns[at - 1]!; this.bar(new Vector3(was, roofAt(was, z), z), new Vector3(x, roofAt(x, z), z), 0.6, steel); this.bar(new Vector3(was, 11, z), new Vector3(x, 11, z), 0.5, steel); }
    });
    if (step >= 3) this.box(long * (step === 3 ? 0.5 : 1), 0.5, GLASS - BACK - 2, concrete, step === 3 ? from + long / 4 : middle, 11.2, (GLASS + BACK) / 2);
    if (step >= 4) this.roof(beside ? from + 5 : from - 5, step === 4 ? middle - 10 : to + 5);
    if (step >= 5) this.glass(from, from + long * 0.58, 0.25);
    this.crane(from + long * 0.36, -100, 62, 0.5, yellow);
    if (step < 5) this.crane(from + long * 0.78, -22, 54, 2.7, yellow);
    for (let x = from - (beside ? 0 : 18); x < to + 18; x += 6) this.box(5.7, 2, 0.12, fence, x + 3, 1, -12);
    for (let at = 0; at < 9; at++) this.box(6, 2.5, 2.5, at % 3 ? fence : load, from + 10 + (at % 5) * 6.6, 1.25 + (at > 4 ? 2.5 : 0), -19);
    for (let at = 0; at < 6; at++) this.box(11, 0.5, 0.5, steel, from + long * 0.58 + (at % 3) * 0.9, 0.5 + Math.floor(at / 3) * 0.55, -20 - (at % 3) * 0.9);
    const pile = this.put(new SphereGeometry(1, 16, 8), earth, from + long * 0.7, -0.6, -22);
    pile.scale.set(8, 4.4, 5);
  }
  private crane(x: number, z: number, high: number, turn: number, paint: Material): void {
    const top = new Group();
    top.position.set(x, high, z);
    top.rotation.y = turn;
    this.world.add(top);
    const lattice = (from: Vector3, to: Vector3, wide: number, into: Object3D): void => {
      const along = to.clone().sub(from);
      const long = along.length();
      const part = new Group();
      part.position.copy(from);
      part.lookAt(to);
      into.add(part);
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) this.box(0.22, 0.22, long, paint, (a * wide) / 2, (b * wide) / 2, long / 2, part);
      for (let at = 0; at < long - wide; at += wide * 1.1) for (const side of [-1, 1]) { const brace = this.box(0.14, 0.14, wide * 1.45, paint, (side * wide) / 2, 0, at + wide / 2, part); brace.rotation.x = side * 0.78; const flat = this.box(0.14, 0.14, wide * 1.45, paint, 0, (side * wide) / 2, at + wide / 2, part); flat.rotation.y = side * 0.78; }
    };
    lattice(new Vector3(x, 0, z), new Vector3(x, high, z + 0.001), 2, this.world);
    lattice(new Vector3(0, 1, 0), new Vector3(56, 1, 0), 1.5, top);
    lattice(new Vector3(0, 1, 0), new Vector3(-17, 1, 0), 1.5, top);
    this.box(5, 3.4, 2.4, this.stuff("#85898b", 0.9), -15, -0.6, 0, top);
    this.box(2, 2.3, 2, this.stuff("#e8eaeb", 0.4), 1.8, -1.2, 1.7, top);
    this.box(0.9, 9, 0.9, paint, 0, 5.5, 0, top);
    for (const [end, height] of [[40, 1.8], [-15, 1.8]] as const) { const [from, to] = [new Vector3(0, 10, 0), new Vector3(end, height, 0)]; const rope = this.box(0.12, 0.12, from.distanceTo(to), this.stuff("#34393d"), 0, 0, 0, top); rope.position.copy(from).add(to).multiplyScalar(0.5); rope.rotation.y = Math.PI / 2; rope.rotation.order = "YXZ"; rope.rotation.x = Math.atan2(10 - height, Math.abs(end)) * (end > 0 ? 1 : -1); }
    this.box(0.1, 24, 0.1, this.stuff("#34393d"), 33, -12, 0, top);
  }

  dispose(): void {
    for (const each of this.fleet) each.dispose();
    for (const each of this.used) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

const MOST_KEPT = 12;
const taken = new Map<string, string>();
/** Takes the picture, or gives the one it has. Each has an airport of its own that is put away at once. */
export function terminalPicture(shot: TerminalShot): string {
  const key = terminalKey(shot);
  const had = taken.get(key);
  if (had) return had;
  const airport = new Airport();
  try {
    const picture = airport.take(shot);
    taken.set(key, picture);
    if (taken.size > MOST_KEPT) taken.delete(taken.keys().next().value!);
    return picture;
  } finally { airport.dispose(); }
}
