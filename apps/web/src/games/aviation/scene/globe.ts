import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Line, LineBasicMaterial,
  Mesh, MeshStandardMaterial, PerspectiveCamera, SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { GeometryCollection, Topology } from "topojson-specification";

export interface Pin { id: string; name: string; lat: number; lon: number; chosen?: boolean; tone?: "flown" | "fought" | "faint" }
/** A line from one place to another; a faint one is there, but doesn't ask to be looked at. */
export type Way = readonly [from: Pin, to: Pin, faint?: boolean];
export interface Look { lat: number; lon: number; away: number }

const rank = ({ chosen, tone }: Pin): number => (chosen ? 2 : tone === "flown" || tone === "fought" ? 1 : 0);
const RADIANS = Math.PI / 180;
/** x to the Atlantic, y to the north pole: as SphereGeometry lays out its picture. */
export function onGlobe(lat: number, lon: number, height = 1): Vector3 {
  const down = (90 - lat) * RADIANS;
  const round = (lon + 180) * RADIANS;
  return new Vector3(-height * Math.sin(down) * Math.cos(round), height * Math.cos(down), height * Math.sin(down) * Math.sin(round));
}

/** A ring without the jump from 180 to -180. One that goes right round the world
 *  (Antarctica) is closed under the pole. */
export function unrolled(ring: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  let shift = 0;
  ring.forEach(([lon, lat], index) => {
    if (index) {
      const step = lon - ring[index - 1]![0];
      if (step > 180) shift -= 360;
      else if (step < -180) shift += 360;
    }
    out.push([lon + shift, lat]);
  });
  const [first, last] = [out[0]!, out[out.length - 1]!];
  if (Math.abs(last[0] - first[0]) > 300) out.push([last[0], -90], [first[0], -90]);
  return out;
}

/** The world with pins on it. Draws only while something moves. */
export class Globe {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(38, 1, 0.01, 20);
  private readonly controls: OrbitControls;
  private readonly watcher: ResizeObserver;
  private readonly canvas = document.createElement("canvas");
  private readonly picture: CanvasTexture;
  private readonly sun = new DirectionalLight("#ffffff", 2.2);
  private readonly host: HTMLElement;
  private readonly onPick: (id: string) => void;
  private pins: { pin: Pin; at: Vector3; button: HTMLButtonElement }[] = [];
  private lines: Line[] = [];
  private look: Look = { lat: 30, lon: 20, away: 3.4 };
  private going = 0;
  private frame = 0;
  private gone = false;

