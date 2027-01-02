import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PCFShadowMap,
  PMREMGenerator, PerspectiveCamera, PlaneGeometry, PointLight, RepeatWrapping, Scene, TorusGeometry, Vector3, WebGLRenderer, type BufferGeometry, type CanvasTexture, type Material
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { SchoolKind } from "@isputnik/games-engine/aviation/airline/staff";
import { evaluate } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";
import { canvasOf, light, scatter, textureOf } from "./advert";
import { Aircraft } from "./aircraft";
import { economySeat, hull, materials, pad } from "./cabin-parts";
import { dressed } from "./dress";
import { Hangar } from "./hangar";
import type { Trim } from "./trim";

// Pictures of the airline's schools: where pilots, flight attendants and mechanics learn, and
// the better things they can learn with. Everything wears the airline's colours. Metres.

export interface SchoolShot { kind: SchoolKind; better: boolean; name: string; paint: { tail: string; accent: string; base: string; belly: string }; design: Design; trim: Trim }
const [WIDE, HIGH] = [1120, 600];

class Studio {
  private readonly renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  private readonly used: { dispose: () => void }[] = [];
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, WIDE / HIGH, 0.1, 500);

  take(shot: SchoolShot): string {
    const { renderer, scene, camera } = this;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const maker = new PMREMGenerator(renderer);
    scene.environment = this.keep(maker.fromScene(new RoomEnvironment(), 0.03).texture);
    maker.dispose();
    scene.background = new Color("#161b20");
    if (shot.kind === "pilots") { if (shot.better) this.simulators(shot); else this.trainer(); } else if (shot.kind === "cabin") { if (shot.better) this.pool(shot); else this.mockUp(shot); } else this.hangar(shot);
    renderer.setSize(WIDE, HIGH, false);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/jpeg", 0.88);
  }

  private keep<T extends { dispose: () => void }>(made: T): T { this.used.push(made); return made; }
  private stuff(colour: string, roughness = 0.7, metalness = 0): MeshStandardMaterial { return this.keep(new MeshStandardMaterial({ color: colour, roughness, metalness })); }
  private glows(colour: string): MeshBasicMaterial { return this.keep(new MeshBasicMaterial({ color: colour, toneMapped: false })); }
  private shows(map: CanvasTexture): MeshBasicMaterial { return this.keep(new MeshBasicMaterial({ map: this.keep(map), toneMapped: false })); }
  private add(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, into: Object3D = this.scene): Mesh {
    const mesh = new Mesh(shape, stuff);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }
  private put(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, into?: Object3D): Mesh { return this.add(this.keep(shape), stuff, x, y, z, into); }
  private box(wide: number, high: number, deep: number, stuff: Material, x: number, y: number, z: number, into?: Object3D): Mesh { return this.put(new BoxGeometry(wide, high, deep), stuff, x, y, z, into); }
  private soft(wide: number, high: number, deep: number, round: number, stuff: Material, x: number, y: number, z: number, into?: Object3D): Mesh { return this.put(new RoundedBoxGeometry(wide, high, deep, 5, round), stuff, x, y, z, into); }
  /** A bar from one point to another. */
  private bar(from: Vector3, to: Vector3, round: number, stuff: Material, into?: Object3D): Mesh {
    const mesh = this.put(new CylinderGeometry(round, round, from.distanceTo(to), 20), stuff, 0, 0, 0, into);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
    return mesh;
  }
  private sun(x: number, y: number, z: number, strong: number, reach: number, colour = "#fff3e2"): void {
    const sun = new DirectionalLight(colour, strong);
    sun.position.set(x, y, z);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: Math.hypot(x, y, z) + reach * 2 });
    this.scene.add(sun);
    this.used.push(sun);
  }
  private look(from: [number, number, number], to: [number, number, number], angle = 40, shine = 1, room = 0.5): void {
    this.camera.fov = angle;
    this.camera.position.set(...from);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(...to);
    this.renderer.toneMappingExposure = shine;
    this.scene.environmentIntensity = room;
  }
  private floor(wide: number, deep: number, colour: string, roughness: number, tile = 0): void {
    const next = scatter(8);
    const map = this.keep(textureOf(canvasOf(1024, 1024, (g) => {
      g.fillStyle = colour; g.fillRect(0, 0, 1024, 1024);
      for (let at = 0; at < 16000; at++) { g.fillStyle = next() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.045)"; g.fillRect(next() * 1024, next() * 1024, 1 + next() * 4, 1 + next() * 4); }
      if (tile) { g.strokeStyle = "rgba(20,30,36,.35)"; g.lineWidth = 3; for (let at = 0; at <= 1024; at += 256) { g.beginPath(); g.moveTo(at, 0); g.lineTo(at, 1024); g.moveTo(0, at); g.lineTo(1024, at); g.stroke(); } }
    })));
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(wide / (tile || 6), deep / (tile || 6));
    this.put(new PlaneGeometry(wide, deep), this.keep(new MeshStandardMaterial({ map, roughness })), 0, 0, 0).rotation.x = -Math.PI / 2;
  }

  /** A cockpit to learn in: two seats, the instruments, and a runway at dawn all around. */
  private trainer(): void {
    const view = textureOf(canvasOf(4096, 1100, (g) => {
      const next = scatter(21);
      const [line, middle] = [560, 2048];
      const sky = g.createLinearGradient(0, 0, 0, line);
      ([["#2c4f86", 0], ["#7fa3c8", 0.5], ["#f0c9a0", 0.88], ["#ffe2bd", 1]] as const).forEach(([colour, at]) => sky.addColorStop(at, colour));
      g.fillStyle = sky; g.fillRect(0, 0, 4096, line);
      for (let at = 0; at < 60; at++) { const [x, y, r] = [next() * 4096, 130 + next() * 300, 60 + next() * 190]; const puff = g.createRadialGradient(x, y / 0.3, 0, x, y / 0.3, r); puff.addColorStop(0, "rgba(255,232,212,.34)"); puff.addColorStop(1, "rgba(255,232,212,0)"); g.save(); g.scale(1, 0.3); g.fillStyle = puff; g.fillRect(x - r, y / 0.3 - r, r * 2, r * 2); g.restore(); }
      // Hills far away, then fields.
      for (const [colour, tall] of [["#8c93a6", 62], ["#6d7a80", 34]] as const) { g.fillStyle = colour; g.beginPath(); g.moveTo(0, line); for (let x = 0; x <= 4096; x += 32) g.lineTo(x, line - tall * (0.45 + 0.35 * Math.sin(x / 290 + tall) + 0.2 * Math.sin(x / 97))); g.lineTo(4096, line); g.fill(); }
      const land = g.createLinearGradient(0, line, 0, 1100); land.addColorStop(0, "#8c8f72"); land.addColorStop(0.25, "#66744b"); land.addColorStop(1, "#3f4d30");
      g.fillStyle = land; g.fillRect(0, line, 4096, 540);
      for (let at = 0; at < 5000; at++) { const deep = next() ** 2; g.fillStyle = next() > 0.5 ? "rgba(30,44,22,.16)" : "rgba(190,190,130,.1)"; g.fillRect(next() * 4096, line + deep * 540, 14 + deep * 130, 1 + deep * 7); }
      const wide = (y: number): number => 8 + (y - line) * 1.02;
      g.fillStyle = "#4a4e52"; g.beginPath(); g.moveTo(middle - 8, line); g.lineTo(middle + 8, line); g.lineTo(middle + wide(1100), 1100); g.lineTo(middle - wide(1100), 1100); g.fill();
      g.fillStyle = "#e9ebe8";
      for (let far = 1; far < 26; far += 1) { const [a, b] = [line + 540 / (far * 0.55 + 0.2), line + 540 / (far * 0.55 + 0.46)]; const [w, v] = [wide(a) * 0.02, wide(b) * 0.02]; g.beginPath(); g.moveTo(middle - w, a); g.lineTo(middle + w, a); g.lineTo(middle + v, b); g.lineTo(middle - v, b); g.fill(); }
      for (const way of [-1, 1]) for (let far = 1; far < 46; far += 1) { const y = line + 540 / (far * 0.5); if (y > 1100) continue; const r = Math.max(1.6, (y - line) * 0.014); const [x, shine] = [middle + way * wide(y) * 1.03, g.createRadialGradient(0, 0, 0, 0, 0, r * 4)]; shine.addColorStop(0, "rgba(255,246,214,1)"); shine.addColorStop(0.25, "rgba(255,226,160,.85)"); shine.addColorStop(1, "rgba(255,210,130,0)"); g.save(); g.translate(x, y); g.fillStyle = shine; g.fillRect(-r * 4, -r * 4, r * 8, r * 8); g.restore(); }
    }));
    view.wrapS = RepeatWrapping;
    view.repeat.x = -1;
    const screen = this.put(new CylinderGeometry(4.2, 4.2, 3.6, 80, 1, true, Math.PI * 0.5, Math.PI), this.shows(view), 0, 1.75, 0);
    (screen.material as MeshBasicMaterial).side = BackSide;
    screen.castShadow = false;
    const [dark, black, grey, steel, hide] = [this.stuff("#2b3036", 0.62), this.stuff("#111417", 0.5), this.stuff("#5b646c", 0.6), this.stuff("#aeb5ba", 0.3, 0.8), this.stuff("#2f3740", 0.55)];
    this.floor(14, 14, "#2a2e33", 0.9);
    // The instruments under their hood.
    const desk = new Group();
    desk.position.set(0, 0.84, -0.85);
    desk.rotation.x = -0.2;
    this.scene.add(desk);
    this.soft(2.5, 0.66, 0.16, 0.05, grey, 0, 0, 0, desk);
    this.soft(2.62, 0.09, 0.5, 0.04, black, 0, 0.36, 0.14, desk);
    const page = (kind: number): CanvasTexture => textureOf(canvasOf(320, 240, (g) => {
      g.fillStyle = "#05080b"; g.fillRect(0, 0, 320, 240);
      g.lineWidth = 3; g.font = "600 17px system-ui, sans-serif";
      if (kind === 0) { g.save(); g.translate(160, 116); g.rotate(-0.05); g.beginPath(); g.rect(-78, -88, 156, 176); g.clip(); g.fillStyle = "#2f8fd0"; g.fillRect(-160, -160, 320, 166); g.fillStyle = "#7d5330"; g.fillRect(-160, 6, 320, 160); g.strokeStyle = "#fff"; for (const y of [-54, -34, -14, 26, 46]) { g.beginPath(); g.moveTo(-22, y); g.lineTo(22, y); g.stroke(); } g.restore(); g.fillStyle = "#ffd23e"; g.fillRect(96, 114, 42, 6); g.fillRect(182, 114, 42, 6); g.fillStyle = "#2a333b"; g.fillRect(16, 26, 52, 178); g.fillRect(252, 26, 52, 178); g.fillStyle = "#7dff9c"; g.fillText("140", 27, 120); g.fillText("600", 262, 120); }
      else if (kind === 1) { g.strokeStyle = "#dfe7ec"; g.beginPath(); g.arc(160, 210, 150, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.strokeStyle = "#e95cf0"; g.beginPath(); g.moveTo(160, 200); g.lineTo(168, 118); g.lineTo(212, 52); g.stroke(); g.fillStyle = "#58e0ff"; for (const [x, y] of [[92, 104], [212, 52], [248, 128], [118, 158]] as const) { g.fillRect(x - 4, y - 4, 8, 8); } g.fillStyle = "#fff"; g.beginPath(); g.moveTo(160, 184); g.lineTo(150, 210); g.lineTo(170, 210); g.fill(); }
      else { for (const x of [92, 228]) { g.strokeStyle = "#dfe7ec"; g.beginPath(); g.arc(x, 78, 42, Math.PI * 0.8, Math.PI * 1.9); g.stroke(); g.strokeStyle = "#6dff95"; g.beginPath(); g.moveTo(x, 78); g.lineTo(x + 32, 54); g.stroke(); g.fillStyle = "#6dff95"; g.fillText("86.4", x - 18, 112); } g.fillStyle = "#3f4a53"; for (let y = 146; y < 220; y += 20) g.fillRect(44, y, 232, 2); g.fillStyle = "#6dff95"; for (let y = 140; y < 210; y += 20) { g.fillRect(56, y, 44, 6); g.fillRect(218, y, 44, 6); } }
    }));
    ([[-1.0, 0], [-0.62, 1], [-0.19, 2], [0.19, 2], [0.62, 1], [1.0, 0]] as const).forEach(([x, kind]) => {
      this.soft(0.36, 0.3, 0.05, 0.015, black, x, 0.06, 0.08, desk);
      this.put(new PlaneGeometry(0.32, 0.24), this.shows(page(kind)), x, 0.06, 0.108, desk);
    });
    for (let at = 0; at < 22; at++) this.box(0.03, 0.02, 0.03, at % 5 ? steel : this.glows("#ffb54a"), -1.05 + at * 0.1, -0.2, 0.09, desk);
    // Between the seats: levers and switches.
    this.soft(0.36, 0.62, 1.2, 0.04, grey, 0, 0.33, 0.02);
    for (const x of [-0.055, 0.055]) { this.box(0.02, 0.18, 0.035, steel, x, 0.72, -0.2).rotation.x = -0.35; this.soft(0.06, 0.05, 0.05, 0.018, black, x, 0.815, -0.235); }
    for (let row = 0; row < 4; row++) for (let at = 0; at < 4; at++) this.box(0.045, 0.012, 0.045, (row + at) % 4 ? dark : this.glows("#9fd8ff"), -0.11 + at * 0.073, 0.645, 0.1 + row * 0.1);
    for (const way of [-1, 1]) {
      const x = way * 0.62;
      // The wheel it is steered with.
      this.bar(new Vector3(x, 0.25, -0.45), new Vector3(x, 0.8, -0.34), 0.028, black);
      const wheel = new Group();
      wheel.position.set(x, 0.84, -0.3);
      wheel.rotation.x = -0.3;
      this.scene.add(wheel);
      this.soft(0.16, 0.07, 0.05, 0.02, black, 0, 0, 0, wheel);
      for (const side of [-1, 1]) { this.bar(new Vector3(side * 0.06, 0, 0), new Vector3(side * 0.17, 0.01, 0), 0.016, black, wheel); this.bar(new Vector3(side * 0.17, -0.03, 0), new Vector3(side * 0.155, 0.13, 0), 0.02, black, wheel); }
      // A seat, seen from behind.
      const seat = new Group();
      seat.position.set(x, 0, 0.62);
      this.scene.add(seat);
      this.soft(0.4, 0.3, 0.5, 0.05, dark, 0, 0.16, 0, seat);
      this.add(pad(0.52, 0.14, 0.52, 0.06), hide, 0, 0.42, -0.03, seat);
      const back = new Group(); back.position.set(0, 0.44, 0.24); back.rotation.x = 0.13; seat.add(back);
      this.soft(0.5, 0.74, 0.07, 0.03, dark, 0, 0.36, 0.05, back);
      this.add(pad(0.5, 0.72, 0.12, 0.05), hide, 0, 0.36, -0.03, back);
      this.add(pad(0.3, 0.19, 0.1, 0.045), hide, 0, 0.86, 0, back);
      for (const side of [-1, 1]) { this.bar(new Vector3(side * 0.08, 0.7, 0.02), new Vector3(side * 0.08, 0.84, 0.02), 0.012, steel, back); this.soft(0.07, 0.05, 0.36, 0.02, dark, side * 0.3, 0.66, 0, seat); this.soft(0.045, 0.6, 0.012, 0.005, this.stuff("#1c5a8c", 0.9), side * 0.1, 0.4, 0.095, back); }
      // The sides of the cockpit.
      this.soft(0.2, 0.86, 2.6, 0.06, grey, way * 1.42, 0.43, 0.25);
      this.soft(0.34, 0.07, 1.5, 0.03, dark, way * 1.3, 0.86, 0.1);
    }
    this.scene.add(new HemisphereLight("#cfe0f2", "#3a3530", 0.5));
    const dawn = new PointLight("#ffdcb0", 14, 9); dawn.position.set(0, 2.1, -2.2);
    const lamp = new PointLight("#dbe9ff", 7, 8); lamp.position.set(-1.6, 3, 2.4);
    this.scene.add(dawn, lamp);
    this.look([-0.28, 1.62, 2.72], [0.02, 1.16, -1], 47, 1.05, 0.28);
  }

  /** A whole cockpit on six legs that move it, and another behind. */
  private simulators({ name, paint }: SchoolShot): void {
    this.floor(70, 60, "#8d979d", 0.3, 6);
    this.walls("#8fa0ab", 30, 15, -15);
    const [white, dark, chrome, black, yellow] = [this.keep(new MeshPhysicalMaterial({ color: "#f3f5f5", roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3 })), this.stuff("#343b42", 0.5, 0.3), this.stuff("#dfe3e6", 0.16, 1), this.stuff("#14181b", 0.45), this.stuff("#d9a21c", 0.55)];
    const side = textureOf(canvasOf(1024, 512, (g) => {
      g.fillStyle = "#f3f5f5"; g.fillRect(0, 0, 1024, 512);
      g.fillStyle = paint.tail; g.beginPath(); g.moveTo(0, 400); g.bezierCurveTo(360, 400, 620, 360, 1024, 190); g.lineTo(1024, 512); g.lineTo(0, 512); g.fill();
      g.fillStyle = paint.accent; g.beginPath(); g.moveTo(0, 384); g.bezierCurveTo(360, 384, 620, 340, 1024, 166); g.lineTo(1024, 190); g.bezierCurveTo(620, 360, 360, 400, 0, 400); g.fill();
      g.fillStyle = light(paint.tail) ? "#1d2a36" : paint.tail; g.font = "700 78px system-ui, sans-serif"; g.fillText(name.toUpperCase(), 500, 130, 480);
    }));
    const skin = this.keep(new MeshPhysicalMaterial({ map: this.keep(side), roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
    for (const [x, z, turn, tilt] of [[0, 0, -0.42, 0.06], [11.5, -7.5, -0.42, -0.05]] as const) {
      const one = new Group();
      one.position.set(x, 0, z);
      one.rotation.y = turn;
      this.scene.add(one);
      const top = new Group();
      top.position.y = 3;
      top.rotation.set(tilt * 0.5, 0, tilt);
      one.add(top);
      this.soft(6.6, 0.34, 4.6, 0.1, dark, 0, 0, 0, top);
      // The cabin, and in front the dome in which the world is seen.
      this.soft(4.3, 3.2, 3.9, 0.3, white, 1.05, 1.8, 0, top);
      for (const way of [-1, 1]) { const face = this.put(new PlaneGeometry(3.7, 2.7), skin, 1.05, 1.78, way * 1.956, top); if (way < 0) face.rotation.y = Math.PI; }
      const dome = this.put(new CylinderGeometry(2.35, 2.35, 3.0, 64), white, -1.3, 1.75, 0, top);
      dome.scale.x = 0.92;
      for (const y of [0.3, 3.2]) this.put(new CylinderGeometry(2.37, 2.37, 0.07, 64), dark, -1.3, y, 0, top).scale.x = 0.92;
      this.soft(0.1, 2.1, 1.0, 0.03, dark, 3.22, 1.3, 0.5, top);
      for (const way of [-1, 1]) { for (const at of [-3.1, 0, 3.1]) this.bar(new Vector3(at, 0.1, way * 2.2), new Vector3(at, 1.1, way * 2.2), 0.03, yellow, top); this.bar(new Vector3(-3.1, 1.1, way * 2.2), new Vector3(3.1, 1.1, way * 2.2), 0.03, yellow, top); }
      for (const at of [-1, 0, 1]) this.soft(0.5, 0.3, 0.6, 0.06, this.stuff("#b9c0c4", 0.5), 1 + at * 1.2, 3.52, 0, top);
      // Six legs: each slides out of its own sleeve.
      top.updateMatrixWorld(true);
      one.updateMatrixWorld(true);
      for (let leg = 0; leg < 6; leg++) {
        const [low, high] = [Math.floor((leg + 1) / 2) * ((2 * Math.PI) / 3), Math.floor(leg / 2) * ((2 * Math.PI) / 3) + Math.PI / 3];
        const way = leg % 2 ? -1 : 1;
        const foot = new Vector3(Math.cos(low) * 2.9 + Math.sin(low) * 0.3 * way, 0.3, Math.sin(low) * 2.4 - Math.cos(low) * 0.3 * way);
        const head = new Vector3(Math.cos(high) * 2.5, -0.2, Math.sin(high) * 1.9).applyMatrix4(top.matrix);
        this.bar(foot, head, 0.085, chrome, one);
        this.bar(foot, foot.clone().lerp(head, 0.56), 0.17, black, one);
        this.put(new CylinderGeometry(0.34, 0.42, 0.3, 24), dark, foot.x, 0.15, foot.z, one);
        this.put(new CylinderGeometry(0.16, 0.16, 0.34, 18), dark, head.x, head.y, head.z, one);
      }
    }
    // A yellow line nobody crosses while it moves, and the desk outside.
    for (const [wide, deep, x, z] of [[15, 0.14, 0.5, 6.1], [0.14, 11, -6.9, 0.7]] as const) { const line = this.put(new PlaneGeometry(wide, deep), yellow, x, 0.012, z); line.rotation.x = -Math.PI / 2; }
    this.scene.add(new HemisphereLight("#f2f7fb", "#8b9195", 1.1));
    this.sun(-9, 15, 12, 1.9, 16);
    this.look([-4.2, 2.5, 13.6], [2.1, 3.25, -0.6], 42, 0.9, 0.45);
  }

  /** Walls of a hall with lamps along them. */
  private walls(colour: string, half: number, high: number, back: number): void {
    const map = this.keep(textureOf(canvasOf(512, 512, (g) => { g.fillStyle = colour; g.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 128) { g.fillStyle = "rgba(20,30,40,.16)"; g.fillRect(x, 0, 3, 512); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(x + 3, 0, 2, 512); } g.fillStyle = "rgba(20,30,40,.12)"; g.fillRect(0, 508, 512, 4); })));
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(half / 3, high / 6);
    const stuff = this.keep(new MeshStandardMaterial({ map, roughness: 0.85 }));
    this.put(new PlaneGeometry(half * 2, high), stuff, 0, high / 2, back);
    for (const way of [-1, 1]) this.put(new PlaneGeometry(half * 2, high), stuff, way * half, high / 2, 0).rotation.y = -way * (Math.PI / 2);
    this.put(new PlaneGeometry(half * 2, 70), this.stuff("#7d878d", 0.95), 0, high, 0).rotation.x = Math.PI / 2;
    const [lamp, skirt] = [this.glows("#f6fbff"), this.stuff("#4b555c", 0.7)];
    for (let x = -half + 5; x < half; x += 7) for (const z of [-11, -3, 5]) this.box(3.2, 0.1, 0.5, lamp, x, high - 0.25, z);
    this.box(half * 2, 0.35, 0.1, skirt, 0, 0.17, back + 0.05);
  }

  /** A cabin to practise in: masks hang over the seats, and a life vest lies on each. */
  private mockUp({ trim }: SchoolShot): void {
    const stuff = materials(trim);
    for (const each of Object.values(stuff)) if (each instanceof Object && "dispose" in each) this.used.push(each as Material);
    const inside = hull(stuff, 1, 8.5, true);
    inside.traverse((each) => { each.receiveShadow = true; });
    this.scene.add(inside);
    const [vest, belt, cup, tube, bag] = [this.stuff("#f2c500", 0.62), this.stuff("#22262a", 0.8), this.keep(new MeshPhysicalMaterial({ color: "#f5c211", roughness: 0.35, clearcoat: 0.5 })), this.stuff("#e8edf0", 0.4), this.keep(new MeshPhysicalMaterial({ color: "#f4f7f8", roughness: 0.2, transparent: true, opacity: 0.5 }))];
    const next = scatter(12);
    for (let row = 0; row < 8; row++) for (const way of [-1, 1]) for (let at = 0; at < 3; at++) {
      const [x, z] = [way * (0.53 + at * 0.49), 2.9 - row * 0.84];
      const seat = economySeat(stuff, "usual", { screens: 0, power: 0 });
      seat.position.set(x, 0, z);
      seat.traverse((each) => { each.castShadow = each.receiveShadow = true; });
      this.scene.add(seat);
      // The vest, folded.
      const fold = new Group(); fold.position.set(x, 0.505, z - 0.07); fold.rotation.y = (next() - 0.5) * 0.24; this.scene.add(fold);
      for (const half of [-1, 1]) this.add(pad(0.13, 0.05, 0.27, 0.022), vest, half * 0.07, 0, 0, fold);
      this.soft(0.29, 0.012, 0.035, 0.005, belt, 0, 0.028, 0.02, fold);
      // The mask on its line.
      const [drop, swing] = [1.15 + next() * 0.05, (next() - 0.5) * 0.04];
      const from = new Vector3(x, 1.63, z - 0.12);
      const to = new Vector3(x + swing, drop, z - 0.14 + swing);
      this.bar(from, to, 0.0035, tube);
      this.put(new CylinderGeometry(0.03, 0.045, 0.07, 24), cup, to.x, to.y, to.z);
      this.add(pad(0.06, 0.11, 0.02, 0.009), bag, to.x, to.y + 0.1, to.z + 0.03);
    }
    this.scene.add(new HemisphereLight("#fff8ee", "#8d8a86", 0.9));
    for (const z of [-3, 0, 3]) { const lamp = new PointLight("#fff1dd", 2.4, 6); lamp.position.set(0, 2, z); this.scene.add(lamp); }
    this.look([-0.12, 1.5, 4.02], [0.16, 1.02, 0], 58, 0.95, 0.42);
  }

  /** A pool under a piece of an aircraft: here they learn to get everybody out over water. */
  private pool({ name, paint }: SchoolShot): void {
    this.walls("#dfe8ea", 20, 9, -11);
    const next = scatter(4);
    const tiles = (colour: string, line: string): CanvasTexture => { const map = this.keep(textureOf(canvasOf(512, 512, (g) => { g.fillStyle = line; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = colour; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.fillStyle = `rgba(${next() > 0.5 ? "255,255,255" : "0,30,40"},${next() * 0.07})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } }))); map.wrapS = map.wrapT = RepeatWrapping; return map; };
    const [deck, bed] = [tiles("#c9d2d4", "#9aa6aa"), tiles("#7fd0dc", "#e5f6f8")];
    deck.repeat.set(10, 3); bed.repeat.set(8, 6);
    const stone = this.keep(new MeshStandardMaterial({ map: deck, roughness: 0.32 }));
    const [wide, near, far] = [17, 7, -2.6];
    // The floor around the pool, and the pool's own floor and sides.
    this.put(new PlaneGeometry(40, 9), stone, 0, 0, far - 4.5).rotation.x = -Math.PI / 2;
    for (const way of [-1, 1]) this.put(new PlaneGeometry(12, 14), stone, way * (wide / 2 + 6), 0, near - 7).rotation.x = -Math.PI / 2;
    this.put(new PlaneGeometry(wide, 12), this.keep(new MeshStandardMaterial({ map: bed, roughness: 0.6 })), 0, -1.9, 3).rotation.x = -Math.PI / 2;
    this.put(new PlaneGeometry(wide, 2), this.keep(new MeshStandardMaterial({ map: bed, roughness: 0.6 })), 0, -1, far);
    for (const way of [-1, 1]) this.put(new PlaneGeometry(12, 2), this.keep(new MeshStandardMaterial({ map: bed, roughness: 0.6 })), way * (wide / 2), -1, 3).rotation.y = -way * (Math.PI / 2);
    this.box(wide, 0.06, 0.34, this.stuff("#f4f7f7", 0.4), 0, 0.01, far - 0.1);
    const waves = this.keep(textureOf(canvasOf(1024, 1024, (g) => { g.fillStyle = "#808080"; g.fillRect(0, 0, 1024, 1024); for (let at = 0; at < 1500; at++) { const [x, y, r] = [next() * 1024, next() * 1024, 18 + next() * 70]; const ring = g.createRadialGradient(x, y, r * 0.2, x, y, r); const tone = next() > 0.5 ? 255 : 0; ring.addColorStop(0, `rgba(${tone},${tone},${tone},0)`); ring.addColorStop(0.6, `rgba(${tone},${tone},${tone},.13)`); ring.addColorStop(1, `rgba(${tone},${tone},${tone},0)`); g.fillStyle = ring; g.fillRect(x - r, y - r, r * 2, r * 2); } })));
    waves.wrapS = waves.wrapT = RepeatWrapping; waves.repeat.set(2.4, 1.7);
    const water = this.put(new PlaneGeometry(wide, 12), this.keep(new MeshPhysicalMaterial({ color: "#2f9fb4", roughness: 0.07, transparent: true, opacity: 0.62, bumpMap: waves, bumpScale: 2.2, envMapIntensity: 1.5 })), 0, -0.22, 3);
    water.rotation.x = -Math.PI / 2;
    water.castShadow = false;
    // The piece of an aircraft, in the airline's colours, on its stands.
    const [long, round, high] = [11, 1.95, 3.05];
    const skin = this.keep(textureOf(canvasOf(2048, 1200, (g) => {
      g.fillStyle = light(paint.base) ? paint.base : "#f4f6f6"; g.fillRect(0, 0, 2048, 1200);
      g.fillStyle = paint.tail; g.fillRect(0, 760, 2048, 440);
      g.fillStyle = paint.accent; g.fillRect(0, 742, 2048, 18);
      g.fillStyle = light(paint.tail) ? "#1d2a36" : paint.tail; g.font = "700 130px system-ui, sans-serif"; g.fillText(name.toUpperCase(), 130, 440, 1000);
      for (let x = 90; x < 2000; x += 98) if (x < 1150 || x > 1420) { g.fillStyle = "#c8ced2"; g.beginPath(); g.roundRect(x - 5, 515, 54, 82, 24); g.fill(); g.fillStyle = "#1a242d"; g.beginPath(); g.roundRect(x, 520, 44, 72, 20); g.fill(); g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(x + 7, 530, 10, 50); }
      g.strokeStyle = "rgba(60,72,82,.28)"; g.lineWidth = 2; for (let x = 240; x < 2048; x += 330) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1200); g.stroke(); }
    })));
    const shell = this.keep(new PlaneGeometry(long, 1, 1, 60));
    const place = shell.getAttribute("position");
    for (let at = 0; at < place.count; at++) { const turn = place.getY(at) * Math.PI * 1.25; place.setXYZ(at, place.getX(at), Math.sin(turn) * round, Math.cos(turn) * round); }
    shell.computeVertexNormals();
    const body = this.add(shell, this.keep(new MeshPhysicalMaterial({ map: skin, roughness: 0.3, clearcoat: 0.6, side: DoubleSide })), 0, high, -5);
    body.castShadow = true;
    const [grey, yellow, inside, rubber] = [this.stuff("#59646c", 0.55, 0.3), this.keep(new MeshPhysicalMaterial({ color: "#f0b400", roughness: 0.42, clearcoat: 0.3 })), this.stuff("#1b2227", 0.9), this.stuff("#22282d", 0.7)];
    for (const way of [-1, 1]) { const ring = this.put(new CylinderGeometry(round * 0.985, round * 0.985, 0.08, 60), inside, way * (long / 2 - 0.05), high, -5); ring.rotation.z = Math.PI / 2; const rim = this.put(new TorusGeometry(round, 0.05, 12, 70), grey, way * (long / 2), high, -5); rim.rotation.y = Math.PI / 2; }
    for (const x of [-4, 0, 4]) { for (const z of [-6, -4]) this.box(0.2, high - 1.2, 0.2, grey, x, (high - 1.2) / 2, z); this.box(0.24, 0.2, 2.8, grey, x, high - 1.25, -5); }
    // The door is open, and the slide goes down to the water.
    const door = 1.4;
    this.soft(1.06, 2.0, 0.1, 0.05, inside, door, high + 0.08, -5 + round - 0.02);
    for (const x of [-0.56, 0.56]) this.soft(0.07, 2.08, 0.16, 0.03, grey, door + x, high + 0.08, -5 + round);
    this.soft(1.16, 0.07, 0.16, 0.03, grey, door, high + 1.1, -5 + round);
    const [top, foot] = [new Vector3(0, high - 0.95, -5 + round + 0.05), new Vector3(0, -0.05, 2.1)];
    for (const x of [-0.72, 0.72]) for (const y of [0, 0.34]) { this.bar(top.clone().add(new Vector3(door + x, y - 0.1, 0)), foot.clone().add(new Vector3(door + x, y, 0)), 0.19, yellow); for (const end of [top.clone().add(new Vector3(door + x, y - 0.1, 0)), foot.clone().add(new Vector3(door + x, y, 0))]) this.soft(0.38, 0.38, 0.38, 0.18, yellow, end.x, end.y, end.z); }
    const lane = this.box(1.3, 0.05, top.distanceTo(foot), this.stuff("#d9dde0", 0.45), door, (top.y + foot.y) / 2, (top.z + foot.z) / 2);
    lane.rotation.x = Math.atan2(top.y - foot.y, foot.z - top.z);
    for (let at = 1; at < 8; at++) { const spot = top.clone().lerp(foot, at / 8); this.bar(new Vector3(door - 0.6, spot.y + 0.01, spot.z), new Vector3(door + 0.6, spot.y + 0.01, spot.z), 0.07, yellow); }
    // A raft that waits on the water.
    const raft = new Group(); raft.position.set(-3.6, -0.08, 1.5); raft.rotation.y = 0.3; this.scene.add(raft);
    for (const [y, stuff] of [[0, yellow], [0.36, this.stuff("#e2571c", 0.5)]] as const) { const ring = this.put(new TorusGeometry(1.5, 0.2, 20, 10), stuff, 0, y, 0, raft); ring.rotation.x = Math.PI / 2; }
    this.put(new CylinderGeometry(1.45, 1.45, 0.06, 10), rubber, 0, -0.02, 0, raft);
    for (let at = 0; at < 10; at++) { const turn = (at / 10) * Math.PI * 2; this.bar(new Vector3(Math.cos(turn) * 1.72, 0.18, Math.sin(turn) * 1.72), new Vector3(Math.cos(turn + 0.63) * 1.72, 0.18, Math.sin(turn + 0.63) * 1.72), 0.014, this.stuff("#f4f6f6", 0.7), raft); }
    this.scene.add(new HemisphereLight("#f4fbff", "#7fb0b8", 1.15));
    this.sun(-7, 12, 9, 2, 12);
    this.look([-5.4, 3.1, 11.2], [0.1, 1.55, -2.4], 42, 0.92, 0.55);
  }

  /** The hangar: one of the airline's own aircraft, or one of its engines from close by. */
  private hangar({ better, design: shape, paint, name }: SchoolShot): void {
    const design: Design = { ...shape, livery: { ...paint, title: name.toUpperCase() } };
    const figures = dressed(design, evaluate(design));
    const made = new Aircraft(8, false);
    made.build(design, figures);
    made.finish();
    this.used.push(made);
    const place = new Hangar();
    for (const part of [place.walls, place.floor]) part.traverse((each) => { if (each instanceof Mesh) { this.used.push(each.geometry as BufferGeometry, each.material as Material); each.receiveShadow = true; } });
    const { ground, engines, mainGearX, radius } = figures.layout;
    const long = design.length;
    made.group.position.set(-long / 2, -ground, 0);
    made.group.traverse((each) => { each.castShadow = each.receiveShadow = true; });
    this.scene.add(place.walls, place.floor, made.group);
    const [yellow, steel, red, black] = [this.stuff("#d79a14", 0.5, 0.1), this.stuff("#b9c0c5", 0.35, 0.7), this.stuff("#b3261e", 0.4, 0.15), this.stuff("#1d2226", 0.6)];
    /** Steps with a place to stand on top. */
    const steps = (x: number, z: number, high: number, turn: number): void => {
      const one = new Group(); one.position.set(x, 0, z); one.rotation.y = turn; this.scene.add(one);
      const count = Math.round(high / 0.24);
      for (let at = 0; at < count; at++) this.box(0.28, 0.05, 1, steel, at * 0.26, 0.24 * (at + 1), 0, one);
      const end = count * 0.26;
      for (const side of [-0.52, 0.52]) { this.bar(new Vector3(-0.1, 0.1, side), new Vector3(end, high, side), 0.04, yellow, one); this.bar(new Vector3(-0.1, 1.1, side), new Vector3(end, high + 1, side), 0.025, yellow, one); this.bar(new Vector3(end, high + 1, side), new Vector3(end + 1.5, high + 1, side), 0.025, yellow, one); for (const at of [end, end + 1.5]) this.bar(new Vector3(at, 0.1, side), new Vector3(at, high + 1, side), 0.035, yellow, one); this.bar(new Vector3(end + 1.5, 0.3, side), new Vector3(end, high - 0.1, side), 0.02, yellow, one); }
      this.box(1.6, 0.07, 1.1, steel, end + 0.75, high, 0, one);
      for (const at of [end, end + 1.5]) for (const side of [-0.52, 0.52]) this.put(new CylinderGeometry(0.1, 0.1, 0.07, 18), black, at, 0.1, side, one).rotation.x = Math.PI / 2;
    };
    /** A red cabinet of drawers on wheels. */
    const tools = (x: number, z: number, turn: number): void => {
      const one = new Group(); one.position.set(x, 0, z); one.rotation.y = turn; this.scene.add(one);
      this.soft(1.1, 0.9, 0.55, 0.03, red, 0, 0.6, 0, one);
      this.soft(1.14, 0.05, 0.6, 0.02, black, 0, 1.07, 0, one);
      for (let at = 0; at < 5; at++) { this.box(1.0, 0.012, 0.01, black, 0, 0.3 + at * 0.16, 0.277, one); this.box(0.7, 0.025, 0.03, steel, 0, 0.38 + at * 0.16, 0.29, one); }
      for (const at of [-0.45, 0.45]) this.put(new CylinderGeometry(0.08, 0.08, 0.06, 16), black, at, 0.08, 0.2, one).rotation.x = Math.PI / 2;
      for (const at of [-0.3, 0, 0.28]) this.box(0.2, 0.03, 0.05, steel, at, 1.11, 0.05, one).rotation.y = at * 2;
    };
    const engine = [...engines].filter(({ z }) => z > 0).sort((one, two) => one.z - two.z)[0];
    this.scene.add(new HemisphereLight("#e9f1f8", "#6a6f73", 1.05));
    this.sun(-long * 0.5, long * 0.8, long * 0.6, 1.7, long * 0.75);
    if (better && engine) {
      const [x, y, z] = [engine.x - long / 2, engine.y - ground, engine.z];
      steps(x + 4.6, z + 3.2, Math.max(1.2, y - 0.4), Math.PI);
      tools(x - 1.5, z + 2.9, 0.5);
      tools(x + 0.1, z + 3.6, 0.25);
      this.look([x - 6.2, y + 0.35, z + 5.4], [x + 1.4, y + 0.1, z + 0.3], 40, 0.95, 0.5);
      return;
    }
    steps(-long / 2 + mainGearX * 0.28, radius + 4.2, Math.max(1.6, -ground - radius * 0.3), 0.15);
    tools(-long * 0.42, radius + 3.4, 0.5);
    tools(-long * 0.3, radius + 8, 0.2);
    this.look([-long * 0.78, 3.4, long * 0.44], [-long * 0.1, -ground * 1.15, 0], 38, 0.95, 0.5);
  }

  dispose(): void {
    for (const each of this.used) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

const MOST_KEPT = 12;
const taken = new Map<string, string>();
/** Takes the picture, or gives the one it has. */
export function schoolPicture(shot: SchoolShot): string {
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
