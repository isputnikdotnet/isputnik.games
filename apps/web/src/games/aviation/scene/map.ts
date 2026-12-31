import type { GeometryCollection, GeometryObject, Topology } from "topojson-specification";

export interface Pin { id: string; name: string; lat: number; lon: number; chosen?: boolean; tone?: "flown" | "fought" | "faint";
  /** Three letters, shown where the name has no room. */
  code?: string;
  /** How many travel there, 1 to 5: the busiest are the largest dots. */
  size?: number }
/** A line from one place to another; a faint one is there, but doesn't ask to be looked at. */
export type Way = readonly [from: Pin, to: Pin, faint?: boolean];
/** What the map shows: its middle, and from how far (1 is the ground, 3.4 half the world). */
export interface Look { lat: number; lon: number; away: number }
type Spot = readonly [number, number];
interface Shape { path: Path2D; box: Box }
type Box = readonly [left: number, top: number, right: number, bottom: number];
const meet = (one: Box, two: Box): boolean => one[0] < two[2] && one[2] > two[0] && one[1] < two[3] && one[3] > two[1];
interface Name { text: string; at: Spot; wide: number; high: number }

const RADIANS = Math.PI / 180;
/** The poles are endlessly far away on this map, so it stops before them. */
const FARTHEST = 84;
const [TOP, BOTTOM] = [0.04, 0.745];
/** The world's width in pixels when it is as large as it gets. */
const LARGEST = 60000;
const BIGGER = 1.6;
const FLIES = 700;

/** Where a place is on the map of the world, which is 1 wide and 1 high. */
export function onMap(lat: number, lon: number): Spot {
  const up = Math.max(-FARTHEST, Math.min(FARTHEST, lat)) * RADIANS;
  return [lon / 360 + 0.5, 0.5 - Math.log(Math.tan(Math.PI / 4 + up / 2)) / (2 * Math.PI)];
}

/** A shore or line without the jump from 180 to -180. */
export function unrolled(ring: readonly (readonly number[])[]): [number, number][] {
  let shift = 0;
  return ring.map(([lon = 0, lat = 0], index) => {
    if (index) {
      const step = lon - ring[index - 1]![0]!;
      if (step > 180) shift -= 360;
      else if (step < -180) shift += 360;
    }
    return [lon + shift, lat];
  });
}

/** The shortest way between two places, as aircraft fly it: a curve on a flat map. */
export function shortest(from: Pick<Pin, "lat" | "lon">, to: Pick<Pin, "lat" | "lon">, steps = 48): [number, number][] {
  const at = ({ lat, lon }: Pick<Pin, "lat" | "lon">): [number, number, number] => [Math.cos(lat * RADIANS) * Math.cos(lon * RADIANS), Math.cos(lat * RADIANS) * Math.sin(lon * RADIANS), Math.sin(lat * RADIANS)];
  const [one, two] = [at(from), at(to)];
  const angle = Math.acos(Math.max(-1, Math.min(1, one[0] * two[0] + one[1] * two[1] + one[2] * two[2])));
  if (angle < 1e-6) return [[from.lon, from.lat], [to.lon, to.lat]];
  return unrolled(Array.from({ length: steps + 1 }, (_, step) => {
    const [a, b] = [Math.sin((1 - step / steps) * angle), Math.sin((step / steps) * angle)].map((part) => part / Math.sin(angle)) as [number, number];
    const [x, y, z] = [one[0] * a + two[0] * b, one[1] * a + two[1] * b, one[2] * a + two[2] * b];
    return [Math.atan2(y, x) / RADIANS, Math.atan2(z, Math.hypot(x, y)) / RADIANS];
  }));
}

function shapeOf(lines: readonly (readonly Spot[])[], closed: boolean): Shape {
  const path = new Path2D();
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines) {
    line.forEach(([lon, lat], index) => {
      const [x, y] = onMap(lat, lon);
      if (index) path.lineTo(x, y); else path.moveTo(x, y);
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    });
    if (closed) path.closePath();
  }
  return { path, box };
}

const rank = ({ chosen, tone, size = 0 }: Pin): number => (chosen ? 30 : tone === "flown" || tone === "fought" ? 20 : tone ? 0 : 10) + size;
/** From this size on, quieter airports show their letters too. */
const NEAR = 4200;
const COLOURS = ["sea", "land", "shore", "border", "names", "way"] as const;

