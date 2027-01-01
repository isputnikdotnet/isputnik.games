import { BoxGeometry, CylinderGeometry, Group, MeshPhysicalMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, type Material } from "three";
import type { Class, Item } from "@isputnik/games-engine/aviation/airline/service";
import { foodStuff, lathe, pad, plate, put, reading, rod, shaped, tablet, type Stuff } from "./cabin-parts";

// What is brought to a passenger, in metres. It stands on a table whose top is y = 0;
// the passenger sits at +z. Economy has plastic, business china, and first class the best.

const clear = new Map<string, MeshPhysicalMaterial>();
/** Coloured glass. */
function tinted(colour: string, opacity: number): MeshPhysicalMaterial {
  const key = `${colour}${opacity}`;
  let made = clear.get(key);
  if (!made) clear.set(key, (made = new MeshPhysicalMaterial({ color: colour, roughness: 0.06, transparent: opacity < 1, opacity, clearcoat: 1, clearcoatRoughness: 0.05 })));
  return made;
}
const FLAT: [number, number, number] = [Math.PI / 2, 0, 0];

/** Something round to eat, a little uneven. */
function bit(into: Group, size: number, colour: string, x: number, y: number, z: number, flat = 1, long = 1, turn = x * 40): void {
  const mesh = put(into, shaped("bit", () => new SphereGeometry(1, 24, 16)), foodStuff(colour), x, y, z, [0, turn, 0]);
  mesh.scale.set(size * long, size * flat, size);
}
function dish(into: Group, stuff: Stuff, size: number, x: number, z: number): void {
  const mesh = put(into, lathe("plate", [[0, 0], [0.056, 0], [0.074, 0.01], [0.1, 0.016], [0.099, 0.019], [0.072, 0.014], [0.054, 0.005], [0, 0.005]]), stuff.china, x, 0, z);
  mesh.scale.set(size, 1, size);
}
function bowl(into: Group, stuff: Stuff, x: number, z: number): void {
  put(into, lathe("bowl2", [[0, 0], [0.026, 0], [0.043, 0.033], [0.041, 0.034], [0.025, 0.004], [0, 0.004]]), stuff.china, x, 0, z);
}
function cutlery(into: Group, stuff: Stuff, x: number, z: number): void {
  for (const way of [0, 0.02]) { put(into, plate(0.007, 0.11, 0.003, 0.003), stuff.metal, x + way, 0.004, z + 0.03, FLAT); put(into, plate(0.017, 0.06, 0.003, 0.006), stuff.metal, x + way, 0.004, z - 0.045, FLAT); }
}
const beaker = (into: Group, stuff: Stuff, full: Material, x: number, z: number): void => {
  put(into, lathe("beaker", [[0, 0], [0.027, 0], [0.035, 0.088], [0.0335, 0.088], [0.0255, 0.003], [0, 0.003]]), stuff.glass, x, 0, z);
  put(into, shaped("beakerful", () => new CylinderGeometry(0.0315, 0.026, 0.056, 32)), full, x, 0.031, z);
};
const tumbler = (into: Group, stuff: Stuff, full: Material, x: number, z: number): void => {
  put(into, lathe("tumbler", [[0, 0], [0.031, 0], [0.034, 0.12], [0.0325, 0.12], [0.0295, 0.01], [0, 0.01]]), stuff.glass, x, 0, z);
  put(into, shaped("tumblerful", () => new CylinderGeometry(0.0315, 0.0295, 0.08, 32)), full, x, 0.051, z);
};
function can(into: Group, stuff: Stuff, colour: Material, x: number, z: number): void {
  put(into, lathe("can", [[0, 0.002], [0.024, 0], [0.031, 0.01], [0.032, 0.014], [0.032, 0.103], [0.027, 0.114]]), colour, x, 0, z);
  put(into, lathe("lid", [[0.0275, 0.113], [0.0278, 0.1165], [0.026, 0.1165], [0.025, 0.113], [0, 0.113]]), stuff.metal, x, 0, z);
  put(into, plate(0.012, 0.022, 0.0015, 0.005), stuff.metal, x, 0.1152, z + 0.006, FLAT);
}
function bottle(into: Group, stuff: Stuff, { high, glass, foil, label }: { high: number; glass: Material; foil: Material; label: Material }, x: number, z: number): void {
  const made = new Group();
  put(made, lathe("bottle", [[0, 0], [0.036, 0], [0.038, 0.006], [0.038, 0.18], [0.034, 0.202], [0.0175, 0.232], [0.0145, 0.25], [0.0145, 0.292], [0.0165, 0.294], [0.0165, 0.303], [0, 0.303]]), glass);
  put(made, lathe("foil", [[0.0158, 0.238], [0.0154, 0.25], [0.0154, 0.291], [0.0174, 0.293], [0.0174, 0.3045], [0, 0.305]]), foil);
  put(made, shaped("label", () => new CylinderGeometry(0.0384, 0.0384, 0.075, 40, 1, true, -1.25, 2.5)), label, 0, 0.1, 0);
  put(made, shaped("labelLine", () => new CylinderGeometry(0.0386, 0.0386, 0.012, 40, 1, true, -0.8, 1.6)), stuff.brass, 0, 0.113, 0);
  made.position.set(x, 0, z);
  made.scale.setScalar(high / 0.303);
  into.add(made);
}
function wineGlass(into: Group, stuff: Stuff, full: Material, x: number, z: number, narrow = false): void {
  if (narrow) {
    put(into, lathe("flute", [[0.03, 0], [0.03, 0.002], [0.004, 0.006], [0.0033, 0.075], [0.012, 0.092], [0.022, 0.13], [0.0215, 0.205], [0.0203, 0.205], [0.0208, 0.13], [0.011, 0.095], [0, 0.088]]), stuff.glass, x, 0, z);
    put(into, lathe("fluteful", [[0, 0.09], [0.0105, 0.096], [0.0203, 0.13], [0.0203, 0.175], [0, 0.175]]), full, x, 0, z);
    return;
  }
  put(into, lathe("wineglass", [[0.034, 0], [0.034, 0.002], [0.005, 0.006], [0.0035, 0.07], [0.014, 0.082], [0.036, 0.112], [0.038, 0.14], [0.031, 0.185], [0.03, 0.185], [0.0367, 0.14], [0.0345, 0.113], [0.013, 0.085], [0, 0.08]]), stuff.glass, x, 0, z);
  put(into, lathe("wine", [[0, 0.082], [0.0128, 0.087], [0.034, 0.114], [0.0358, 0.134], [0, 0.134]]), full, x, 0, z);
}
/** Headphones that lie on the table. */
function headphones(into: Group, stuff: Stuff, x: number, z: number, fine: Material): void {
  const made = new Group();
  put(made, shaped("band", () => new TorusGeometry(0.073, 0.0065, 14, 48, Math.PI)), fine, 0, 0.012, -0.012, [-Math.PI / 2, 0, 0]);
  for (const way of [-1, 1]) {
    put(made, shaped("ear", () => new CylinderGeometry(0.034, 0.034, 0.022, 36)), fine, way * 0.076, 0.034, 0.014, [0, 0, Math.PI / 2]);
    put(made, shaped("soft", () => new TorusGeometry(0.0245, 0.0105, 16, 36)), stuff.black, way * 0.062, 0.034, 0.014, [0, Math.PI / 2, 0]);
  }
  made.position.set(x, 0, z);
  made.rotation.y = 0.4;
  into.add(made);
}
function laptop(into: Group, stuff: Stuff, x: number, z: number): void {
  const made = new Group();
  put(made, plate(0.31, 0.215, 0.011, 0.012), stuff.metal, 0, 0.007, 0, FLAT);
  put(made, plate(0.27, 0.1, 0.002, 0.005), stuff.dark, 0, 0.0128, -0.035, FLAT, false);
  for (let row = 0; row < 5; row++) for (let key = 0; key < 13; key++) put(made, plate(0.0165, 0.0155, 0.0022, 0.002), stuff.black, -0.12 + key * 0.02, 0.0142, -0.075 + row * 0.0195, FLAT, false);
  put(made, plate(0.1, 0.06, 0.0015, 0.004), stuff.shell, 0, 0.0128, 0.065, FLAT, false);
  const lid = new Group();
  lid.position.set(0, 0.012, -0.105);
  lid.rotation.x = -0.3;
  put(lid, plate(0.31, 0.212, 0.007, 0.012), stuff.metal, 0, 0.106, -0.003);
  put(lid, plate(0.303, 0.205, 0.002, 0.009), stuff.black, 0, 0.106, 0.0012);
  put(lid, shaped("lidview", () => new PlaneGeometry(0.286, 0.184)), stuff.online, 0, 0.107, 0.0026, [0, 0, 0], false);
  made.add(lid);
  made.position.set(x, 0, z);
  into.add(made);
}
function perfume(into: Group, stuff: Stuff, x: number, z: number, colour: string, turn: number): void {
  const made = new Group();
  put(made, pad(0.056, 0.07, 0.03, 0.008, 0), tinted("#ffffff", 0.3), 0, 0.036, 0);
  put(made, pad(0.046, 0.048, 0.021, 0.006, 0), tinted(colour, 0.85), 0, 0.029, 0);
  put(made, rod(0.0095, 0.012), stuff.brass, 0, 0.076, 0);
  put(made, pad(0.026, 0.026, 0.026, 0.005, 0), stuff.black, 0, 0.095, 0);
  put(made, plate(0.03, 0.019, 0.001, 0.002), stuff.linen, 0, 0.034, 0.0156, [0, 0, 0], false);
  made.position.set(x, 0, z);
  made.rotation.y = turn;
  into.add(made);
}
function giftBox(into: Group, size: number, x: number, z: number, paper: Material, ribbon: Material): void {
  const made = new Group();
  put(made, pad(0.15, 0.068, 0.12, 0.004, 0), paper, 0, 0.034, 0);
  put(made, pad(0.156, 0.022, 0.126, 0.004, 0), paper, 0, 0.072, 0);
  put(made, shaped("ribbonlong", () => new BoxGeometry(0.018, 0.0845, 0.1272)), ribbon, 0, 0.0424, 0);
  put(made, shaped("ribbonwide", () => new BoxGeometry(0.1572, 0.0845, 0.018)), ribbon, 0, 0.0424, 0);
  for (const way of [-1, 1]) { const loop = put(made, shaped("loop", () => new TorusGeometry(0.019, 0.0062, 12, 32)), ribbon, way * 0.021, 0.097, 0, [0.5, 0, way * 0.5]); loop.scale.set(1.25, 0.72, 1.3); }
  put(made, pad(0.016, 0.014, 0.018, 0.005, 0.1), ribbon, 0, 0.092, 0);
  made.position.set(x, 0, z);
  made.rotation.y = 0.45;
  made.scale.setScalar(size);
  into.add(made);
}
/** A small bag with a zip, for a toothbrush and socks. */
function pouch(into: Group, stuff: Stuff, cloth: Material, x: number, z: number): void {
  const made = new Group();
  put(made, pad(0.19, 0.105, 0.06, 0.024, 0.3), cloth, 0, 0.056, 0, [-0.16, 0, 0]);
  put(made, rod(0.0028, 0.165), stuff.brass, 0, 0.083, 0.035, [0, 0, Math.PI / 2]);
  put(made, plate(0.008, 0.026, 0.003, 0.003), stuff.brass, 0.078, 0.07, 0.04, [-0.1, 0, 0]);
  made.position.set(x, 0, z);
  made.rotation.y = -0.22;
  into.add(made);
}
const napkin = (into: Group, stuff: Stuff, x: number, z: number): void => { put(into, pad(0.085, 0.012, 0.16, 0.005, 0.1), stuff.linen, x, 0.006, z); };

