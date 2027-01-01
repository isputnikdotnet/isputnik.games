import { ACESFilmicToneMapping, Box3, DirectionalLight, Group, HemisphereLight, Mesh, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { SeatId } from "@isputnik/games-engine/aviation/airline/seats";
import { dye, materials, type Stuff } from "./cabin-parts";
import { seatModel } from "./seats";
import type { Trim } from "./trim";

// One seat on a dark stage: as a still picture with nothing behind it, or to be turned around by hand.

const ANGLE = 24;
const FROM = new Vector3(-0.74, 0.3, -1).normalize();
/** A room is seen more from its open front. */
const ROOM = new Vector3(-0.42, 0.34, -1).normalize();
const fromOf = (id: SeatId | null): Vector3 => (id === "suite" || id === "first" ? ROOM : FROM);

class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(ANGLE, 1, 0.1, 30);
  protected readonly key = new DirectionalLight("#fff4e6", 2.5);
  protected readonly rim = new DirectionalLight("#bcd6ff", 1.9);
  protected stuff: Stuff | null = null;
  protected model = new Group();
  protected id: SeatId | null = null;
  protected readonly middle = new Vector3();
  protected away = 4;

  constructor(live: boolean) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !live });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    maker.dispose();
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(live ? 2048 : 1024);
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.008;
    this.key.shadow.radius = 4;
    Object.assign(this.key.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 12 });
    this.rim.position.set(1.6, 2.2, 2.6);
    const floor = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.55 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor, this.key, this.key.target, this.rim, new HemisphereLight("#dfeaf5", "#2c343c", 0.3), this.model);
  }
  /** Another seat, or other colours on the same one. */
  show(id: SeatId, trim: Trim): boolean {
    if (this.stuff) dye(this.stuff, trim); else this.stuff = materials(trim);
    if (this.id === id) return false;
    this.scene.remove(this.model);
    this.model = seatModel(this.stuff, id);
    this.scene.add(this.model);
    this.id = id;
    const box = new Box3().setFromObject(this.model);
    box.getCenter(this.middle);
    this.key.target.position.copy(this.middle);
    this.key.position.copy(this.middle).add(new Vector3(-2.4, 4.4, -3.4));
    return true;
  }
  /** Steps back until every corner of the seat is in the picture. */
  protected frame(room: number): void {
    const box = new Box3().setFromObject(this.model);
    const tall = Math.tan((ANGLE * Math.PI) / 360);
    const from = fromOf(this.id);
    const right = new Vector3().crossVectors(from, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(right, from).normalize();
    this.away = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const at = new Vector3(x, y, z).sub(this.middle);
      this.away = Math.max(this.away, at.dot(from) + Math.max(Math.abs(at.dot(up)) / tall, Math.abs(at.dot(right)) / (tall * this.camera.aspect)));
    }
    this.away *= room;
    this.camera.position.copy(this.middle).addScaledVector(from, this.away);
    this.camera.lookAt(this.middle);
    this.camera.updateProjectionMatrix();
  }
  dispose(): void {
    this.scene.environment?.dispose();
    if (this.stuff) for (const each of Object.values(this.stuff)) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

// Higher than wide, as most seats are.
const WIDE = 440;
const HIGH = 570;
const TAKES = 14;
/** Takes still pictures: many with the light moved a little, laid over each other. */
export class SeatCamera extends Stage {
  private readonly sheet = document.createElement("canvas");
  constructor() {
    super(false);
    this.renderer.setSize(WIDE, HIGH, false);
    this.camera.aspect = WIDE / HIGH;
    this.sheet.width = WIDE;
    this.sheet.height = HIGH;
  }
  take(id: SeatId, trim: Trim): string {
    this.show(id, trim);
    this.frame(0.97);
    const gl = this.renderer.getContext();
    const total = new Float32Array(WIDE * HIGH * 4);
    const one = new Uint8Array(WIDE * HIGH * 4);
    for (let at = 0; at < TAKES; at++) {
      const turn = at * 2.399963;
      const wide = Math.sqrt((at + 0.5) / TAKES) * 2.6;
      this.key.position.copy(this.middle).add(new Vector3(-1.5 + Math.cos(turn) * wide, 4.4, -2 + Math.sin(turn) * wide));
      this.camera.setViewOffset(WIDE, HIGH, ((at * 0.7549) % 1) - 0.5, ((at * 0.5698) % 1) - 0.5, WIDE, HIGH);
      this.renderer.render(this.scene, this.camera);
      gl.readPixels(0, 0, WIDE, HIGH, gl.RGBA, gl.UNSIGNED_BYTE, one);
      for (let spot = 0; spot < one.length; spot++) total[spot]! += one[spot]!;
    }
    this.camera.clearViewOffset();
    const pen = this.sheet.getContext("2d")!;
    const out = pen.createImageData(WIDE, HIGH);
    // The colours come multiplied by how solid they are, and the rows from the bottom up.
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const from = ((HIGH - 1 - y) * WIDE + x) * 4;
      const to = (y * WIDE + x) * 4;
      const solid = total[from + 3]!;
      if (solid) for (let part = 0; part < 3; part++) out.data[to + part] = Math.min(255, (total[from + part]! / solid) * 255);
      out.data[to + 3] = solid / TAKES;
    }
    pen.putImageData(out, 0, 0);
    return this.sheet.toDataURL("image/webp", 0.92);
  }
}

/** A seat that can be turned by hand. It draws only when something changes. */
export class SeatTurner extends Stage {
  private readonly controls: OrbitControls;
  private readonly watcher: ResizeObserver;
  private readonly host: HTMLElement;
  private due = 0;
  private moved = false;
  constructor(host: HTMLElement) {
    super(true);
    this.host = host;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    host.append(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableZoom: false, minPolarAngle: 0.5, maxPolarAngle: 1.52, rotateSpeed: 0.8 });
    this.renderer.domElement.style.touchAction = "pan-y";
    this.controls.addEventListener("change", () => this.ask());
    this.controls.addEventListener("start", () => { this.moved = true; });
    this.watcher = new ResizeObserver(() => this.fit());
    this.watcher.observe(host);
  }
  set(id: SeatId, trim: Trim): void { if (this.show(id, trim)) { this.moved = false; this.fit(); } this.ask(); }
  turn(by: number): void {
    this.moved = true;
    const from = this.camera.position.clone().sub(this.middle).applyAxisAngle(new Vector3(0, 1, 0), by);
    this.camera.position.copy(this.middle).add(from);
    this.controls.update();
    this.ask();
  }
  reset(): void { this.moved = false; this.fit(); }
  private fit(): void {
    const [wide, high] = [this.host.clientWidth, this.host.clientHeight];
    if (!wide || !high) return;
    this.renderer.setSize(wide, high);
    this.camera.aspect = wide / high;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(this.middle);
    // Turned around, a room is wider than from the front: it keeps some space.
    if (!this.moved) this.frame(1.04);
    this.controls.update();
    this.ask();
  }
  private ask(): void { if (!this.due) this.due = requestAnimationFrame(() => { this.due = 0; this.renderer.render(this.scene, this.camera); }); }
  override dispose(): void {
    cancelAnimationFrame(this.due);
    this.watcher.disconnect();
    this.controls.dispose();
    this.renderer.domElement.remove();
    super.dispose();
  }
}