/** A flat map of the world with pins on it: drag it, zoom it, pick a place. Draws only while something moves. */
export class FlatMap {
  private readonly canvas = document.createElement("canvas");
  private readonly host: HTMLElement;
  private readonly onPick: (id: string) => void;
  private readonly nameOf: (country: string) => string | null;
  private readonly watcher: ResizeObserver;
  private readonly fingers = new Map<number, Spot>();
  private land: Shape[] = [];
  private shores: Shape[] = [];
  private borders: Shape[] = [];
  private names: Name[] = [];
  private pins: { pin: Pin; at: Spot; button: HTMLButtonElement; label: HTMLSpanElement }[] = [];
  private lines: { path: Path2D; faint: boolean }[] = [];
  private middle: Spot = [0.55, 0.35];
  private size = 1000;
  private look: Look | null = null;
  private going = 0;
  private frame = 0;
  private gone = false;
  /** Someone moved the map: leave it where they put it. */
  private moved = false;

  constructor(host: HTMLElement, onPick: (id: string) => void, nameOf: (country: string) => string | null, label: string) {
    this.host = host;
    this.onPick = onPick;
    this.nameOf = nameOf;
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", label);
    host.prepend(this.canvas);
    this.canvas.addEventListener("pointerdown", this.down);
    this.canvas.addEventListener("pointermove", this.move);
    this.canvas.addEventListener("pointerup", this.up);
    this.canvas.addEventListener("pointercancel", this.up);
    host.addEventListener("wheel", this.wheel, { passive: false });
    this.canvas.addEventListener("dblclick", (event) => this.zoom(2, this.spotOf(event)));
    this.canvas.addEventListener("keydown", this.key);
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
    this.resize();
    void this.addWorld();
  }

  private async addWorld(): Promise<void> {
    const [{ feature, mesh }, { default: data }] = await Promise.all([import("topojson-client"), import("world-atlas/countries-50m.json")]);
    if (this.gone) return;
    const world = data as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
    // Nobody flies to Antarctica, and here it would be as wide as the world.
    const countries = feature(world, world.objects.countries).features.filter(({ properties }) => properties.name !== "Antarctica");
    for (const { geometry, properties } of countries) {
      const parts = geometry.type === "MultiPolygon" ? geometry.coordinates : geometry.type === "Polygon" ? [geometry.coordinates] : [];
      const shapes = parts.map((rings) => shapeOf(rings.map(unrolled), true));
      this.land.push(...shapes);
      const text = this.nameOf(properties.name);
      const area = ({ box }: Shape): number => (box[2] - box[0]) * (box[3] - box[1]);
      const at = shapes.reduce((best, each, index) => (area(each) > area(shapes[best]!) ? index : best), 0);
      if (text && shapes[at]) this.names.push({ text, at: middleOf(unrolled(parts[at]![0]!)), wide: shapes[at].box[2] - shapes[at].box[0], high: shapes[at].box[3] - shapes[at].box[1] });
    }
    // The largest countries are named first.
    this.names.sort((one, two) => two.wide * two.high - one.wide * one.high);
    const between = (filter: (one: GeometryObject, two: GeometryObject) => boolean): Shape[] => mesh(world, world.objects.countries, filter).coordinates
      // The edge of the data at 180 degrees is no shore.
      .filter((line) => line.every(([, lat = 0]) => lat > -62) && !line.every(([lon = 0]) => Math.abs(lon) > 179.9)).map((line) => shapeOf([unrolled(line)], false));
    this.shores = between((one, two) => one === two);
    this.borders = between((one, two) => one !== two);
    this.wake();
  }

  private readonly wake = (): void => {
    if (!this.frame && !this.gone) this.frame = requestAnimationFrame(this.draw);
  };

