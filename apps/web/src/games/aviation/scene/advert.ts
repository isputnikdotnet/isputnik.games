import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, PointLight, SRGBColorSpace, Scene, SpotLight, Vector3, WebGLRenderer, type BufferGeometry, type Material
} from "three";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { Aircraft } from "./aircraft";
import { pad, rod } from "./cabin-parts";
import { dressed } from "./dress";

// Pictures of the airline's adverts where people see them: in a station, over a square in the
// evening, in a cinema. Each advert shows its own aircraft in its own colours. Metres.

export type Medium = "station" | "square" | "cinema";
export interface AdvertShot {
  medium: Medium;
  /** Nobody has booked the place: only the empty frame is there. */
  empty?: boolean;
  name: string;
  words: string;
  paint: { tail: string; accent: string; base: string; belly: string };
  design: Design;
  /** Which sky is behind the aircraft. */
  sky: number;
}
const [WIDE, HIGH] = [1120, 600];
const [ART_WIDE, ART_HIGH] = [1600, 800];
const SKIES = [["#1d5fa6", "#5aa5dc", "#d4ecf7"], ["#213a72", "#c06f7c", "#ffd39a"], ["#0f6a8c", "#4fb6c4", "#e8f3d8"], ["#3a2f6b", "#9a6aa5", "#ffc4a1"], ["#15507d", "#e09a5a", "#ffe6b8"]] as const;

