import {
  ACESFilmicToneMapping, BoxGeometry, Color, CylinderGeometry, DirectionalLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, Vector3,
  WebGLRenderer, type BufferGeometry, type CanvasTexture, type Material, type Object3D
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { canvasOf, scatter, textureOf } from "./advert";

const [WIDE, HIGH] = [1120, 600];

/** A place to take one picture: its light, its camera, and the simple things it is built from. */
export class Stage {
  private readonly renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  protected readonly used: { dispose: () => void }[] = [];
  protected readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, WIDE / HIGH, 0.1, 500);

  constructor() {
    const { renderer, scene } = this;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const maker = new PMREMGenerator(renderer);
    scene.environment = this.keep(maker.fromScene(new RoomEnvironment(), 0.03).texture);
    maker.dispose();
    scene.background = new Color("#161b20");
  }
  protected shoot(): string {
    this.renderer.setSize(WIDE, HIGH, false);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/jpeg", 0.88);
  }

  protected keep<T extends { dispose: () => void }>(made: T): T { this.used.push(made); return made; }
  protected stuff(colour: string, roughness = 0.7, metalness = 0): MeshStandardMaterial { return this.keep(new MeshStandardMaterial({ color: colour, roughness, metalness })); }
  protected glows(colour: string): MeshBasicMaterial { return this.keep(new MeshBasicMaterial({ color: colour, toneMapped: false })); }
  protected shows(map: CanvasTexture): MeshBasicMaterial { return this.keep(new MeshBasicMaterial({ map: this.keep(map), toneMapped: false })); }
  protected add(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, into: Object3D = this.scene): Mesh {
    const mesh = new Mesh(shape, stuff);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }
  protected put(shape: BufferGeometry, stuff: Material, x = 0, y = 0, z = 0, into?: Object3D): Mesh { return this.add(this.keep(shape), stuff, x, y, z, into); }
  protected box(wide: number, high: number, deep: number, stuff: Material, x: number, y: number, z: number, into?: Object3D): Mesh { return this.put(new BoxGeometry(wide, high, deep), stuff, x, y, z, into); }
  protected soft(wide: number, high: number, deep: number, round: number, stuff: Material, x: number, y: number, z: number, into?: Object3D): Mesh { return this.put(new RoundedBoxGeometry(wide, high, deep, 5, round), stuff, x, y, z, into); }
  /** A bar from one point to another. */
  protected bar(from: Vector3, to: Vector3, round: number, stuff: Material, into?: Object3D): Mesh {
    const mesh = this.put(new CylinderGeometry(round, round, from.distanceTo(to), 20), stuff, 0, 0, 0, into);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
    return mesh;
  }
  protected sun(x: number, y: number, z: number, strong: number, reach: number, colour = "#fff3e2"): void {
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
  protected look(from: [number, number, number], to: [number, number, number], angle = 40, shine = 1, room = 0.5): void {
    this.camera.fov = angle;
    this.camera.position.set(...from);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(...to);
    this.renderer.toneMappingExposure = shine;
    this.scene.environmentIntensity = room;
  }
  protected floor(wide: number, deep: number, colour: string, roughness: number, tile = 0): void {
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

  dispose(): void {
    for (const each of this.used) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Keeps the last pictures, so that each is taken once. */
export function gallery<Shot>(most: number, take: (shot: Shot) => string): (shot: Shot) => string {
  const taken = new Map<string, string>();
  return (shot) => {
    const key = JSON.stringify(shot);
    let picture = taken.get(key);
    if (picture === undefined) {
      taken.set(key, (picture = take(shot)));
      if (taken.size > most) taken.delete(taken.keys().next().value!);
    }
    return picture;
  };
}