/** Everything for one picture, and how tall it stands. */
const SETS: Record<Item, Record<Class, (into: Group, stuff: Stuff) => void>> = {
  snack: {
    economy: (into, stuff) => {
      put(into, pad(0.15, 0.045, 0.11, 0.02, 0.5), stuff.cloth, -0.085, 0.022, 0, [0, 0.35, 0]);
      put(into, plate(0.075, 0.034, 0.002, 0.008), stuff.linen, -0.085, 0.056, 0, [-Math.PI / 2, 0, 0.35]);
      napkin(into, stuff, 0.085, 0.01);
      for (const [x, z] of [[0.07, -0.02], [0.1, 0.005], [0.075, 0.045]] as const) { bit(into, 0.026, "#b98a4e", x, 0.018, z, 0.26); for (let at = 0; at < 4; at++) bit(into, 0.0042, "#4a2a17", x + Math.cos(at * 1.7) * 0.014, 0.0245, z + Math.sin(at * 1.7) * 0.014, 0.6); }
    },
    business: (into, stuff) => {
      dish(into, stuff, 1.05, -0.065, 0.01);
      for (const [x, turn] of [[-0.1, 0.3], [-0.045, 0.5]] as const) {
        // Half a sandwich: bread, leaves, ham, cheese, bread.
        for (const [y, high, colour, wide] of [[0.02, 0.011, "#d9b27c", 1], [0.029, 0.005, "#5d9440", 1.08], [0.034, 0.005, "#d98a84", 1.02], [0.039, 0.004, "#f0c552", 1.05], [0.048, 0.012, "#c8944f", 1]] as const) put(into, pad(0.045 * wide, high, 0.085 * wide, high * 0.4, 0.1), foodStuff(colour), x, y, 0.01, [0, turn, 0]);
      }
      bowl(into, stuff, 0.1, -0.03);
      for (let at = 0; at < 16; at++) bit(into, 0.0085, at % 3 ? "#b8824a" : "#8d5a30", 0.1 + Math.cos(at * 2.4) * 0.007 * Math.sqrt(at), 0.034 + (at % 4) * 0.002, -0.03 + Math.sin(at * 2.4) * 0.007 * Math.sqrt(at), 0.8, 1.5, at);
      napkin(into, stuff, 0.12, 0.085);
    },
    first: (into, stuff) => {
      put(into, pad(0.3, 0.012, 0.11, 0.005, 0), stuff.china, -0.03, 0.006, 0.02);
      for (let at = 0; at < 4; at++) {
        const x = -0.135 + at * 0.07;
        put(into, shaped("toast", () => new CylinderGeometry(0.023, 0.023, 0.01, 32)), foodStuff("#c99a5a"), x, 0.017, 0.02);
        if (at % 2) { bit(into, 0.02, "#f5f0e2", x, 0.024, 0.02, 0.35); for (let egg = 0; egg < 12; egg++) bit(into, 0.0037, "#16171b", x + Math.cos(egg * 2.4) * 0.0035 * Math.sqrt(egg), 0.033, 0.02 + Math.sin(egg * 2.4) * 0.0035 * Math.sqrt(egg)); }
        else { bit(into, 0.02, "#ee8d62", x, 0.027, 0.02, 0.38, 1.05); bit(into, 0.006, "#4f8a35", x, 0.036, 0.02, 0.5, 1.8); }
      }
      bowl(into, stuff, 0.15, -0.07);
      for (let at = 0; at < 9; at++) bit(into, 0.0105, at % 3 ? "#6f7f34" : "#3c2b38", 0.15 + Math.cos(at * 2.4) * 0.009 * Math.sqrt(at), 0.034 + (at % 3) * 0.003, -0.07 + Math.sin(at * 2.4) * 0.009 * Math.sqrt(at), 1, 1.25, at);
      wineGlass(into, stuff, tinted("#e3bd62", 1), -0.14, -0.09, true);
    }
  },
  meal: {
    economy: (into, stuff) => {
      put(into, plate(0.35, 0.225, 0.008, 0.02), stuff.dark, 0, 0.004, 0, FLAT);
      // A box of foil with its food, and two little bowls of plastic.
      put(into, plate(0.17, 0.115, 0.03, 0.02, 0.006), stuff.metal, -0.07, 0.022, 0.03, FLAT);
      put(into, pad(0.155, 0.014, 0.1, 0.006, 0), foodStuff("#efe3c2"), -0.07, 0.02, 0.03);
      for (let at = 0; at < 5; at++) bit(into, 0.02, at % 2 ? "#9c5a2b" : "#84451f", -0.125 + (at % 3) * 0.022, 0.032, 0.012 + Math.floor(at / 3) * 0.035, 0.6, 1.2, at);
      for (let at = 0; at < 14; at++) bit(into, 0.0078, at % 3 ? "#4f8a35" : "#e08a2c", -0.048 + (at % 4) * 0.015, 0.031 + (at % 2) * 0.003, 0.0 + Math.floor(at / 4) * 0.018);
      bowl(into, stuff, 0.07, 0.06);
      for (let at = 0; at < 5; at++) bit(into, 0.013, at % 2 ? "#d8455a" : "#6aa244", 0.07 + Math.cos(at * 1.26) * 0.017, 0.033, 0.06 + Math.sin(at * 1.26) * 0.017, 0.7);
      bit(into, 0.03, "#c98f4d", 0.06, 0.026, -0.05, 0.62, 1.15);
      cutlery(into, stuff, 0.125, 0.02);
      beaker(into, stuff, tinted("#dff0f7", 0.5), 0.135, -0.07);
    },
    business: (into, stuff) => {
      dish(into, stuff, 1.2, -0.05, 0.03);
      for (let at = 0; at < 5; at++) put(into, pad(0.022, 0.03, 0.055, 0.011, 0.1), foodStuff(at % 2 ? "#8c4a2a" : "#73371e"), -0.095 + at * 0.019, 0.026, 0.05, [0, 0.25, 0.5]);
      for (let at = 0; at < 6; at++) put(into, rod(0.0042, 0.075), foodStuff("#5b8f3a"), -0.085 + at * 0.01, 0.022, 0.0, [0, 0.4, Math.PI / 2]);
      for (let at = 0; at < 4; at++) bit(into, 0.014, "#e6b765", -0.005 + (at % 2) * 0.022, 0.024, -0.005 + Math.floor(at / 2) * 0.022, 0.8, 1.2, at);
      bowl(into, stuff, 0.13, -0.06);
      for (let at = 0; at < 8; at++) bit(into, 0.014, ["#6aa244", "#d8455a", "#8fbf57"][at % 3]!, 0.13 + Math.cos(at * 2.4) * 0.008 * Math.sqrt(at), 0.034 + (at % 2) * 0.005, -0.06 + Math.sin(at * 2.4) * 0.008 * Math.sqrt(at), 0.5, 1.3, at);
      dish(into, stuff, 0.5, -0.17, -0.08); bit(into, 0.027, "#c98f4d", -0.17, 0.022, -0.08, 0.65, 1.2);
      napkin(into, stuff, 0.145, 0.06); cutlery(into, stuff, 0.135, 0.06);
      wineGlass(into, stuff, stuff.wine, 0.035, -0.11);
    },
    first: (into, stuff) => {
      dish(into, stuff, 1.35, -0.06, 0.04);
      put(into, pad(0.06, 0.03, 0.045, 0.014, 0.15), foodStuff("#7a3c20"), -0.075, 0.03, 0.04, [0, 0.4, 0]);
      bit(into, 0.03, "#ecd9a8", -0.02, 0.022, 0.025, 0.5, 1.2);
      for (let at = 0; at < 4; at++) put(into, rod(0.0036, 0.062), foodStuff("#5b8f3a"), -0.07 + at * 0.008, 0.049, 0.038, [0, 0.9 + at * 0.1, Math.PI / 2]);
      for (let at = 0; at < 7; at++) bit(into, 0.006 - at * 0.0005, "#8d1f2d", -0.12 + at * 0.013, 0.0165, 0.088 - Math.abs(at - 3) * 0.004, 0.3);
      // The silver lid that was just lifted off.
      put(into, lathe("cloche", [[0.078, 0], [0.08, 0.002], [0.079, 0.018], [0.07, 0.046], [0.05, 0.067], [0.02, 0.077], [0, 0.078]]), stuff.metal, 0.15, 0.001, -0.07);
      put(into, shaped("knob", () => new SphereGeometry(0.009, 20, 14)), stuff.brass, 0.15, 0.088, -0.07);
      napkin(into, stuff, 0.15, 0.085); cutlery(into, stuff, 0.14, 0.085);
      wineGlass(into, stuff, stuff.wine, -0.17, -0.09); wineGlass(into, stuff, tinted("#e6f3f8", 0.5), -0.1, -0.12);
    }
  },
  drinks: {
    economy: (into, stuff) => { can(into, stuff, stuff.leather, -0.07, -0.01); can(into, stuff, foodStuff("#e0862a"), -0.135, 0.02); beaker(into, stuff, foodStuff("#e8962e"), 0.025, 0.035); beaker(into, stuff, tinted("#dff0f7", 0.5), 0.11, 0.0); napkin(into, stuff, 0.1, 0.09); },
    business: (into, stuff) => {
      tumbler(into, stuff, foodStuff("#ef9a30"), -0.07, 0.03);
      put(into, shaped("slice", () => new CylinderGeometry(0.024, 0.024, 0.005, 32)), foodStuff("#f6b545"), -0.035, 0.118, 0.03, [Math.PI / 2, 0, 0.3]);
      bottle(into, stuff, { high: 0.2, glass: tinted("#a9d8e8", 0.45), foil: stuff.metal, label: stuff.linen }, 0.045, -0.04);
      tumbler(into, stuff, tinted("#dff0f7", 0.5), 0.12, 0.03);
      napkin(into, stuff, -0.16, 0.03);
    },
    first: (into, stuff) => {
      tumbler(into, stuff, tinted("#e4efb9", 0.6), -0.11, 0.0);
      for (let at = 0; at < 4; at++) put(into, pad(0.02, 0.02, 0.02, 0.004, 0), tinted("#f4fbff", 0.55), -0.11 + (at % 2 ? 0.009 : -0.009), 0.07 + at * 0.01, at % 3 ? 0.008 : -0.007, [at, at * 0.7, 0]);
      for (let at = 0; at < 3; at++) bit(into, 0.013, "#5f9c43", -0.105 + at * 0.007, 0.127 + at * 0.003, -0.01 + at * 0.008, 0.3, 1.5, at);
      // Coffee in a cup of china, with its saucer and spoon.
      dish(into, stuff, 0.78, 0.07, 0.03);
      put(into, lathe("coffeecup", [[0, 0.005], [0.022, 0.005], [0.027, 0.012], [0.039, 0.058], [0.0372, 0.058], [0.025, 0.014], [0, 0.012]]), stuff.china, 0.07, 0.004, 0.03);
      put(into, shaped("coffee", () => new CylinderGeometry(0.0352, 0.034, 0.003, 36)), foodStuff("#4b2a17"), 0.07, 0.055, 0.03);
      bit(into, 0.02, "#cfa57a", 0.07, 0.0565, 0.03, 0.06, 1.1);
      put(into, shaped("handle", () => new TorusGeometry(0.015, 0.0038, 12, 28)), stuff.china, 0.115, 0.037, 0.03);
      put(into, plate(0.006, 0.085, 0.003, 0.003), stuff.metal, 0.055, 0.02, 0.09, [Math.PI / 2, 0, 1.2]);
      for (const x of [0.17, 0.195]) put(into, pad(0.02, 0.012, 0.03, 0.003, 0.05), foodStuff("#4a2616"), x, 0.007, -0.03, [0, 0.4, 0]);
    }
  },
  alcohol: {
    economy: (into, stuff) => { bottle(into, stuff, { high: 0.185, glass: tinted("#2b1216", 0.95), foil: stuff.leather, label: stuff.linen }, -0.1, -0.02); beaker(into, stuff, stuff.wine, -0.015, 0.03); can(into, stuff, stuff.brass, 0.075, -0.015); beaker(into, stuff, foodStuff("#e0a02f"), 0.145, 0.035); bit(into, 0.031, "#fbf6e8", 0.145, 0.062, 0.035, 0.22, 1, 0); },
    business: (into, stuff) => { bottle(into, stuff, { high: 0.3, glass: tinted("#1d2f1c", 0.94), foil: stuff.leather, label: stuff.linen }, -0.1, -0.05); wineGlass(into, stuff, stuff.wine, 0.0, 0.02); wineGlass(into, stuff, tinted("#e6cf7c", 1), 0.09, -0.03); bowl(into, stuff, 0.16, 0.05); for (let at = 0; at < 12; at++) bit(into, 0.008, at % 3 ? "#b8824a" : "#8d5a30", 0.16 + Math.cos(at * 2.4) * 0.008 * Math.sqrt(at), 0.035, 0.05 + Math.sin(at * 2.4) * 0.008 * Math.sqrt(at), 0.8, 1.5, at); },
    first: (into, stuff) => {
      put(into, lathe("bucket", [[0, 0], [0.058, 0], [0.066, 0.006], [0.084, 0.15], [0.089, 0.153], [0.089, 0.158], [0.082, 0.158], [0.064, 0.012], [0, 0.01]]), stuff.metal, -0.11, 0, -0.05);
      for (let at = 0; at < 22; at++) put(into, pad(0.026, 0.026, 0.026, 0.005, 0), tinted("#eaf6fc", 0.6), -0.11 + Math.cos(at * 2.4) * 0.0145 * Math.sqrt(at), 0.148 + (at % 3) * 0.006, -0.05 + Math.sin(at * 2.4) * 0.0145 * Math.sqrt(at), [at, at * 0.7, at * 0.3]);
      const cold = new Group();
      bottle(cold, stuff, { high: 0.3, glass: tinted("#1f3a22", 0.95), foil: stuff.brass, label: stuff.linen }, 0, 0);
      cold.position.set(-0.118, 0.05, -0.05);
      cold.rotation.z = 0.2;
      into.add(cold);
      for (const [x, z] of [[0.045, 0.02], [0.115, -0.03]] as const) wineGlass(into, stuff, tinted("#e8b94e", 1), x, z, true);
      dish(into, stuff, 0.55, 0.17, 0.06); for (let at = 0; at < 3; at++) { bit(into, 0.015, "#c9283a", 0.152 + at * 0.02, 0.022, 0.06 + (at % 2) * 0.012, 1.1); bit(into, 0.008, "#4f8a35", 0.152 + at * 0.02, 0.037, 0.06 + (at % 2) * 0.012, 0.3, 1.3); }
    }
  },
  films: { economy: (into, stuff) => headphones(into, stuff, 0, 0.02, stuff.dark), business: (into, stuff) => headphones(into, stuff, 0.11, 0.05, stuff.shell), first: (into, stuff) => { headphones(into, stuff, 0.14, 0.05, stuff.brass); bowl(into, stuff, -0.13, 0.04); for (let at = 0; at < 20; at++) bit(into, 0.0105, at % 4 ? "#f6ecd0" : "#eecf82", -0.13 + Math.cos(at * 2.4) * 0.008 * Math.sqrt(at), 0.035 + (at % 4) * 0.004, 0.04 + Math.sin(at * 2.4) * 0.008 * Math.sqrt(at), 0.85, 1.15, at); } },
  wifi: { economy: (into, stuff) => into.add(tablet(stuff, true)), business: (into, stuff) => laptop(into, stuff, 0, 0.02), first: (into, stuff) => { laptop(into, stuff, -0.05, 0.0); const phone = tablet(stuff, true); phone.scale.setScalar(0.55); phone.position.set(0.17, 0.006, 0.07); phone.rotation.set(-1.18, -0.25, 0); into.add(phone); } },
  gifts: {
    economy: (into, stuff) => { giftBox(into, 0.85, -0.075, -0.01, stuff.linen, stuff.leather); perfume(into, stuff, 0.06, 0.02, "#e6a6b4", -0.2); perfume(into, stuff, 0.13, -0.025, "#e3b768", 0.25); },
    business: (into, stuff) => { pouch(into, stuff, stuff.cloth, -0.09, -0.01); perfume(into, stuff, 0.06, 0.01, "#e3b768", -0.2); put(into, lathe("tube", [[0, 0], [0.0125, 0], [0.0125, 0.02], [0.0155, 0.022], [0.0165, 0.08], [0, 0.088]]), stuff.china, 0.115, 0, 0.045); giftBox(into, 0.7, 0.155, -0.065, stuff.linen, stuff.brass); },
    first: (into, stuff) => { giftBox(into, 1.15, -0.11, -0.03, stuff.leather, stuff.brass); pouch(into, stuff, stuff.leather, 0.11, -0.06); perfume(into, stuff, 0.02, 0.05, "#e3b768", -0.15); perfume(into, stuff, 0.1, 0.07, "#8fb7d6", 0.3); }
  }
};

