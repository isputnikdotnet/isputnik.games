import {
  ACESFilmicToneMapping, AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, GridHelper, Group,
  HalfFloatType, LineBasicMaterial, LineSegments, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera,
  PCFShadowMap, PMREMGenerator, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget, WebGLRenderer, type Material
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bodyWidth, sectionAt } from "@isputnik/games-engine/aviation/design/layout";
import type { Performance } from "@isputnik/games-engine/aviation/design/performance";
import type { Piece } from "@isputnik/games-engine/aviation/design/pieces";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { Aircraft, finBase } from "./aircraft";
import { dressed } from "./dress";
import { HANGAR, Hangar } from "./hangar";
import { fixed, unit } from "../words";

export type View = "perspective" | "top" | "side" | "front";
/** What the camera comes close to. */
export type Focus = Piece | "cabin";
export type FlatView = Exclude<View, "perspective">;

const DRAWING = new Color("#0e1b26");
const FLAT_DIRECTION: Record<FlatView, Vector3> = { top: new Vector3(0, 1, 0), side: new Vector3(0, 0, 1), front: new Vector3(-1, 0, 0) };

interface Measure { text: string; from: Vector3; to: Vector3; across: Vector3 }

/** Draws the aircraft in its hangar. It only draws when something changed, so a
 *  still picture costs the device nothing. */
