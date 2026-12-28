import {
  BoxGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2, type Texture
} from "three";

// The hangar: presentation only. Drawn entirely in code, so there is nothing to
// download and nobody's picture to license. The floor is at y = 0.

export const HANGAR = { long: 170, wide: 150, high: 36 };

function drawn(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Same speckle every time: a tiny fixed-seed generator. */
function noise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class Hangar {
  readonly walls = new Group();
  readonly floor: Mesh<PlaneGeometry, MeshStandardMaterial>;
  /** What the floor mirrors, filled in by the viewer. */
  readonly mirror = { tMirror: { value: null as Texture | null }, uScreen: { value: new Vector2(1, 1) }, uMirror: { value: 0 } };

  constructor() {
    const { long, wide, high } = HANGAR;
    const random = noise(7);
    const panel = drawn(512, 512, (g) => {
      g.fillStyle = "#71808c";
      g.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 16) {
        g.fillStyle = "rgba(0,0,0,0.22)";
        g.fillRect(x, 0, 5, 512);
        g.fillStyle = "rgba(255,255,255,0.05)";
        g.fillRect(x + 6, 0, 4, 512);
      }
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(0, 250, 512, 6);
      g.fillRect(0, 506, 512, 6);
    });
    const wall = (width: number, x: number, z: number, turn: number): void => {
      const map = panel.clone();
      map.repeat.set(width / 12, high / 12);
      const mesh = new Mesh(new PlaneGeometry(width, high), new MeshStandardMaterial({ map, roughness: 0.85, metalness: 0.2 }));
      mesh.position.set(x, high / 2, z);
      mesh.rotation.y = turn;
      this.walls.add(mesh);
    };
    wall(long, 0, -wide / 2, 0);
    wall(long, 0, wide / 2, Math.PI);
    wall(wide, -long / 2, 0, Math.PI / 2);
    wall(wide, long / 2, 0, -Math.PI / 2);
    const roof = new Mesh(new PlaneGeometry(long, wide), new MeshStandardMaterial({ color: "#3d4850", roughness: 0.95 }));
    roof.rotation.x = Math.PI / 2;
    roof.position.y = high;
    this.walls.add(roof);

    const boxes = (items: { at: [number, number, number]; size: [number, number, number] }[], material: MeshStandardMaterial | MeshBasicMaterial): void => {
      const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, items.length);
      const matrix = new Matrix4();
      items.forEach(({ at, size }, index) => mesh.setMatrixAt(index, matrix.makeScale(...size).setPosition(...at)));
      this.walls.add(mesh);
    };
    type Item = Parameters<typeof boxes>[0][number];
    const steel = new MeshStandardMaterial({ color: "#8494a0", roughness: 0.7, metalness: 0.4 });
    const columns: Item[] = [];
    const lights: Item[] = [];
    for (let x = -long / 2 + 10; x < long / 2; x += 15) {
      for (const side of [-1, 1]) {
        columns.push({ at: [x, high / 2, side * (wide / 2 - 0.7)], size: [0.9, high, 1.2] });
      }
      // A roof truss: two chords and the posts between them.
      columns.push({ at: [x, high - 0.6, 0], size: [0.4, 0.4, wide] }, { at: [x, high - 3.4, 0], size: [0.4, 0.4, wide] });
      for (let z = -wide / 2 + 4; z < wide / 2; z += 6) columns.push({ at: [x, high - 2, z], size: [0.2, 2.8, 0.2] });
      for (let z = -wide / 2 + 14; z < wide / 2 - 8; z += 20) lights.push({ at: [x + 7.5, high - 3.8, z], size: [5.2, 0.25, 1.3] });
    }
    for (let z = -wide / 2 + 10; z < wide / 2; z += 15) {
      for (const side of [-1, 1]) columns.push({ at: [side * (long / 2 - 0.7), high / 2, z], size: [1.2, high, 0.9] });
    }
    boxes(columns, steel);
    boxes(lights, new MeshBasicMaterial({ color: new Color(7, 7.4, 8), toneMapped: true }));

    // High windows with daylight behind them.
    const glass: Item[] = [];
    for (let x = -long / 2 + 12.6; x < long / 2 - 10; x += 5) {
      if (Math.abs(((x + long / 2 - 10) % 15) - 0) < 1.2) continue;
      for (const y of [21.5, 25.5]) for (const side of [-1, 1]) glass.push({ at: [x, y, side * (wide / 2 - 0.15)], size: [4.5, 3.5, 0.1] });
    }
    for (let z = -wide / 2 + 12.6; z < wide / 2 - 10; z += 5) for (const y of [21.5, 25.5]) glass.push({ at: [long / 2 - 0.15, y, z], size: [0.1, 3.5, 4.5] });
    boxes(glass, new MeshBasicMaterial({ color: new Color(0.95, 1.12, 1.3) }));

    // Working platforms in yellow along the walls, and stands on the floor.
    const yellow = new MeshStandardMaterial({ color: "#c98a12", roughness: 0.6 });
    const deck: Item[] = [];
    for (const side of [-1, 1]) {
      const z = side * (wide / 2 - 4);
      deck.push({ at: [0, 8, z], size: [long - 20, 0.35, 3.4] });
      for (const y of [8.7, 9.3]) deck.push({ at: [0, y, z - side * 1.6], size: [long - 20, 0.09, 0.09] });
      for (let x = -long / 2 + 10; x <= long / 2 - 10; x += 5) deck.push({ at: [x, 8.7, z - side * 1.6], size: [0.09, 1.3, 0.09] });
      for (let x = -long / 2 + 10; x <= long / 2 - 10; x += 15) deck.push({ at: [x, 4, z - side * 1.4], size: [0.3, 8, 0.3] });
    }
    for (const [x, z] of [[62, -38], [55, 44], [-58, -52]] as const) {
      for (let step = 0; step < 8; step += 1) deck.push({ at: [x + step * 0.55, 0.4 + step * 0.55, z], size: [0.6, 0.12, 1.8] });
      deck.push({ at: [x + 5.5, 4.7, z], size: [3, 0.15, 2] });
      for (const dx of [4.2, 6.8]) for (const dz of [-0.9, 0.9]) deck.push({ at: [x + dx, 2.9, z + dz], size: [0.12, 5.8, 0.12] });
    }
    boxes(deck, yellow);
    const crates: Item[] = [];
    for (let i = 0; i < 46; i += 1) {
      const size = 0.9 + random() * 1.5;
      const side = random() < 0.5 ? -1 : 1;
      crates.push({ at: [(random() - 0.5) * (long - 24), size / 2, side * (wide / 2 - 9 - random() * 7)], size: [size * 1.5, size, size] });
    }
    boxes(crates, new MeshStandardMaterial({ color: "#39444d", roughness: 0.75, metalness: 0.3 }));

    const tiles = drawn(1024, 1024, (g) => {
      g.fillStyle = "#59626a";
      g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 5200; i += 1) {
        g.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.022)" : "rgba(0,0,0,0.035)";
        g.fillRect(random() * 1024, random() * 1024, 2 + random() * 26, 2 + random() * 26);
      }
      g.strokeStyle = "rgba(16,22,28,0.5)";
      g.lineWidth = 3;
      for (const at of [0, 512]) {
        g.strokeRect(at, -10, 512, 1100);
        g.strokeRect(-10, at, 1100, 512);
      }
    });
    tiles.repeat.set(long / 12, wide / 12);
    const material = new MeshStandardMaterial({ map: tiles, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.5 });
    // A polished floor: the mirrored picture is laid over it, softened by
    // reading the smaller copies of it, stronger at a glancing angle.
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.mirror);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D tMirror; uniform vec2 uScreen; uniform float uMirror;")
        .replace("#include <opaque_fragment>", `
          if (uMirror > 0.0) {
            vec2 at = gl_FragCoord.xy / uScreen;
            // Blurred further, and more up and down, the way a waxed floor smears.
            vec3 seen = vec3(0.0);
            for (int i = -7; i <= 7; i++) {
              float off = float(i);
              seen += min(texture2D(tMirror, at + vec2(0.0, off * 0.0045), 2.8).rgb, vec3(1.6)) * (8.0 - abs(off)) / 64.0;
            }
            float glance = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
            outgoingLight += seen * uMirror * (0.1 + 0.5 * glance);
          }
          #include <opaque_fragment>`);
    };
    this.floor = new Mesh(new PlaneGeometry(long, wide), material);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;

    // Taxi lines.
    const paint = new MeshStandardMaterial({ color: "#c2901d", roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const [width, depth, x, z] of [[long, 0.22, 0, 0], [0.22, wide - 30, -46, 0], [long - 30, 0.16, 0, 42], [long - 30, 0.16, 0, -42]] as const) {
      const line = new Mesh(new PlaneGeometry(width, depth), paint);
      line.position.set(x, z === 0 ? 0 : -z, 0.006);
      line.receiveShadow = true;
      this.floor.add(line);
    }
  }
}