  /** Keeps the window full of world. */
  private place(middle: Spot, size: number): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.size = Math.min(LARGEST, Math.max(size, width, height / (BOTTOM - TOP)));
    const half = height / this.size / 2;
    this.middle = [((middle[0] % 1) + 1) % 1, Math.max(TOP + half, Math.min(BOTTOM - half, middle[1]))];
    this.wake();
  }

  private spotOf({ clientX, clientY }: { clientX: number; clientY: number }): Spot {
    const { left, top } = this.host.getBoundingClientRect();
    return [clientX - left - this.host.clientWidth / 2, clientY - top - this.host.clientHeight / 2];
  }

  /** Times larger or smaller; what is under the pointer stays there. */
  zoom(times: number, [x, y]: Spot = [0, 0]): void {
    this.going = 0;
    this.moved = true;
    const before = this.size;
    const { clientWidth: width, clientHeight: height } = this.host;
    const size = Math.min(LARGEST, Math.max(before * times, width, height / (BOTTOM - TOP)));
    this.place([this.middle[0] + x / before - x / size, this.middle[1] + y / before - y / size], size);
  }
  closer(): void { this.zoom(BIGGER); }
  farther(): void { this.zoom(1 / BIGGER); }

  private readonly wheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.zoom(Math.exp(-Math.max(-120, Math.min(120, event.deltaMode ? event.deltaY * 30 : event.deltaY)) * 0.0025), this.spotOf(event));
  };
  private readonly key = (event: KeyboardEvent): void => {
    const step = 80 / this.size;
    const way = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, Spot>)[event.key];
    if (way) this.place([this.middle[0] + way[0], this.middle[1] + way[1]], this.size);
    else if (event.key === "+" || event.key === "=") this.closer();
    else if (event.key === "-") this.farther();
    else return;
    this.going = 0;
    this.moved = true;
    event.preventDefault();
  };
  private readonly down = (event: PointerEvent): void => {
    this.going = 0;
    this.canvas.setPointerCapture(event.pointerId);
    this.fingers.set(event.pointerId, this.spotOf(event));
  };
  private readonly move = (event: PointerEvent): void => {
    const was = this.fingers.get(event.pointerId);
    if (!was) return;
    const now = this.spotOf(event);
    const other = [...this.fingers].find(([id]) => id !== event.pointerId)?.[1];
    this.fingers.set(event.pointerId, now);
    this.moved = true;
    // Two fingers move the map half as far each, and stretch it.
    const part = other ? 0.5 : 1;
    this.place([this.middle[0] - ((now[0] - was[0]) * part) / this.size, this.middle[1] - ((now[1] - was[1]) * part) / this.size], this.size);
    if (other) this.zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])), [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]);
  };
  private readonly up = (event: PointerEvent): void => { this.fingers.delete(event.pointerId); };

  /** How large the world is when so much of it is seen from so far. */
  private sizeFor({ lat, away }: Look): number {
    const { clientWidth: width, clientHeight: height } = this.host;
    const seen = Math.max(0.05, (away - 1) * 39.5);
    return Math.min((Math.min(width, height) * 360 * Math.cos(lat * RADIANS)) / seen, LARGEST);
  }

  /** Moves the view to a place. */
  goTo(look: Look): void {
    const first = this.look === null;
    this.look = look;
    this.moved = false;
    if (!this.host.clientWidth) return;
    const [x, y] = onMap(look.lat, look.lon);
    const size = this.sizeFor(look);
    if (first || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { this.place([x, y], size); return; }
    const from = { middle: this.middle, size: this.size };
    const turn = ((((x - from.middle[0]) % 1) + 1.5) % 1) - 0.5;
    const start = performance.now();
    const going = this.going = start || 1;
    const step = (time: number): void => {
      if (this.gone || this.going !== going) return;
      const part = Math.min(1, Math.max(0, (time - start) / FLIES));
      const ease = part * part * (3 - 2 * part);
      this.place([from.middle[0] + turn * ease, from.middle[1] + (y - from.middle[1]) * ease], from.size * (size / from.size) ** ease);
      if (part < 1) requestAnimationFrame(step);
      else this.going = 0;
    };
    requestAnimationFrame(step);
  }

  setPins(pins: readonly Pin[]): void {
    for (const { button } of this.pins) button.remove();
    this.pins = pins.map((pin) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `pin of-${pin.size ?? 3}${pin.chosen ? " chosen" : ""}${pin.tone ? ` ${pin.tone}` : ""}`;
      button.title = pin.name;
      const label = Object.assign(document.createElement("span"), { textContent: pin.name });
      button.append(document.createElement("i"), label);
      button.addEventListener("click", () => this.onPick(pin.id));
      button.addEventListener("pointerenter", () => { label.textContent = pin.name; });
      button.addEventListener("pointerleave", this.wake);
      // The same choices are in the lists beside the map.
      button.tabIndex = -1;
      this.host.append(button);
      return { pin, at: onMap(pin.lat, pin.lon), button, label };
    }).sort((one, two) => rank(two.pin) - rank(one.pin));
    this.wake();
  }

  setLines(lines: readonly Way[]): void {
    this.lines = lines.map(([from, to, faint]) => ({ path: shapeOf([shortest(from, to)], false).path, faint: faint === true })).sort((one, two) => Number(two.faint) - Number(one.faint));
    this.wake();
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * sharp);
    this.canvas.height = Math.round(height * sharp);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    // Until someone moves it, the map keeps showing what it was asked to.
    if (this.look && !this.moved && this.going) this.goTo(this.look);
    else if (this.look && !this.moved) this.place(onMap(this.look.lat, this.look.lon), this.sizeFor(this.look));
    else this.place(this.middle, this.size);
  }

  private readonly draw = (): void => {
    this.frame = 0;
    const { clientWidth: width, clientHeight: height } = this.host;
    const pen = this.canvas.getContext("2d");
    if (!pen || !width || !height) return;
    const style = getComputedStyle(this.host);
    const [sea, land, shore, border, names, way] = COLOURS.map((name) => style.getPropertyValue(`--map-${name}`).trim());
    const sharp = this.canvas.width / width;
    const { size, middle: [x, y] } = this;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = sea!;
    pen.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const [left, right, top, bottom] = [x - width / size / 2, x + width / size / 2, y - height / size / 2, y + height / size / 2];
    pen.lineJoin = "round";
    // The world goes on beyond its edge: once more on each side.
    const turns = [-1, 0, 1];
    const each = (shapes: readonly Shape[], act: (path: Path2D) => void): void => {
      for (const turn of turns) {
        pen.setTransform(size * sharp, 0, 0, size * sharp, (width / 2 - (x - turn) * size) * sharp, (height / 2 - y * size) * sharp);
        for (const { path, box } of shapes) if (box[0] + turn < right && box[2] + turn > left && box[1] < bottom && box[3] > top) act(path);
      }
    };
    pen.fillStyle = land!;
    each(this.land, (path) => pen.fill(path, "evenodd"));
    pen.lineWidth = 0.8 / size;
    pen.strokeStyle = shore!;
    each(this.shores, (path) => pen.stroke(path));
    pen.lineWidth = 1 / size;
    pen.strokeStyle = border!;
    each(this.borders, (path) => pen.stroke(path));

    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.fillStyle = names!;
    pen.font = "500 13px 'Segoe UI', Inter, system-ui, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const taken = this.placePins(width, height);
    for (const { text, at, wide, high } of this.names) {
      const half = pen.measureText(text).width / 2;
      if (high * size < 16 || half * 2 > wide * size * 0.95) continue;
      for (const turn of turns) {
        const [across, down] = [width / 2 + (at[0] + turn - x) * size, height / 2 + (at[1] - y) * size];
        const box: Box = [across - half, down - 8, across + half, down + 8];
        if (across + half < 0 || across - half > width || taken.some((other) => meet(box, other))) continue;
        taken.push(box);
        pen.fillText(text, across, down);
      }
    }

    pen.strokeStyle = way!;
    // A hundred lines at full strength would hide the land.
    const many = this.lines.filter(({ faint }) => !faint).length > 50;
    for (const turn of turns) {
      pen.setTransform(size * sharp, 0, 0, size * sharp, (width / 2 - (x - turn) * size) * sharp, (height / 2 - y * size) * sharp);
      for (const { path, faint } of this.lines) {
        pen.globalAlpha = faint ? 0.2 : many ? 0.45 : 0.9;
        pen.lineWidth = (faint ? 1 : many ? 1.3 : 1.7) / size;
        pen.stroke(path);
      }
    }
    pen.globalAlpha = 1;
  };

  /** Puts the pins where they belong, and says where a name would cover one of them. */
  private placePins(width: number, height: number): Box[] {
    const { size, middle } = this;
    const shown = this.pins.flatMap((each) => {
      const across = ((((each.at[0] - middle[0]) % 1) + 1.5) % 1) - 0.5;
      const [x, y] = [width / 2 + across * size, height / 2 + (each.at[1] - middle[1]) * size];
      each.button.hidden = x < -20 || y < -20 || x > width + 20 || y > height + 20;
      if (each.button.hidden) return [];
      each.button.style.transform = `translate(${x}px, ${y}px)`;
      return [{ ...each, x, y }];
    });
    // A name shows where it covers no other name and no pin that matters; three letters may still fit.
    const taken: { pin: Pin; box: Box }[] = shown.filter(({ pin }) => pin.tone !== "faint").map(({ pin, x, y }) => ({ pin, box: [x - 8, y - 8, x + 8, y + 8] }));
    const free = (pin: Pin, x: number, y: number, text: string): boolean => {
      const box: Box = [x + 8, y - 11, x + text.length * 7.6 + 24, y + 11];
      if (!pin.chosen && taken.some(({ pin: other, box: its }) => other !== pin && meet(box, its))) return false;
      taken.push({ pin, box });
      return true;
    };
    for (const { pin, button, label, x, y } of shown) {
      const text = (pin.tone !== "faint" ? [pin.name, pin.code] : size > NEAR || (pin.size ?? 3) > 3 ? [pin.code] : []).find((each) => each && free(pin, x, y, each));
      button.classList.toggle("quiet", !text);
      const says = text ?? pin.name;
      if (label.textContent !== says) label.textContent = says;
    }
    return taken.map(({ box }) => box);
  }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.watcher.disconnect();
    this.host.removeEventListener("wheel", this.wheel);
    for (const { button } of this.pins) button.remove();
    this.canvas.remove();
  }
}

/** The middle of a shape, by its area: a long thin tail doesn't pull a name away. */
function middleOf(ring: readonly Spot[]): Spot {
  let [area, x, y] = [0, 0, 0];
  const spots = ring.map(([lon, lat]) => onMap(lat, lon));
  spots.forEach(([bx, by], index) => {
    const [ax, ay] = spots[(index || spots.length) - 1]!;
    const cross = ax * by - bx * ay;
    area += cross; x += (ax + bx) * cross; y += (ay + by) * cross;
  });
  return area ? [x / (3 * area), y / (3 * area)] : spots[0]!;
}