export class Viewer {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly world = new Group();
  private readonly hangar = new Hangar();
  private readonly aircraft: Aircraft;
  private readonly sun = new DirectionalLight("#fff4e4", 2.1);
  private readonly fill = new AmbientLight("#a9c2d8", 0.35);
  private readonly grid = new GridHelper(400, 80, "#2a4a5c", "#17303e");
  private readonly perspective = new PerspectiveCamera(34, 1, 0.5, 400);
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0.1, 600);
  private readonly controls: OrbitControls;
  private readonly flatControls: OrbitControls;
  private readonly mirror = new WebGLRenderTarget(2, 2, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, samples: 0 });
  private readonly lines = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: "#e8f3f8", transparent: true }));
  private readonly labels: HTMLSpanElement[] = [];
  private readonly watcher: ResizeObserver;
  private readonly host: HTMLElement;
  private view: View = "perspective";
  private measuring = true;
  private measures: Measure[] = [];
  private design: Design | null = null;
  private result: Performance | null = null;
  private strip: Partial<Record<FlatView, HTMLCanvasElement>> = {};
  private stripDue = false;
  private frame = 0;
  private settling = 0;
  private placed = false;
  /** For the experiment: how long the last drawn frames took, ms. */
  readonly spent: number[] = [];

  constructor(host: HTMLElement) {
    this.host = host;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    host.prepend(this.renderer.domElement);
    this.aircraft = new Aircraft(this.renderer.capabilities.getMaxAnisotropy(), !small && this.renderer.capabilities.maxTextureSize >= 4096);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.world.add(this.hangar.walls, this.aircraft.group);
    this.lines.renderOrder = 10;
    this.lines.frustumCulled = false;
    this.grid.visible = false;
    this.scene.add(this.world, this.hangar.floor, this.sun, this.sun.target, this.fill, this.grid, this.lines);

    // The hangar's own lamps and windows light the aircraft and show in its paint.
    const maker = new PMREMGenerator(this.renderer);
    const lamps = new Scene();
    lamps.add(new AmbientLight("#ffffff", 1.6), this.hangar.walls);
    lamps.position.y = -4;
    this.scene.environment = maker.fromScene(lamps, 0.01, 0.5, 300).texture;
    this.scene.environmentIntensity = 0.95;
    maker.dispose();
    this.world.add(this.hangar.walls);

    this.controls = new OrbitControls(this.perspective, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.maxPolarAngle = Math.PI * 0.497;
    this.flatControls = new OrbitControls(this.flat, this.renderer.domElement);
    this.flatControls.enableRotate = false;
    this.flatControls.enabled = false;
    this.flatControls.mouseButtons.LEFT = 2;
    this.flatControls.touches.ONE = 1;
    this.controls.addEventListener("change", this.wake);
    this.flatControls.addEventListener("change", this.wake);

    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
    this.resize();
  }

  private readonly wake = (): void => {
    if (!this.frame) this.frame = requestAnimationFrame(this.draw);
  };

  private readonly settle = (): void => {
    if (!this.aircraft.finish()) return;
    this.stripDue = true;
    this.wake();
  };

  private get camera(): PerspectiveCamera | OrthographicCamera {
    return this.view === "perspective" ? this.perspective : this.flat;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.perspective.aspect = width / height;
    this.perspective.updateProjectionMatrix();
    const pixels = this.renderer.getPixelRatio();
    this.mirror.setSize(Math.ceil((width * pixels) / 2), Math.ceil((height * pixels) / 2));
    this.hangar.mirror.uScreen.value.set(width * pixels, height * pixels);
    if (this.view !== "perspective") this.frameFlat(this.flat, this.view, width / height);
    if (!this.placed && this.design) this.reset();
    this.wake();
  }

  setStrip(strip: Partial<Record<FlatView, HTMLCanvasElement>>): void {
    this.strip = strip;
    this.stripDue = true;
    this.wake();
  }

  update(design: Design, figures: Performance): void {
    const result = dressed(design, figures);
    this.design = design;
    this.result = result;
    this.aircraft.build(design, result);
    clearTimeout(this.settling);
    if (this.placed) this.settling = window.setTimeout(this.settle, 180);
    else this.aircraft.finish();
    // Standing on the floor, its middle in the middle of the hangar.
    this.aircraft.group.position.set(-design.length / 2, -result.layout.ground, 0);
    const reach = Math.max(design.length, design.span) * 0.62;
    this.sun.position.set(-reach * 0.35, reach * 1.9, reach * 0.55);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    this.controls.minDistance = (design.body === "blended" ? bodyWidth(design) * 0.75 : design.diameter * 1.4);
    this.controls.maxDistance = Math.min(HANGAR.wide * 0.66, Math.max(design.length, design.span) * 1.5);
    this.measure();
    this.stripDue = true;
    if (!this.placed) this.reset();
    this.wake();
  }

  /** Puts the camera back where the whole aircraft shows. */
  reset(): void {
    if (!this.design || !this.result || !this.host.clientWidth) return;
    this.placed = true;
    const { length, span } = this.design;
    if (this.view === "perspective") {
      const big = Math.max(length, span * 0.95);
      const narrow = Math.max(1, 1.55 / this.perspective.aspect);
      const away = Math.min(big * 1.16 * narrow, this.controls.maxDistance);
      const middle = -this.result.layout.ground;
      this.controls.target.set(-length * 0.05, middle * 1.2, 0);
      this.perspective.position.copy(this.controls.target).add(new Vector3(-0.75, 0.085, 0.66).normalize().multiplyScalar(away));
      this.controls.update();
    } else {
      this.frameFlat(this.flat, this.view, this.host.clientWidth / this.host.clientHeight);
    }
    this.wake();
  }

  /** Comes close to one part and lights it up, or shows all of the aircraft again. */
  focus(on: Focus | null): void {
    const { design, result } = this;
    this.aircraft.light(on === "cabin" ? null : on);
    if (!on || !design || !result || this.view !== "perspective") return this.reset();
    const { layout } = result;
    const wide = Math.max(1, 1.5 / this.perspective.aspect);
    const { diameter, length, span } = design;
    const engine = layout.engines.find(({ z }) => z > 0) ?? layout.engines[0]!;
    // Where to look, from which side, and from how far.
    const [at, from, away]: [[number, number, number], [number, number, number], number] = {
      body: [[length * 0.42, 0, 0], [-0.6, 0.12, 0.8], length * 0.8] as const,
      wings: [[layout.wingX + layout.rootChord * 0.5, 0, span * 0.2], [-0.62, 0.42, 0.66], span * 0.62] as const,
      engines: [[engine.x + layout.nacelleLength * 0.4, engine.y, engine.z], [-0.78, 0.08, 0.6], Math.max(layout.nacelleLength * 3.1, diameter * 2)] as const,
      cockpit: [[diameter * 0.75, 0, 0], [-0.62, 0.1, 0.78], diameter * 3.1] as const,
      gear: [[layout.mainGearX, -layout.ground * -0.72, layout.mainGearZ], [-0.8, 0.02, 0.6], diameter * 3.4] as const,
      cabin: [[layout.noseLength + diameter * 1.3, diameter * 0.1, diameter * 0.4], [-0.22, 0.06, 0.97], diameter * 2.5] as const
    }[on] as never;
    this.placed = true;
    this.controls.target.set(at[0] - length / 2, at[1] - layout.ground, at[2]);
    this.perspective.position.copy(this.controls.target).add(new Vector3(...from).normalize().multiplyScalar(Math.min(this.controls.maxDistance, away * wide)));
    this.perspective.position.y = Math.max(0.6, this.perspective.position.y);
    this.controls.update();
    this.wake();
  }

  setView(view: View): void {
    if (view === this.view) return;
    this.view = view;
    this.controls.enabled = view === "perspective";
    this.flatControls.enabled = view !== "perspective";
    if (view !== "perspective") this.reset();
    this.measure();
    this.wake();
  }

  setMeasuring(on: boolean): void {
    this.measuring = on;
    this.measure();
    this.wake();
  }

  zoom(factor: number): void {
    if (this.view === "perspective") {
      const from = this.controls.target;
      const away = this.perspective.position.clone().sub(from);
      away.setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, away.length() / factor)));
      this.perspective.position.copy(from).add(away);
      this.controls.update();
    } else {
      this.flat.zoom = Math.min(12, Math.max(0.5, this.flat.zoom * factor));
      this.flat.updateProjectionMatrix();
    }
    this.wake();
  }

  private height(): number {
    const { design, result } = this;
    if (!design || !result) return 1;
    return finBase(design, result.layout).y + result.layout.finHeight - result.layout.ground;
  }

  private frameFlat(camera: OrthographicCamera, view: FlatView, aspect: number, margin = 1.22): void {
    const { design } = this;
    if (!design) return;
    const tall = this.height();
    const [across, up] = view === "top" ? [design.length, design.span] : view === "side" ? [design.length, tall] : [design.span, tall];
    const half = Math.max((up * margin) / 2, (across * margin) / 2 / aspect);
    Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half, zoom: 1 });
    const middle = new Vector3(0, view === "top" ? 0 : tall / 2, 0);
    camera.up.set(0, view === "top" ? 0 : 1, view === "top" ? -1 : 0);
    camera.position.copy(middle).addScaledVector(FLAT_DIRECTION[view], 200);
    camera.lookAt(middle);
    camera.updateProjectionMatrix();
    if (camera === this.flat) {
      this.flatControls.target.copy(middle);
      this.flatControls.update();
    }
  }

  private measure(): void {
    const { design, result, view } = this;
    this.measures = [];
    if (this.measuring && design && result) {
      const { length: L, span } = design;
      const blended = design.body === "blended";
      const middle = sectionAt(design, result.layout, L * 0.4);
      const diameter = middle.top - middle.bottom;
      const nose = -L / 2;
      const tail = L / 2;
      const centre = -result.layout.ground + (middle.top + middle.bottom) / 2;
      const round = blended ? "" : "⌀ ";
      const tall = this.height();
      const add = (text: string, from: [number, number, number], to: [number, number, number], across: [number, number, number]): void => {
        this.measures.push({ text, from: new Vector3(...from), to: new Vector3(...to), across: new Vector3(...across) });
      };
      const metres = (value: number): string => unit("m", fixed(value, 1));
      if (view === "perspective") {
        const beside = Math.min(span * 0.3, 12) + diameter;
        add(metres(L), [nose, 0.05, beside], [tail, 0.05, beside], [0, 0, 1]);
        add(metres(span), [tail + 3, 0.05, -span / 2], [tail + 3, 0.05, span / 2], [1, 0, 0]);
        add(`${round}${metres(diameter)}`, [nose - 1, centre - diameter / 2, 0], [nose - 1, centre + diameter / 2, 0], [1, 0, 0]);
      } else if (view === "top") {
        add(metres(L), [nose, 40, span / 2 + 2], [tail, 40, span / 2 + 2], [0, 0, 1]);
        add(metres(span), [tail + 2, 40, -span / 2], [tail + 2, 40, span / 2], [1, 0, 0]);
      } else if (view === "side") {
        add(metres(L), [nose, -1.6, 50], [tail, -1.6, 50], [0, 1, 0]);
        add(metres(tall), [tail + 2, 0, 50], [tail + 2, tall, 50], [1, 0, 0]);
        add(`${round}${metres(diameter)}`, [nose - 1.5, centre - diameter / 2, 50], [nose - 1.5, centre + diameter / 2, 50], [1, 0, 0]);
      } else {
        add(metres(span), [-60, -1.6, -span / 2], [-60, -1.6, span / 2], [0, 1, 0]);
        add(metres(tall), [-60, 0, span / 2 + 2], [-60, tall, span / 2 + 2], [0, 0, 1]);
      }
    }
    const points: number[] = [];
    const line = (a: Vector3, b: Vector3): void => { points.push(...a.toArray(), ...b.toArray()); };
    for (const { from, to, across } of this.measures) {
      const along = to.clone().sub(from).normalize();
      const size = Math.min(0.9, from.distanceTo(to) * 0.12);
      line(from, to);
      for (const [end, way] of [[from, 1], [to, -1]] as const) {
        line(end.clone().addScaledVector(across, size * 1.3), end.clone().addScaledVector(across, -size * 1.3));
        for (const side of [-1, 1]) line(end, end.clone().addScaledVector(along, way * size).addScaledVector(across, side * size * 0.35));
      }
    }
    this.lines.geometry.dispose();
    this.lines.geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
    while (this.labels.length < this.measures.length) {
      const label = document.createElement("span");
      label.className = "measure";
      this.host.append(label);
      this.labels.push(label);
    }
    this.labels.forEach((label, index) => {
      const measure = this.measures[index];
      label.hidden = !measure;
      if (measure) label.textContent = measure.text;
    });
  }

  private label(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    this.measures.forEach(({ from, to }, index) => {
      const at = from.clone().add(to).multiplyScalar(0.5).project(this.camera);
      const label = this.labels[index]!;
      label.style.transform = `translate(-50%, -50%) translate(${((at.x + 1) / 2) * width}px, ${((1 - at.y) / 2) * height}px)`;
      label.style.opacity = at.z < 1 ? "1" : "0";
    });
  }

  /** On paper (the flat views) there is no hangar, only the drawing's ground. */
  private stage(paper: boolean, grid: boolean): void {
    this.hangar.walls.visible = !paper;
    this.hangar.floor.visible = !paper;
    this.grid.visible = grid;
    this.scene.background = paper ? DRAWING : null;
    this.fill.intensity = paper ? 0.9 : 0.8;
  }

  private readonly draw = (): void => {
    this.frame = 0;
    if (!this.design) return;
    const began = performance.now();
    // Damping keeps the camera gliding: each move asks for the next frame.
    if (this.view === "perspective") this.controls.update();
    else this.flatControls.update();
    if (this.stripDue) this.drawStrip();

    const hall = this.view === "perspective";
    this.stage(!hall, false);
    const { mirror } = this.hangar;
    if (hall) {
      // The floor's reflection: the same world, upside down, seen by the same camera.
      this.world.scale.y = -1;
      this.hangar.floor.visible = false;
      this.lines.visible = false;
      this.renderer.setRenderTarget(this.mirror);
      this.renderer.render(this.scene, this.perspective);
      this.renderer.setRenderTarget(null);
      this.world.scale.y = 1;
      this.hangar.floor.visible = true;
      this.lines.visible = true;
      mirror.tMirror.value = this.mirror.texture;
      mirror.uMirror.value = 1;
    }
    this.renderer.render(this.scene, this.camera);
    this.label();
    this.spent.push(performance.now() - began);
    if (this.spent.length > 120) this.spent.shift();
  };

  /** The small drawings under the main picture, drawn by the same renderer and copied out. */
  private drawStrip(): void {
    this.stripDue = false;
    const entries = Object.entries(this.strip) as [FlatView, HTMLCanvasElement | undefined][];
    const canvas = this.renderer.domElement;
    const pixels = this.renderer.getPixelRatio();
    this.stage(true, false);
    this.lines.visible = false;
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 600);
    for (const [view, target] of entries) {
      if (!target?.clientWidth) continue;
      const width = Math.min(target.clientWidth, this.host.clientWidth);
      const height = Math.min(target.clientHeight, this.host.clientHeight);
      this.frameFlat(camera, view, width / height, 1.16);
      this.renderer.setViewport(0, 0, width, height);
      this.renderer.setScissor(0, 0, width, height);
      this.renderer.setScissorTest(true);
      this.renderer.render(this.scene, camera);
      target.width = Math.round(width * pixels);
      target.height = Math.round(height * pixels);
      target.getContext("2d")!.drawImage(canvas, 0, canvas.height - target.height, target.width, target.height, 0, 0, target.width, target.height);
    }
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.host.clientWidth, this.host.clientHeight);
    this.lines.visible = true;
  }

  /** Triangles in the last picture: what the experiment reports. */
  get triangles(): number {
    return this.renderer.info.render.triangles;
  }

  /** Draws `count` frames flat out, waiting for the graphics chip each time. */
  benchmark(count = 60): number {
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    const began = performance.now();
    for (let i = 0; i < count; i += 1) {
      this.controls.target.x += 0;
      cancelAnimationFrame(this.frame);
      this.draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    }
    return (performance.now() - began) / count;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.settling);
    this.watcher.disconnect();
    this.controls.dispose();
    this.flatControls.dispose();
    this.aircraft.dispose();
    this.mirror.dispose();
    this.scene.environment?.dispose();
    this.scene.traverse((item) => {
      if (item instanceof Mesh) {
        (item.geometry as BufferGeometry).dispose();
        (item.material as Material).dispose();
      }
    });
    for (const label of this.labels) label.remove();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
