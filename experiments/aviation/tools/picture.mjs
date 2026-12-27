// Makes a game picture of a side view: clears the haze round the aircraft, crops it,
// and writes <id>.webp and <id>-tail.webp (only the fin, to paint) in src/pictures.
//   node <this file> <picture> <id>
// Run it from a folder that has sharp installed, such as isputnik.home.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sharp = createRequire(join(process.cwd(), "here.js"))("sharp");
// The fin's outline in each source picture, in parts of its width and height.
const FINS = {
  ax180: [[0.779, 0.497], [0.805, 0.478], [0.822, 0.448], [0.832, 0.41], [0.918, 0.06], [0.98, 0.06], [0.98, 0.12], [0.9345, 0.522], [0.898, 0.514], [0.845, 0.503]]
};
const [source, id] = process.argv.slice(2);
if (!source || !FINS[id]) throw new Error("Give a picture and an id whose fin is in FINS.");
const out = (name) => join(dirname(fileURLToPath(import.meta.url)), "../src/pictures", name);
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
await sharp(data, raw).extract(box).resize({ width: WIDTH }).webp({ quality: 88 }).toFile(out(`${id}.webp`));
const outline = FINS[id].map(([x, y]) => `${x * width},${y * height}`).join(" ");
const fin = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${outline}"/></svg>`);
const only = await sharp(data, raw).composite([{ input: fin, blend: "dest-in" }]).raw().toBuffer();
await sharp(only, raw).extract(box).resize({ width: WIDTH }).webp({ quality: 60 }).toFile(out(`${id}-tail.webp`));
console.log(id, box);