export function scatter(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}
export function canvasOf(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  return canvas;
}
export function textureOf(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
/** Soft banks of cloud along a line. */
function clouds(g: CanvasRenderingContext2D, next: () => number, y: number, deep: number, count: number, light: string): void {
  for (let at = 0; at < count; at++) {
    const [x, r] = [next() * ART_WIDE, 40 + next() * 120];
    const top = y + next() * deep;
    for (let puff = 0; puff < 7; puff++) {
      const [px, py, size] = [x + (next() - 0.5) * r * 3.4, top + (next() - 0.5) * r * 0.5, r * (0.35 + next() * 0.6)];
      const soft = g.createRadialGradient(px, py - size * 0.2, 0, px, py, size);
      soft.addColorStop(0, `rgba(${light}, .3)`); soft.addColorStop(0.55, `rgba(${light}, .13)`); soft.addColorStop(1, `rgba(${light}, 0)`);
      g.fillStyle = soft;
      g.fillRect(px - size, py - size, size * 2, size * 2);
    }
  }
}

class Studio {
  private readonly renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  private readonly used: { dispose: () => void }[] = [];
  private scene = new Scene();

  take(shot: AdvertShot): string {
    this.renderer.toneMapping = ACESFilmicToneMapping;
    const art = this.keep(textureOf(shot.empty ? this.blank() : this.art(shot)));
    this.scene = new Scene();
    const camera = new PerspectiveCamera(40, WIDE / HIGH, 0.1, 400);
    this[shot.medium](art, camera, Boolean(shot.empty));
    this.renderer.setSize(WIDE, HIGH, false);
    this.renderer.setClearColor("#0b0e13", 1);
    this.renderer.toneMappingExposure = 1;
    this.renderer.render(this.scene, camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.88);
  }

  private keep<T extends { dispose: () => void }>(made: T): T { this.used.push(made); return made; }
  private stuff(colour: string, roughness = 0.7, metalness = 0): MeshStandardMaterial { return this.keep(new MeshStandardMaterial({ color: colour, roughness, metalness })); }
  private put(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0): Mesh {
    const mesh = new Mesh(this.keep(shape), stuff);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    return mesh;
  }
  private box(wide: number, high: number, deep: number, stuff: Material, x: number, y: number, z: number): Mesh { return this.put(new BoxGeometry(wide, high, deep), stuff, x, y, z); }
  /** The advert shines by itself: its colours stay as they were printed. */
  private lit(art: CanvasTexture, wide: number, high: number, x: number, y: number, z: number, bright = 1): Mesh {
    return this.put(new PlaneGeometry(wide, high), this.keep(new MeshBasicMaterial({ map: art, color: new Color(bright, bright, bright), toneMapped: false })), x, y, z);
  }
  /** What a polished floor gives back of it. */
  private mirrored(art: CanvasTexture, wide: number, high: number, x: number, y: number, z: number, strong: number): void {
    const back = this.put(new PlaneGeometry(wide, high), this.keep(new MeshBasicMaterial({ map: art, transparent: true, opacity: strong, toneMapped: false })), x, -y, z);
    back.scale.y = -1;
    (back.material as MeshBasicMaterial).side = 2;
  }

  private blank(): HTMLCanvasElement {
    return canvasOf(ART_WIDE, ART_HIGH, (g) => { const fall = g.createLinearGradient(0, 0, 0, ART_HIGH); fall.addColorStop(0, "#d3d6d6"); fall.addColorStop(1, "#b9bdbd"); g.fillStyle = fall; g.fillRect(0, 0, ART_WIDE, ART_HIGH); });
  }
  /** The advert itself: the aircraft over the clouds, the words and the name. */
  private art({ name, words, paint, design: shape, sky }: AdvertShot): HTMLCanvasElement {
    const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
    const figures = dressed(design, evaluate(design));
    const made = new Aircraft(8, false);
    try {
      made.build(design, figures);
      made.finish();
      const air = new Scene();
      air.add(made.group, new HemisphereLight("#eaf4ff", "#8fa3b5", 1.5));
      const sun = new DirectionalLight("#fff1dc", 3.2);
      sun.position.set(-60, 90, 80);
      air.add(sun);
      const long = design.length;
      const camera = new PerspectiveCamera(24, ART_WIDE / ART_HIGH, 1, 2000);
      // It climbs, its wheels are in, and its middle is in the middle: the nose is at 0.
      made.wheels.visible = false;
      made.group.rotation.set(0, 0, -0.1);
      made.group.position.set(-long / 2, long * 0.05, 0);
      camera.position.set(-long * 0.72, -long * 0.06, long * 1.06);
      camera.lookAt(-long * 0.05, long * 0.02, 0);
      this.renderer.setSize(ART_WIDE, ART_HIGH, false);
      this.renderer.setClearColor("#000000", 0);
      this.renderer.toneMappingExposure = 1.05;
      this.renderer.render(air, camera);
      const colours = SKIES[sky % SKIES.length]!;
      return canvasOf(ART_WIDE, ART_HIGH, (g) => {
        const next = scatter(sky * 31 + 9);
        const fall = g.createLinearGradient(0, 0, 0, ART_HIGH);
        colours.forEach((colour, at) => fall.addColorStop([0, 0.58, 0.92][at]!, colour));
        g.fillStyle = fall;
        g.fillRect(0, 0, ART_WIDE, ART_HIGH);
        clouds(g, next, 560, 130, 46, "255, 246, 236");
        g.drawImage(this.renderer.domElement, 0, 0);
        clouds(g, next, 700, 90, 34, "255, 250, 244");
        g.fillStyle = "#ffffff";
        g.shadowColor = "rgba(8, 24, 48, .45)"; g.shadowBlur = 18;
        let size = 92;
        do { g.font = `600 ${size}px system-ui, sans-serif`; size -= 4; } while (size > 30 && g.measureText(words).width > ART_WIDE - 150);
        g.textBaseline = "alphabetic";
        g.fillText(words, 74, 138);
        g.shadowBlur = 0;
        g.fillStyle = paint.tail;
        g.fillRect(0, ART_HIGH - 104, ART_WIDE, 104);
        g.fillStyle = paint.accent;
        g.fillRect(0, ART_HIGH - 112, ART_WIDE, 8);
        g.fillStyle = light(paint.tail) ? "#14202c" : "#ffffff";
        g.font = "700 56px system-ui, sans-serif";
        g.textBaseline = "middle";
        g.fillText(name.toUpperCase(), 74, ART_HIGH - 50, ART_WIDE - 150);
      });
    } finally { made.dispose(); }
  }

  /** A station: tiles, a lit frame on the wall, a polished floor. */
  private station(art: CanvasTexture, camera: PerspectiveCamera, empty: boolean): void {
    const next = scatter(5);
    const tiles = this.keep(textureOf(canvasOf(2048, 1024, (g) => {
      g.fillStyle = "#8f979b"; g.fillRect(0, 0, 2048, 1024);
      for (let y = 0; y < 1024; y += 64) for (let x = y % 128 ? -64 : 0; x < 2048; x += 128) { const tone = 212 + next() * 22; g.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 2})`; g.fillRect(x + 2, y + 2, 124, 60); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 3, y + 3, 122, 5); }
    })));
    const floor = this.keep(textureOf(canvasOf(1024, 1024, (g) => {
      g.fillStyle = "#5d6266"; g.fillRect(0, 0, 1024, 1024);
      for (let at = 0; at < 26000; at++) { const tone = 60 + next() * 110; g.fillStyle = `rgba(${tone}, ${tone}, ${tone + 5}, .5)`; g.fillRect(next() * 1024, next() * 1024, 1 + next() * 2, 1 + next() * 2); }
      g.strokeStyle = "rgba(30,33,36,.7)"; g.lineWidth = 2;
      for (let at = 0; at <= 1024; at += 128) { g.beginPath(); g.moveTo(at, 0); g.lineTo(at, 1024); g.moveTo(0, at); g.lineTo(1024, at); g.stroke(); }
    })));
    this.put(new PlaneGeometry(18, 4.6), this.keep(new MeshStandardMaterial({ map: tiles, roughness: 0.32 })), 0, 2.3, 0);
    const ground = this.put(new PlaneGeometry(18, 9), this.keep(new MeshStandardMaterial({ map: floor, roughness: 0.4, transparent: true, opacity: 0.84 })), 0, 0, 4.5);
    ground.rotation.x = -Math.PI / 2;
    const [steel, dark] = [this.stuff("#aeb4b8", 0.35, 0.6), this.stuff("#2c3338", 0.5)];
    this.box(18, 0.22, 0.05, dark, 0, 0.11, 0.03);
    const [wide, high, middle] = [4.5, 2.25, 1.85];
    this.box(wide + 0.22, high + 0.22, 0.12, steel, 0, middle, 0.06);
    this.lit(art, wide, high, 0, middle, 0.13, empty ? 0.8 : 1);
    this.mirrored(art, wide, high, 0, middle, 0.13, empty ? 0.4 : 0.85);
    // Another on each side, so that it is a whole row.
    for (const side of [-1, 1]) { this.box(wide + 0.22, high + 0.22, 0.12, steel, side * 5.6, middle, 0.06); this.lit(art, wide, high, side * 5.6, middle, 0.13, empty ? 0.8 : 0.95); this.mirrored(art, wide, high, side * 5.6, middle, 0.13, empty ? 0.35 : 0.7); }
    // A bench in front of it.
    for (const x of [1.15, 2.85]) for (const z of [1.1, 1.5]) this.put(rod(0.025, 0.44).clone(), steel, x, 0.22, z);
    for (const z of [1.08, 1.24, 1.4, 1.56]) this.box(2.1, 0.045, 0.13, this.stuff("#8a5f3b", 0.55), 2, 0.46, z);
    const lamp = this.keep(new MeshBasicMaterial({ color: "#fdfaf0" }));
    for (const x of [-6, -2, 2, 6]) this.box(3, 0.05, 0.16, lamp, x, 4.2, 1.5);
    this.scene.add(new AmbientLight("#dfe8ee", 0.75));
    for (const x of [-4.5, 0, 4.5]) { const shine = new PointLight("#fff4e0", 12, 12); shine.position.set(x, 3.9, 1.9); this.scene.add(shine); }
    camera.position.set(-1.1, 1.6, 5.2);
    camera.lookAt(0.05, 1.55, 0);
  }

  /** A square in the evening: a screen as high as three floors, houses with lit windows, a wet street. */
  private square(art: CanvasTexture, camera: PerspectiveCamera): void {
    const next = scatter(17);
    const house = (floors: number, across: number, wall: string): CanvasTexture => this.keep(textureOf(canvasOf(across * 48, floors * 56, (g) => {
      g.fillStyle = wall; g.fillRect(0, 0, across * 48, floors * 56);
      for (let y = 0; y < floors; y++) for (let x = 0; x < across; x++) {
        const on = next();
        g.fillStyle = on > 0.52 ? `rgba(255, ${196 + next() * 40}, ${120 + next() * 70}, ${0.45 + next() * 0.5})` : "#1a2431";
        g.fillRect(x * 48 + 9, y * 56 + 10, 30, 36);
        g.fillStyle = "rgba(10,14,20,.6)"; g.fillRect(x * 48 + 23, y * 56 + 10, 2, 36);
        if (on > 0.52 && next() > 0.5) { g.fillStyle = "rgba(60,40,30,.5)"; g.fillRect(x * 48 + 9, y * 56 + 10, 8, 36); }
      }
      g.fillStyle = "rgba(255,255,255,.07)"; for (let y = 0; y < floors; y++) g.fillRect(0, y * 56, across * 48, 4);
    })));
    const wallOf = (map: CanvasTexture): MeshStandardMaterial => this.keep(new MeshStandardMaterial({ map, emissiveMap: map, emissive: new Color("#ffffff"), emissiveIntensity: 0.85, roughness: 0.8 }));
    const sky = this.keep(textureOf(canvasOf(16, 512, (g) => { const fall = g.createLinearGradient(0, 0, 0, 512); fall.addColorStop(0, "#0c1630"); fall.addColorStop(0.6, "#33416e"); fall.addColorStop(1, "#b4798a"); g.fillStyle = fall; g.fillRect(0, 0, 16, 512); })));
    this.put(new PlaneGeometry(360, 150), this.keep(new MeshBasicMaterial({ map: sky, toneMapped: false })), 0, 62, -120);
    // The house with the screen, and the streets to both sides of it.
    this.box(38, 34, 16, wallOf(house(9, 12, "#4a4d57")), 0, 17, -8);
    for (const side of [-1, 1]) {
      for (let at = 0; at < 5; at++) { const high = 22 + next() * 26; this.box(15, high, 16, wallOf(house(Math.round(high / 3.6), 5, ["#55504f", "#3f4656", "#5a4c48"][at % 3]!)), side * (33 + (at % 2) * 2), high / 2, 12 - at * 18); }
      for (let at = 0; at < 4; at++) { const high = 40 + next() * 40; this.box(16, high, 12, wallOf(house(Math.round(high / 3.4), 6, "#2e3546")), side * (27 + at * 20), high / 2, -78 - next() * 20); }
    }
    const [wide, high, middle] = [30, 15, 15.5];
    this.box(wide + 1, high + 1, 1, this.stuff("#14181d", 0.4, 0.4), 0, middle, 0.5);
    this.lit(art, wide, high, 0, middle, 1.06, 1.08);
    this.mirrored(art, wide, high, 0, middle, 1.06, 0.6);
    // Shops under it, and their light on the ground.
    const shops = this.keep(textureOf(canvasOf(1024, 128, (g) => {
      g.fillStyle = "#1b1f26"; g.fillRect(0, 0, 1024, 128);
      for (let x = 8; x < 1024; x += 128) { const shine = g.createLinearGradient(0, 30, 0, 128); shine.addColorStop(0, ["#ffe3b0", "#e6f2ff", "#ffd29a", "#fff3da"][Math.floor(next() * 4)]!); shine.addColorStop(1, "#a9865c"); g.fillStyle = shine; g.fillRect(x, 32, 112, 96); g.fillStyle = "rgba(40,28,22,.55)"; for (let at = 0; at < 5; at++) g.fillRect(x + 8 + next() * 90, 74 + next() * 20, 6 + next() * 8, 54); }
    })));
    this.lit(shops, 37, 5.4, 0, 2.7, 0.06);
    this.mirrored(shops, 37, 5.4, 0, 2.7, 0.06, 0.8);
    const street = this.keep(textureOf(canvasOf(1024, 1024, (g) => {
      g.fillStyle = "#23272e"; g.fillRect(0, 0, 1024, 1024);
      for (let at = 0; at < 20000; at++) { const tone = 24 + next() * 50; g.fillStyle = `rgba(${tone}, ${tone + 2}, ${tone + 8}, .5)`; g.fillRect(next() * 1024, next() * 1024, 2, 2); }
      g.fillStyle = "rgba(226,228,230,.75)"; for (let x = 380; x < 660; x += 32) g.fillRect(x, 250, 17, 150);
    })));
    const ground = this.put(new PlaneGeometry(150, 90), this.keep(new MeshStandardMaterial({ map: street, roughness: 0.5, transparent: true, opacity: 0.74 })), 0, 0, 30);
    ground.rotation.x = -Math.PI / 2;
    // People who cross the square, small and dark before the light.
    const coat = this.stuff("#11151b", 0.9);
    for (let at = 0; at < 26; at++) {
      const [x, z, tall] = [(next() - 0.5) * 44, 4 + next() * 20, 1.58 + next() * 0.3];
      this.put(new CylinderGeometry(0.15, 0.24, tall * 0.5, 10), coat, x, tall * 0.62, z);
      for (const leg of [-0.1, 0.1]) { const step = this.put(new CylinderGeometry(0.075, 0.06, tall * 0.42, 8), coat, x + leg, tall * 0.2, z); step.rotation.x = leg * 2.4; step.rotation.z = leg; }
      this.put(new CylinderGeometry(0.1, 0.11, 0.25, 12), coat, x, tall * 0.94, z);
    }
    const lamp = this.keep(new MeshBasicMaterial({ color: "#ffe9c2" }));
    for (const x of [-22, 22]) for (const z of [6, 20]) { this.put(new CylinderGeometry(0.07, 0.11, 7, 10), coat, x, 3.5, z); this.box(0.5, 0.35, 0.5, lamp, x, 7.1, z); const shine = new PointLight("#ffd9a0", 130, 26); shine.position.set(x * 0.95, 6.8, z); this.scene.add(shine); }
    this.scene.add(new HemisphereLight("#6c7fb5", "#3a2f2c", 0.7));
    const glow = new PointLight("#cfe4ff", 620, 60);
    glow.position.set(0, 14, 12);
    this.scene.add(glow);
    camera.position.set(-13, 2.6, 36);
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.lookAt(0.5, 11.2, 0);
  }

  /** A cinema: the film on the screen, and its light on the rows of seats. */
  private cinema(art: CanvasTexture, camera: PerspectiveCamera): void {
    const [wide, high, middle] = [13, 6.5, 4.6];
    this.lit(art, wide, high, 0, middle, 0, 1.04);
    const [wall, cloth, floor] = [this.stuff("#241a1c", 0.95), this.stuff("#7c1f29", 0.85), this.stuff("#191416", 0.9)];
    this.box(20, 10, 0.3, this.stuff("#0c0b0d", 1), 0, 5, -0.3);
    for (const side of [-1, 1]) {
      this.box(0.3, 10, 26, wall, side * 9.4, 5, 12);
      for (let z = 2; z < 22; z += 3.2) { this.box(0.14, 6.4, 1.7, this.stuff("#3a2529", 0.95), side * 9.2, 4.6, z); const lamp = this.box(0.12, 0.34, 0.16, this.keep(new MeshBasicMaterial({ color: "#ffc98a" })), side * 9.05, 3.2, z + 1.6); lamp.castShadow = false; }
      // Folds of a curtain beside the screen.
      for (let at = 0; at < 9; at++) this.put(new CylinderGeometry(0.17, 0.17, 8.6, 14), cloth, side * (6.85 + at * 0.28), 4.6, 0.12 + (at % 2) * 0.1);
    }
    this.box(19, 0.3, 27, wall, 0, 9.6, 12);
    const ground = this.put(new PlaneGeometry(19, 27), floor, 0, 0, 12);
    ground.rotation.x = -Math.PI / 2;
    const rows = 7;
    const across = 17;
    const [back, arm] = [pad(0.56, 0.74, 0.16, 0.09), pad(0.09, 0.07, 0.5, 0.03)];
    const red = this.stuff("#8d2330", 0.8);
    const [backs, arms] = [new InstancedMesh(back, red, rows * across), new InstancedMesh(arm, this.stuff("#1d1719", 0.6), rows * across)];
    this.used.push(backs, arms);
    const spot = new Object3D();
    for (let row = 0; row < rows; row++) for (let at = 0; at < across; at++) {
      const [x, y, z] = [(at - (across - 1) / 2) * 0.72 + (row % 2) * 0.3, 0.55 + row * 0.2, 5 + row * 1.15];
      spot.position.set(x, y + 0.3, z); spot.rotation.set(0.14, 0, 0); spot.updateMatrix();
      backs.setMatrixAt(row * across + at, spot.matrix);
      spot.position.set(x + 0.36, y + 0.12, z - 0.2); spot.rotation.set(0, 0, 0); spot.updateMatrix();
      arms.setMatrixAt(row * across + at, spot.matrix);
    }
    this.scene.add(backs, arms, new AmbientLight("#7d6a70", 0.5));
    // People in some of the seats: their heads over the backs, before the light.
    const next = scatter(3);
    const hair = ["#1a1412", "#2b1d15", "#3a2a1d", "#15151a"].map((colour) => this.stuff(colour, 0.9));
    for (let row = 0; row < rows - 1; row++) for (let at = 0; at < across; at++) if (next() > 0.58) {
      const head = this.put(pad(0.19, 0.25, 0.21, 0.09).clone(), hair[Math.floor(next() * 4)]!, (at - (across - 1) / 2) * 0.72 + (row % 2) * 0.3, 1.33 + row * 0.2 + next() * 0.06, 4.9 + row * 1.15);
      head.rotation.y = (next() - 0.5) * 0.7;
    }
    const glow = new PointLight("#d7e7ff", 150, 40);
    glow.position.set(0, middle, 2.2);
    const from = new SpotLight("#fff4e6", 60, 40, 0.5, 0.9);
    from.position.set(0, 8.6, 20);
    from.target.position.copy(new Vector3(0, 2, 8));
    this.scene.add(glow, from, from.target);
    camera.position.set(-1.9, 3.5, 15.2);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 3.55, 0);
  }

  dispose(): void {
    for (const each of this.used) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
export const light = (colour: string): boolean => { const [r, g, b] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) as [number, number, number]; return r * 0.3 + g * 0.59 + b * 0.11 > 165; };

const MOST_KEPT = 24;
const taken = new Map<string, string>();
/** Takes the picture, or gives the one it has. */
export function advertPicture(shot: AdvertShot): string {
  const key = JSON.stringify(shot);
  const had = taken.get(key);
  if (had) return had;
  const studio = new Studio();
  try {
    const picture = studio.take(shot);
    taken.set(key, picture);
    if (taken.size > MOST_KEPT) taken.delete(taken.keys().next().value!);
    return picture;
  } finally { studio.dispose(); }
}
