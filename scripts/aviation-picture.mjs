// Makes a game picture of a side view: clears the haze round the aircraft, crops it,
// and writes <id>.webp and <id>-tail.webp (only the fin, to paint) in
// apps/web/src/games/aviation/pictures.
//   node <this file> <picture> <id>
// Run it from a folder that has sharp installed, such as isputnik.home.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sharp = createRequire(join(process.cwd(), "here.js"))("sharp");
// A fin's outline in parts of the picture's width and height, where it was drawn by
// hand. The others are found: what stands above the roof at the back.
const FINS = {
  pr150: [[0.672, 0.537], [0.688, 0.503], [0.705, 0.429], [0.771, 0.114], [0.830, 0.114], [0.787, 0.571], [0.742, 0.549]],
  ax180: [[0.779, 0.497], [0.805, 0.478], [0.822, 0.448], [0.832, 0.41], [0.918, 0.06], [0.98, 0.06], [0.98, 0.12], [0.9345, 0.522], [0.898, 0.514], [0.845, 0.503]]
};
const [source, id] = process.argv.slice(2);
if (!source || !id) throw new Error("Give a picture and the aircraft's id.");
const out = (name) => join(dirname(fileURLToPath(import.meta.url)), "../apps/web/src/games/aviation/pictures", name);
const WIDTH = 1200;
const HAZE = 60;

const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
for (let at = 3; at < data.length; at += 4) data[at] = data[at] <= HAZE ? 0 : Math.min(255, ((data[at] - HAZE) * 255) / (235 - HAZE));
// Only the largest thing in the picture is the aircraft.
const group = new Int32Array(width * height);
let best = 0, most = 0, next = 0;
for (let start = 0; start < group.length; start += 1) {
  if (group[start] || !data[start * 4 + 3]) continue;
  next += 1;
  const todo = [start];
  group[start] = next;
  let size = 0;
  while (todo.length) {
    const at = todo.pop();
    size += 1;
    for (const to of [at % width ? at - 1 : -1, (at + 1) % width ? at + 1 : -1, at - width, at + width]) if (to >= 0 && to < group.length && !group[to] && data[to * 4 + 3]) { group[to] = next; todo.push(to); }
  }
  if (size > most) { most = size; best = next; }
}
let [left, top, right, bottom] = [width, height, 0, 0];
group.forEach((each, at) => {
  if (each !== best) { data[at * 4 + 3] = 0; return; }
  const [x, y] = [at % width, Math.floor(at / width)];
  left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
});
const box = { left, top, width: right - left + 1, height: bottom - top + 1 };
const raw = { raw: { width, height, channels: 4 } };
const size = { width: WIDTH, withoutEnlargement: true };
await sharp(data, raw).extract(box).resize(size).webp({ quality: 88 }).toFile(out(`${id}.webp`));
const only = FINS[id] ? await cut(FINS[id]) : found();
await sharp(only, raw).extract(box).resize(size).webp({ quality: 60 }).toFile(out(`${id}-tail.webp`));
console.log(id, box);

function cut(fin) {
  const outline = fin.map(([x, y]) => `${x * width},${y * height}`).join(" ");
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${outline}"/></svg>`);
  return sharp(data, raw).composite([{ input: mask, blend: "dest-in" }]).raw().toBuffer();
}

function found() {
  const solid = (x, y) => data[(y * width + x) * 4 + 3] > 128;
  const topAt = (x, from = top) => { let y = from; while (y < bottom && !solid(x, y)) y += 1; return y; };
  const across = (part) => Math.round(left + (right - left) * part);
  // The roof is the height most columns behind the middle begin at: aerials and wing tips are few.
  const heights = new Map();
  for (let x = across(0.45); x < across(0.8); x += 1) heights.set(topAt(x), (heights.get(topAt(x)) ?? 0) + 1);
  const roof = [...heights].sort((one, two) => two[1] - one[1])[0][0];
  // Everything above it that hangs together with the highest point at the back.
  let start = across(0.75);
  for (let x = start; x <= right; x += 1) if (topAt(x) < topAt(start)) start = x;
  const mine = new Uint8Array(width * height);
  const todo = [topAt(start) * width + start];
  mine[todo[0]] = 1;
  let [front, back] = [width, 0];
  while (todo.length) {
    const at = todo.pop();
    const [x, y] = [at % width, Math.floor(at / width)];
    if (y === roof - 2) { front = Math.min(front, x); back = Math.max(back, x); }
    for (const to of [at - 1, at + 1, at - width, at + width]) if (!mine[to] && to < (roof - 1) * width && data[to * 4 + 3]) { mine[to] = 1; todo.push(to); }
  }
  // Behind the fin the body falls away, and the fin reaches down to it.
  const low = Math.min(roof + (roof - top) * 0.25, topAt(Math.min(right, back + 4), roof - 2));
  for (let x = front; x <= back; x += 1) for (let y = roof - 1; y < roof + (low - roof) * Math.max(0, (x - front) / (back - front) * 1.6 - 0.6); y += 1) mine[y * width + x] = 1;
  const only = Buffer.from(data);
  for (let at = 0; at < mine.length; at += 1) if (!mine[at]) only[at * 4 + 3] = 0;
  return only;
}
