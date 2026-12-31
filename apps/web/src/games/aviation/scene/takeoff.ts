import {
  ACESFilmicToneMapping, AmbientLight, BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene, SphereGeometry,
  Sprite, SpriteMaterial, Vector3, WebGLRenderer, type BufferGeometry, type Material, type Texture
} from "three";
import type { Performance } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { Aircraft } from "./aircraft";
import { dressed } from "./dress";

// The first flight: a new aircraft runs down the runway in the morning, lifts its nose
// and climbs away over the clouds. It lasts some seconds and then rests on its last picture.

/** Seconds: when the nose comes up, when it leaves the ground, when the wheels are in, and the end. */
const NOSE = 4.6;
const LIFT = 5.6;
const WHEELS = 8.4;
export const LASTS = 14;
const RUNWAY = 1500;

const smooth = (from: number, to: number, at: number): number => { const s = Math.min(1, Math.max(0, (at - from) / (to - from))); return s * s * (3 - 2 * s); };

function painted(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
/** The same scatter every time. */
function scatter(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

export class TakeOff {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.5, 6000);
  private readonly aircraft: Aircraft;
  /** Turns about the main wheels, as an aircraft does when it lifts its nose. */
  private readonly turning = new Group();
  private readonly sun = new DirectionalLight("#ffe2b8", 2.8);
  private readonly textures: Texture[] = [];
  private readonly watcher: ResizeObserver;
  private readonly host: HTMLElement;
  private readonly onEnd: () => void;
  private size = 40;
  private began = 0;
  private at = 0;
  private frame = 0;

  constructor(host: HTMLElement, onEnd: () => void) {
    this.host = host;
    this.onEnd = onEnd;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    host.prepend(this.renderer.domElement);
    this.aircraft = new Aircraft(this.renderer.capabilities.getMaxAnisotropy(), !small && this.renderer.capabilities.maxTextureSize >= 4096);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.turning.add(this.aircraft.group);
    this.scene.add(this.turning, this.sun, this.sun.target, new HemisphereLight("#cfe4ff", "#6d7a55", 0.9), new AmbientLight("#ffffff", 0.15));
    this.scene.fog = new Fog("#e9d3bd", 500, 3600);
    this.sky();
    this.ground();
    this.clouds();
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
  }

  private keep<T extends Texture>(texture: T): T { this.textures.push(texture); return texture; }

  private sky(): void {
    const map = this.keep(painted(16, 512, (g) => {
      const fade = g.createLinearGradient(0, 0, 0, 512);
      for (const [stop, colour] of [[0, "#2f6fb4"], [0.3, "#6fa7d8"], [0.44, "#bcd3e2"], [0.5, "#f3d9b8"], [0.53, "#e9d3bd"], [1, "#e9d3bd"]] as const) fade.addColorStop(stop, colour);
      g.fillStyle = fade;
      g.fillRect(0, 0, 16, 512);
    }));
    const dome = new Mesh(new SphereGeometry(4800, 32, 32), new MeshBasicMaterial({ map, side: BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -1;
    this.scene.add(dome);
    // The sky lights the aircraft and shows in its paint.
    const maker = new PMREMGenerator(this.renderer);
    const around = new Scene();
    const copy = new Mesh(new SphereGeometry(100, 32, 32), new MeshBasicMaterial({ map, side: BackSide }));
    around.add(copy);
    this.scene.environment = maker.fromScene(around, 0.02).texture;
    this.scene.environmentIntensity = 0.75;
    copy.geometry.dispose();
    copy.material.dispose();
    maker.dispose();
  }

  private boxes(items: readonly { at: readonly [number, number, number]; size: readonly [number, number, number] }[], material: MeshStandardMaterial | MeshBasicMaterial, round = false): void {
    const mesh = new InstancedMesh(round ? new SphereGeometry(0.5, 9, 7) : new BoxGeometry(1, 1, 1), material, items.length);
    const matrix = new Matrix4();
    items.forEach(({ at, size }, index) => mesh.setMatrixAt(index, matrix.makeScale(...size).setPosition(...at)));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** The runway lies along x; the aircraft flies towards smaller x. */
  private ground(): void {
    const random = scatter(11);
    const grass = this.keep(painted(512, 512, (g) => {
      g.fillStyle = "#76864f";
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2600; i += 1) {
        g.fillStyle = random() < 0.5 ? "rgba(255,240,190,0.05)" : "rgba(20,40,10,0.06)";
        g.fillRect(random() * 512, random() * 512, 4 + random() * 40, 2 + random() * 6);
      }
    }));
    grass.wrapS = grass.wrapT = RepeatWrapping;
    grass.repeat.set(90, 90);
    const flat = (width: number, depth: number, x: number, y: number, z: number, material: MeshStandardMaterial | MeshBasicMaterial): void => {
      const mesh = new Mesh(new PlaneGeometry(width, depth), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    flat(9000, 9000, 0, -0.12, 0, new MeshStandardMaterial({ map: grass, roughness: 1 }));
    flat(RUNWAY + 500, 56, -RUNWAY / 2 + 150, 0, 0, new MeshStandardMaterial({ color: "#4a4e54", roughness: 0.9 }));
    flat(RUNWAY + 500, 22, -RUNWAY / 2 + 150, -0.04, 95, new MeshStandardMaterial({ color: "#5b5f64", roughness: 0.9 }));
    const white = new MeshStandardMaterial({ color: "#eef0ee", roughness: 0.8 });
    const lines: { at: [number, number, number]; size: [number, number, number] }[] = [];
    for (let x = 100; x > -RUNWAY; x -= 50) lines.push({ at: [x, 0.02, 0], size: [28, 0.02, 0.9] });
    for (const side of [-1, 1]) lines.push({ at: [-RUNWAY / 2 + 150, 0.02, side * 25], size: [RUNWAY + 480, 0.02, 0.9] });
    this.boxes(lines, white);
    const lamps: typeof lines = [];
    for (let x = 200; x > -RUNWAY; x -= 30) for (const side of [-1, 1]) lamps.push({ at: [x, 0.35, side * 29], size: [0.5, 0.5, 0.5] });
    this.boxes(lamps, new MeshBasicMaterial({ color: new Color(3, 2.4, 1.3) }), true);
    // The airport, far behind the runway: halls, a tower and trees.
    const halls: typeof lines = [];
    const trees: typeof lines = [];
    for (let i = 0; i < 9; i += 1) halls.push({ at: [-i * 150 + 120, 9, -330 - random() * 60], size: [110, 14 + random() * 10, 50] });
    halls.push({ at: [-260, 24, -290], size: [9, 48, 9] }, { at: [-260, 51, -290], size: [17, 7, 17] });
    this.boxes(halls, new MeshStandardMaterial({ color: "#c3cbd1", roughness: 0.8 }));
    for (let i = 0; i < 420; i += 1) {
      const tall = 9 + random() * 13;
      const side = random() < 0.55 ? -1 : 1;
      trees.push({ at: [600 - random() * 3400, tall * 0.3, side * (side < 0 ? 440 + random() * 700 : 260 + random() * 900)], size: [12 + random() * 26, tall, 12 + random() * 20] });
    }
    this.boxes(trees, new MeshStandardMaterial({ color: "#4d5f3c", roughness: 1 }), true);
  }

  private clouds(): void {
    const random = scatter(5);
    const map = this.keep(painted(256, 128, (g) => {
      for (let i = 0; i < 34; i += 1) {
        const [x, y, size] = [50 + random() * 156, 62 + random() * 26, 14 + random() * 30];
        const puff = g.createRadialGradient(x, y, 0, x, y, size);
        puff.addColorStop(0, "rgba(255,252,246,0.4)");
        puff.addColorStop(1, "rgba(255,252,246,0)");
        g.fillStyle = puff;
        g.fillRect(0, 0, 256, 128);
      }
    }));
    for (let i = 0; i < 36; i += 1) {
      const cloud = new Sprite(new SpriteMaterial({ map, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
      const wide = 240 + random() * 460;
      cloud.scale.set(wide, wide * 0.42, 1);
      cloud.position.set(900 - random() * 4200, 230 + random() * 420, (random() < 0.7 ? -1 : 1) * (420 + random() * 1700));
      this.scene.add(cloud);
    }
  }

  show(design: Design, figures: Performance): void {
    const result = dressed(design, figures);
    this.aircraft.build(design, result);
    this.aircraft.finish();
    const { mainGearX, ground } = result.layout;
    this.aircraft.group.position.set(-mainGearX, -ground, 0);
    this.size = Math.max(design.length, design.span * 0.9);
    const reach = this.size * 0.8;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 8 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  /** From the start; `still` only shows it in the air. */
  play(still: boolean): void {
    cancelAnimationFrame(this.frame);
    this.at = still ? LASTS : 0;
    this.began = 0;
    this.resize();
    if (still) this.onEnd();
    else this.frame = requestAnimationFrame(this.step);
  }

  private readonly step = (now: number): void => {
    // A slow device sees all of it, only in larger steps.
    if (this.began) this.at = Math.min(LASTS, this.at + Math.min(0.1, (now - this.began) / 1000));
    this.began = now;
    this.draw();
    if (this.at < LASTS) this.frame = requestAnimationFrame(this.step);
    else this.onEnd();
  };

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    // On a phone held upright the orders lie over the lower half: the picture moves up.
    if (height > width) this.camera.setViewOffset(width, height, 0, height * 0.2, width, height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  private draw(): void {
    const { at, size } = this;
    const run = Math.min(at, NOSE + 2);
    // It speeds up on the ground, and then keeps its speed.
    const along = 7.5 * run * run + (at > run ? 15 * run * (at - run) : 0);
    const up = Math.max(0, at - LIFT);
    const high = up < 2.5 ? 2.6 * up * up : 16.25 + 13 * (up - 2.5);
    const pitch = 0.21 * smooth(NOSE, NOSE + 1.8, at) - 0.05 * smooth(10, LASTS, at);
    const bank = 0.2 * smooth(9.5, LASTS, at);
    this.turning.position.set(-along, high, 0);
    this.turning.rotation.set(bank, 0, -pitch, "YZX");
    this.aircraft.wheels.scale.y = 1 - smooth(LIFT + 1.2, WHEELS, at);
    this.aircraft.wheels.visible = at < WHEELS;

    // The camera waits ahead at the runway, lets it come by and follows it up.
    const wide = Math.max(1, 1.5 / this.camera.aspect);
    const passed = smooth(1.2, 7.5, at);
    const away = size * (1.35 + 0.35 * passed) * wide;
    const side = new Vector3(-0.85 + 1.15 * passed, 0.1 - 0.02 * passed, 0.75 + 0.25 * passed).normalize();
    const middle = new Vector3(-along - size * 0.04, high + size * 0.06, 0);
    this.camera.position.copy(middle).addScaledVector(side, away);
    this.camera.position.y = Math.max(1.8, this.camera.position.y - high * 0.12);
    this.camera.lookAt(middle.x, middle.y + size * 0.05, 0);
    this.sun.position.set(middle.x - size * 1.4, middle.y + size * 1.7, size * 1.8);
    this.sun.target.position.copy(middle);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.aircraft.dispose();
    this.scene.environment?.dispose();
    for (const texture of this.textures) texture.dispose();
    this.scene.traverse((item) => {
      if (item instanceof Mesh) { (item.geometry as BufferGeometry).dispose(); (item.material as Material).dispose(); }
      else if (item instanceof Sprite) item.material.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