/** The table with what is served, and for business and first class what is around it. Its top is at y = 0. */
export function served(stuff: Stuff, item: Item, kind: Class): Group {
  const made = new Group();
  const cloth = item === "meal" || item === "snack" || item === "alcohol";
  if (kind === "economy") {
    put(made, plate(0.41, 0.265, 0.017, 0.024), stuff.shell, 0, -0.009, 0, FLAT);
    for (const way of [-1, 1]) put(made, plate(0.022, 0.2, 0.012, 0.006), stuff.metal, way * 0.2, -0.021, -0.16, FLAT);
  } else {
    const first = kind === "first";
    put(made, pad(0.62, 0.03, 0.4, 0.012, 0), first ? stuff.wood : stuff.dark, 0, -0.016, 0);
    if (cloth) put(made, plate(0.5, 0.33, 0.004, 0.006), stuff.linen, 0, 0.0005, 0, FLAT);
    // The wall in front of the seat.
    put(made, pad(1.5, 1.3, 0.06, 0.02, 0), first ? stuff.wood : stuff.shell, 0, -0.1, -0.34);
    if (item === "films") {
      const wide = first ? 0.66 : 0.46;
      put(made, plate(wide + 0.03, wide * 0.58 + 0.03, 0.024, 0.014), stuff.black, 0, 0.05 + wide * 0.31, -0.3);
      put(made, shaped(`served${wide}`, () => new PlaneGeometry(wide, wide * 0.58)), stuff.film, 0, 0.05 + wide * 0.31, -0.2865, [0, 0, 0], false);
    } else {
      put(made, pad(1.1, 0.5, 0.05, 0.022, 0.06), stuff.leather, 0, 0.3, -0.31);
      if (first) { const lamp = reading(stuff); lamp.position.set(0.26, 0, -0.14); made.add(lamp); }
    }
  }
  const things = new Group();
  if (cloth && kind !== "economy") things.position.y = 0.003;
  SETS[item][kind](things, stuff);
  made.add(things);
  return made;
}
