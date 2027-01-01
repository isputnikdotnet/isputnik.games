import { ACESFilmicToneMapping, BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, PCFShadowMap, PMREMGenerator, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PLUS_ROOM, type Cabin, type CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";
import type { Class, Item } from "@isputnik/games-engine/aviation/airline/service";
import { armchair, bed, cable, economySeat, hull, materials, put, shaped, sideTable, table, tablet, type Stuff } from "./cabin-parts";
import { SeatCamera } from "./seat-stage";
import { seatModel } from "./seats";
import { served } from "./served";
import type { Trim } from "./trim";
import type { SeatId } from "@isputnik/games-engine/aviation/airline/seats";

// Pictures of a cabin. It is built in three dimensions and lit from many sides in turn; the
// pictures are laid over each other, which gives the soft light and shadows of a photo.

export type CabinView = "rows" | "screens" | "power" | "food" | "wifi" | "light";
export interface Shot { cabin: Cabin; view: CabinView; kind: CabinClass; /** Only the seat itself, with nothing behind it. */ seat?: SeatId; colour: Trim; /** Horizontal inspection angle, in degrees, for seat views. */ angle?: number; /** One screen for all, before phones could do it. */ shared: boolean; /** What is brought to a passenger, instead of a view of the cabin. */ served?: { item: Item; to: Class } }

const WIDE = 960;
const HIGH = 540;
const INCH = 0.0254;
/** Where people sit from the window to the aisle. */
const PLACES = [1.5, 1.01, 0.52];
/** How often a picture is taken with the light from another side. */
const TAKES = 20;
const MOST_COLOURS = 6;

/** What is in a picture, and nothing else, so that the same one isn't taken twice. */
export function shotKey({ cabin, view, kind, colour, shared, served: brought, angle = 0, seat: alone }: Shot): string {
  if (alone) return JSON.stringify([alone, colour]);
  if (brought) return JSON.stringify([brought.item, brought.to, colour, cabin.screens > 1]);
  const { legroom, seat, screens, power, light, beds, doors, wifi, food } = cabin;
  const seats = [kind, screens > 1, seat, kind === "economy" && legroom, kind === "business" && [beds, doors]];
  const seen = { rows: [seats], light: [seats], screens: [seat, screens, power, shared], power: [seat, screens > 1, power], food: [seat, food, screens > 1], wifi: [seat, wifi, screens] }[view];
  return JSON.stringify([view, colour, light, seen, view === "rows" ? angle : 0]);
}

class Studio {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, WIDE / HIGH, 0.03, 40);
  private readonly lamp = new DirectionalLight("#ffffff", 1);
  private readonly air = new HemisphereLight("#ffffff", "#6d6a66", 0.5);
  private readonly sheet = document.createElement("canvas");
  private readonly stuffs = new Map<string, Stuff>();

  constructor() {
    this.renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(WIDE, HIGH, false);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.sheet.width = WIDE;
    this.sheet.height = HIGH;
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.setScalar(1024);
    this.lamp.shadow.bias = -0.0006;
    this.lamp.shadow.normalBias = 0.012;
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(new RoomEnvironment(), 0.03).texture;
    maker.dispose();
  }

  take(shot: Shot): string {
    const { cabin, colour } = shot;
    const light = cabin.light ?? 0;
    const name = JSON.stringify(colour);
    let stuff = this.stuffs.get(name);
    if (!stuff) {
      // Someone who tries many colours doesn't need them all kept.
      const [oldest] = this.stuffs;
      if (oldest && this.stuffs.size >= MOST_COLOURS) { for (const each of Object.values(oldest[1])) each.dispose(); this.stuffs.delete(oldest[0]); }
      this.stuffs.set(name, (stuff = materials(colour)));
    }
    const world = new Group();
    const target = this.build(world, stuff, shot);
    if (shot.view === "rows" && shot.angle) {
      const offset = this.camera.position.clone().sub(target);
      offset.applyAxisAngle(new Vector3(0, 1, 0), Math.max(-25, Math.min(25, shot.angle)) * Math.PI / 180);
      this.camera.position.copy(target).add(offset);
      this.camera.lookAt(target);
    }
    this.scene.clear();
    this.scene.add(world, this.lamp, this.lamp.target, this.air);
    this.mood(stuff, light, shot.view);
    const near = !!shot.served || shot.view === "power" || shot.view === "food" || shot.view === "screens" || shot.view === "wifi";
    const reach = near ? 0.9 : 3.4;
    Object.assign(this.lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 14 });
    this.lamp.shadow.camera.updateProjectionMatrix();
    const pen = this.sheet.getContext("2d")!;
    pen.globalAlpha = 1;
    const [above, window] = [["#fff6ea", "#dcebff"], ["#ffa95c", "#8fb4ff"], ["#a06bff", "#4c78e0"]][light]!;
    for (let at = 0; at < TAKES; at++) {
      // The golden angle spreads the lights evenly; four in ten shine in through the windows.
      const turn = at * 2.399963;
      const low = at % 5 < 2;
      const lean = low ? 0.5 + ((at * 0.618) % 1) * 0.5 : 0.15 + Math.sqrt((at + 0.5) / TAKES) * 0.85;
      const from = low ? new Vector3(1.25, lean, Math.sin(turn) * 0.9) : new Vector3(Math.cos(turn) * lean, 1.05, Math.sin(turn) * lean);
      this.lamp.color.set(low ? window! : above!);
      this.lamp.intensity = (low ? [2.5, 1.9, 0.7] : [2.0, 1.8, 1.45])[light]!;
      this.lamp.target.position.copy(target);
      this.lamp.position.copy(target).addScaledVector(from.normalize(), 7);
      this.camera.setViewOffset(WIDE, HIGH, ((at * 0.7549) % 1) - 0.5, ((at * 0.5698) % 1) - 0.5, WIDE, HIGH);
      this.renderer.render(this.scene, this.camera);
      pen.globalAlpha = 1 / (at + 1);
      pen.drawImage(this.renderer.domElement, 0, 0);
    }
    return this.sheet.toDataURL("image/jpeg", 0.9);
  }

  /** The colour of the light, and how much of it. */
  private mood(stuff: Stuff, light: 0 | 1 | 2, view: CabinView): void {
    this.scene.background = new Color(["#e9ebea", "#e8d2ba", "#1a1440"][light]!);
    this.scene.environmentIntensity = [0.34, 0.25, 0.1][light]!;
    this.air.color.set(["#ffffff", "#ffc489", "#7a58e8"][light]!);
    this.air.groundColor.set(["#a5a19a", "#6f86bd", "#24346e"][light]!);
    this.air.intensity = [0.62, 0.65, 0.5][light]!;
    stuff.strip.color.set(["#ffffff", "#ff9d3f", "#b56bff"][light]!);
    stuff.lamp.color.set(light === 2 ? "#ffd99a" : "#fff0d4");
    this.renderer.toneMappingExposure = view === "light" || view === "rows" ? [1.08, 1.05, 1.15][light]! : [1.0, 1.0, 1.2][light]!;
  }

  private look(from: [number, number, number], to: [number, number, number], angle: number): Vector3 {
    this.camera.fov = angle;
    this.camera.position.set(...from);
    this.camera.lookAt(...to);
    this.camera.updateProjectionMatrix();
    return new Vector3(...to);
  }

  /** Puts the cabin together, and the camera in its place. Gives back what the camera looks at. */
  private build(world: Group, stuff: Stuff, { cabin, view, kind, shared, served: brought }: Shot): Vector3 {
    const light = cabin.light ?? 0;
    const { screens, power = 0, seat = "usual" } = cabin;
    const row = (z: number, back: Parameters<typeof economySeat>[2], ways: number[]): void => {
      for (const way of ways) for (const x of PLACES) { const made = economySeat(stuff, seat, back); made.position.set(x * way, 0, z); world.add(made); }
    };
    if (brought) {
      const { item, to } = brought;
      const [x, z, top] = [PLACES[1]!, -0.23, 0.729];
      world.add(hull(stuff, light, 8, false));
      if (to === "economy") row(-0.76, { screens, power, tray: "open" }, [1]);
      const made = served(stuff, item, to);
      made.position.set(x, top, z);
      world.add(made);
      if (item === "films") return to === "economy" ? this.look([x - 0.12, 1.19, z + 0.56], [x, 0.89, z - 0.06], 46) : this.look([x - 0.14, 1.12, z + 0.8], [x, to === "first" ? 0.9 : 0.86, z - 0.12], to === "first" ? 44 : 34);
      // Bottles need more height than a plate.
      const tall = item === "alcohol" ? (to === "economy" ? 0.06 : 0.115) : item === "drinks" || item === "wifi" ? 0.06 : item === "gifts" ? 0.045 : to === "economy" ? 0.01 : 0.065;
      return this.look([x - 0.1, top + 0.33 + tall * 0.5, z + 0.5 + tall * 1.6], [x, top + tall, z], 32);
    }
    if (view === "rows" || view === "light") {
      const both = view === "light";
      world.add(hull(stuff, light, 14, both));
      const ways = both ? [1, -1] : [1];
      // Seen from the front, the seats are the very ones of the catalogue.
      const line = (id: SeatId, places: number[], pitch: number): void => {
        for (let at = -1; at < 6; at++) for (const x of places) { const made = seatModel(stuff, id); made.position.set(x, 0, at * pitch); world.add(made); }
      };
      if (kind === "business" && !cabin.beds && !both) {
        line("recliner", [1.36, 0.51], 1.16);
        return this.look([-1.0, 1.42, -1.95], [1.0, 0.62, 0.3], 43);
      }
      if (kind === "business" && !cabin.beds) {
        for (let at = -3; at < 4; at++) for (const way of ways) {
          for (const x of [1.4, 0.6]) { const made = armchair(stuff, screens > 1); made.position.set(x * way, 0, at * 1.12); world.add(made); }
          const between = sideTable(stuff, 0.15, 0.62);
          between.position.set(way, 0, at * 1.12);
          world.add(between);
        }
        return this.look([0, 1.52, 3.4], [0, 1.12, -1.5], 52);
      }
      if (kind === "first" || kind === "business") {
        const large = kind === "first";
        for (let at = -2; at < 3; at++) for (const way of ways) {
          const made = bed(stuff, { doors: !!cabin.doors, large, screen: screens > 1 });
          made.position.set(large ? 1.12 : 1.22, 0, at * 2.28);
          const side = new Group();
          side.add(made);
          side.scale.x = way;
          world.add(side);
        }
        return both ? this.look([0, 1.72, 3.6], [0, 1.0, -1.2], 54) : this.look(large ? [-0.55, 1.92, -1.5] : [-0.62, 1.86, -1.55], [1.24, 0.5, 0.16], 50);
      }
      const pitch = (kind === "plus" ? PLUS_ROOM : cabin.legroom) * INCH;
      if (!both) {
        if (kind === "plus") line("premium", [1.44, 0.72], pitch);
        else line(seat, PLACES, pitch);
        return this.look([-1.15, 1.32, -0.62], [1.0, 0.7, 0.62], 45);
      }
      for (let at = -6; at < 8; at++) row(at * pitch, { screens: shared ? 0 : screens, power }, ways);
      return this.look([0, 1.55, 2.9], [0, 1.16, -1.5], 54);
    }
    // From here on the camera is where the passenger sits: the back in front, and what is on it.
    world.add(hull(stuff, light, 8, false));
    const far = -0.76;
    const x = PLACES[1]!;
    if (view === "screens" && shared && screens === 1) {
      for (let at = -5; at < 2; at++) row(at * 0.76, { screens: 0, power }, [1]);
      for (const z of [-1.1, -3.2]) { put(world, sharedShape.case(), stuff.dark, 0.98, 1.5, z); put(world, sharedShape.view(), stuff.film, 0.98, 1.5, z + 0.03, [0, 0, 0], false); }
      return this.look([0.72, 1.24, 0.4], [1.0, 1.24, -1.2], 48);
    }
    row(far, { screens: shared ? 0 : screens, power, ...(view === "food" || view === "wifi" ? { tray: "open" as const } : {}) }, [1]);
    if (view === "screens") return this.look([x - 0.1, 1.17, 0.12], [x + 0.03, 0.95, far + 0.42], 50);
    if (view === "power") {
      if (power) {
        const phone = tablet(stuff, true);
        phone.scale.setScalar(0.52);
        const shelf = table(stuff, 0);
        shelf.position.set(x, 0.735, far + 0.52);
        phone.position.set(x + 0.05, 0.747, far + 0.56);
        phone.rotation.x = -1.18;
        world.add(shelf, phone);
        put(world, cable(new Vector3(x - (power === 2 ? 0.055 : 0.022), 0.823, far + 0.393), new Vector3(x + 0.05, 0.75, far + 0.515)), stuff.linen);
      }
      return this.look([x - 0.09, 0.94, far + 0.83], [x + 0.015, 0.785, far + 0.42], 32);
    }
    const shelf = table(stuff, view === "food" ? cabin.food : 0);
    shelf.position.set(x, 0.72, far + 0.53);
    world.add(shelf);
    if (view === "wifi") {
      const made = tablet(stuff, cabin.wifi);
      made.position.set(x, 0.729, far + 0.53);
      world.add(made);
      return this.look([x - 0.12, 1.02, far + 1.1], [x, 0.81, far + 0.5], 32);
    }
    return this.look([x - 0.1, 1.12, far + 0.93], [x, 0.735, far + 0.5], 34);
  }

  dispose(): void {
    this.scene.environment?.dispose();
    for (const stuff of this.stuffs.values()) for (const each of Object.values(stuff)) each.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** The screen for everybody that hangs under the bins. */
const sharedShape = { case: () => shaped("sharedCase", () => new BoxGeometry(0.4, 0.25, 0.05)), view: () => shaped("sharedView", () => new BoxGeometry(0.37, 0.215, 0.004)) };

const MOST_KEPT = 160;
/** The camera is put away when nobody asked for a picture for a while. */
const IDLE = 20_000;
const taken = new Map<string, string>();
const waiting = new Map<string, { shot: Shot; tell: Set<(picture: string | null) => void> }>();
let studio: Studio | null = null;
let seats: SeatCamera | null = null;
let timer = 0;
let working = false;

export const takenPicture = (key: string): string | undefined => taken.get(key);
/** Takes a picture when its turn comes, one after the other, so that the page stays quick. Gives back how to call it off. */
export function askPicture(shot: Shot, tell: (picture: string | null) => void): () => void {
  const key = shotKey(shot);
  const asked = waiting.get(key) ?? { shot, tell: new Set() };
  asked.tell.add(tell);
  waiting.set(key, asked);
  if (!working) { working = true; window.setTimeout(work, 0); }
  return () => { asked.tell.delete(tell); if (!asked.tell.size) waiting.delete(key); };
}
function work(): void {
  const [next] = waiting;
  window.clearTimeout(timer);
  if (!next) { working = false; timer = window.setTimeout(() => { studio?.dispose(); studio = null; seats?.dispose(); seats = null; }, IDLE); return; }
  const [key, { shot, tell }] = next;
  waiting.delete(key);
  let picture: string | null = null;
  try {
    if (shot.seat) picture = (seats ??= new SeatCamera()).take(shot.seat, shot.colour);
    else picture = (studio ??= new Studio()).take(shot);
    taken.set(key, picture);
    if (taken.size > MOST_KEPT) taken.delete(taken.keys().next().value!);
  } catch (error) { console.error(error); }
  for (const each of tell) each(picture);
  window.setTimeout(work, 0);
}