  constructor(host: HTMLElement, onPick: (id: string) => void) {
    this.host = host;
    this.onPick = onPick;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.prepend(this.renderer.domElement);
    const wide = Math.min(4096, this.renderer.capabilities.maxTextureSize);
    this.canvas.width = wide;
    this.canvas.height = wide / 2;
    this.picture = new CanvasTexture(this.canvas);
    this.picture.colorSpace = SRGBColorSpace;
    this.picture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.paint(null);
    void this.addLand();

    const ground = new Mesh(new SphereGeometry(1, 128, 96), new MeshStandardMaterial({ map: this.picture, roughness: 0.85 }));
    const air = new Mesh(new SphereGeometry(1.06, 96, 64), new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { tint: { value: new Color("#35c9d6") } },
      vertexShader: "varying vec3 n; void main() { n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 n; uniform vec3 tint; void main() { gl_FragColor = vec4(tint, pow(clamp(-n.z * 2.2, 0.0, 1.0), 1.6) * 0.55); }"
    }));
    this.scene.add(ground, air, new HemisphereLight("#d9ecf5", "#3b5362", 1.5), this.camera);
    this.camera.add(this.sun, this.sun.target);
    this.sun.position.set(-1.4, 1.2, 0.6);
    this.sun.target.position.set(0, 0, -2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 4.5;
    this.controls.addEventListener("change", this.wake);
    this.controls.addEventListener("start", () => { this.going = 0; });
    this.place(this.look);
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
    this.resize();
  }

  private readonly wake = (): void => {
    if (!this.frame && !this.gone) this.frame = requestAnimationFrame(this.draw);
  };

  private async addLand(): Promise<void> {
    const [{ feature }, { default: world }] = await Promise.all([import("topojson-client"), import("world-atlas/land-50m.json")]);
    if (this.gone) return;
    const topology = world as unknown as Topology<{ land: GeometryCollection }>;
    const land = feature(topology, topology.objects.land);
    const rings = land.features.flatMap(({ geometry }) => geometry.type === "MultiPolygon" ? geometry.coordinates : geometry.type === "Polygon" ? [geometry.coordinates] : []);
    this.paint(rings as [number, number][][][]);
    this.picture.needsUpdate = true;
    this.wake();
  }

  /** Sea, a faint net of latitudes, and the land when it has arrived. */
  private paint(land: [number, number][][][] | null): void {
    const { width, height } = this.canvas;
    const pen = this.canvas.getContext("2d")!;
    const at = ([lon, lat]: [number, number]): [number, number] => [((lon + 180) / 360) * width, ((90 - lat) / 180) * height];
    pen.fillStyle = "#12354a";
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = "rgb(120 190 210 / 0.13)";
    pen.lineWidth = width / 3000;
    pen.beginPath();
    for (let lon = -180; lon <= 180; lon += 15) { pen.moveTo(...at([lon, 90])); pen.lineTo(...at([lon, -90])); }
    for (let lat = -75; lat <= 75; lat += 15) { pen.moveTo(...at([-180, lat])); pen.lineTo(...at([180, lat])); }
    pen.stroke();
    if (!land) return;
    pen.fillStyle = "#5f8f78";
    pen.strokeStyle = "#a9d6bd";
    pen.lineWidth = width / 3400;
    pen.lineJoin = "round";
    pen.beginPath();
    for (const shape of land) for (const ring of shape) {
      const whole = unrolled(ring);
      // A shore across the date line is drawn once on each edge of the picture.
      for (const shift of [-360, 0, 360]) {
        whole.forEach(([lon, lat], index) => { if (index) pen.lineTo(...at([lon + shift, lat])); else pen.moveTo(...at([lon + shift, lat])); });
        pen.closePath();
      }
    }
    pen.fill("evenodd");
    pen.stroke();
  }

  private place({ lat, lon, away }: Look): void {
    this.look = { lat, lon, away };
    this.camera.position.copy(onGlobe(lat, lon, away));
    this.controls.update();
    this.wake();
  }

  /** Flies the view to a place. */
  goTo(to: Look): void {
    const now = this.camera.position;
    const away = now.length();
    const from: Look = { lat: 90 - Math.acos(now.y / away) / RADIANS, lon: Math.atan2(now.z, -now.x) / RADIANS - 180, away };
    let turn = (((to.lon - from.lon) % 360) + 540) % 360 - 180;
    if (turn < -180) turn += 360;
    // A tall, narrow window shows less of the world's width.
    const end = this.camera.aspect < 1 ? 1 + (to.away - 1) * Math.min(1.8, 1 / this.camera.aspect) : to.away;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { this.place({ ...to, away: end }); return; }
    const start = performance.now();
    const going = this.going = start || 1;
    const step = (time: number): void => {
      if (this.gone || this.going !== going) return;
      const part = Math.min(1, Math.max(0, (time - start) / 1100));
      const ease = part * part * (3 - 2 * part);
      const mix = (one: number, two: number): number => one + (two - one) * ease;
      this.place({ lat: mix(from.lat, to.lat), lon: from.lon + turn * ease, away: mix(from.away, end) });
      if (part < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  setPins(pins: Pin[]): void {
    for (const { button } of this.pins) button.remove();
    this.pins = pins.map((pin) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `pin${pin.chosen ? " chosen" : ""}${pin.tone ? ` ${pin.tone}` : ""}`;
      button.title = pin.name;
      button.append(document.createElement("i"), Object.assign(document.createElement("span"), { textContent: pin.name }));
      button.addEventListener("click", () => this.onPick(pin.id));
      // The same choices are in the list beside the globe.
      button.tabIndex = -1;
      this.host.append(button);
      return { pin, at: onGlobe(pin.lat, pin.lon, 1.002), button };
    });
    this.wake();
  }

  /** Flight lines, each from one place to another. */
  setLines(lines: readonly Way[]): void {
    for (const line of this.lines) { line.removeFromParent(); line.geometry.dispose(); (line.material as LineBasicMaterial).dispose(); }
    this.lines = lines.map(([from, end, faint]) => {
      const one = onGlobe(from.lat, from.lon);
      const two = onGlobe(end.lat, end.lon);
      const angle = one.angleTo(two);
      const points: number[] = [];
      for (let step = 0; step <= 48; step += 1) {
        const part = step / 48;
        const point = one.clone().multiplyScalar(Math.sin((1 - part) * angle)).addScaledVector(two, Math.sin(part * angle)).normalize();
        points.push(...point.multiplyScalar(1.003 + Math.sin(part * Math.PI) * angle * 0.12).toArray());
      }
      const line = new Line(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3)), new LineBasicMaterial({ color: "#ffd27a", transparent: true, opacity: faint ? 0.1 : 0.85 }));
      this.scene.add(line);
      return line;
    });
    this.wake();
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  private readonly draw = (): void => {
    this.frame = 0;
    this.controls.update();
    // Close to the ground a small push of the hand should turn it less.
    this.controls.rotateSpeed = Math.min(1, (this.camera.position.length() - 1) * 0.6);
    this.renderer.render(this.scene, this.camera);
    this.placePins();
  };

  private placePins(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    const eye = this.camera.position;
    const shown = this.pins.flatMap((each) => {
      // In front of the horizon: the ground there faces the eye.
      each.button.hidden = each.at.dot(eye) <= 1.01;
      if (each.button.hidden) return [];
      const spot = each.at.clone().project(this.camera);
      const x = (spot.x * 0.5 + 0.5) * width;
      const y = (0.5 - spot.y * 0.5) * height;
      each.button.style.transform = `translate(${x}px, ${y}px)`;
      return [{ ...each, x, y }];
    }).sort((one, two) => rank(two.pin) - rank(one.pin));
    // A name shows where it covers no other name and no other pin.
    const taken: { pin: Pin; box: [number, number, number, number] }[] = shown.filter(({ pin }) => pin.tone !== "faint").map(({ pin, x, y }) => ({ pin, box: [x - 9, y - 9, x + 9, y + 9] }));
    for (const { pin, button, x, y } of shown) {
      const box: [number, number, number, number] = [x + 10, y - 12, x + pin.name.length * 8 + 30, y + 12];
      const clash = !pin.chosen && (pin.tone === "faint" || taken.some(({ pin: other, box: [left, top, right, bottom] }) => other !== pin && box[0] < right && box[2] > left && box[1] < bottom && box[3] > top));
      button.classList.toggle("quiet", clash);
      if (!clash) taken.push({ pin, box });
    }
  }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.controls.dispose();
    this.setLines([]);
    this.setPins([]);
    cancelAnimationFrame(this.frame);
    this.picture.dispose();
    this.scene.traverse((item) => { if (item instanceof Mesh) { item.geometry.dispose(); item.material.dispose(); } });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
