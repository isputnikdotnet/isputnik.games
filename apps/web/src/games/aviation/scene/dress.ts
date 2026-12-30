import { engineOf } from "@isputnik/games-engine/aviation/design/catalog";
import type { Layout } from "@isputnik/games-engine/aviation/design/layout";
import type { Performance } from "@isputnik/games-engine/aviation/design/performance";
import type { Design } from "@isputnik/games-engine/aviation/design/types";

/** Gives the drawing its look. The figures were worked out without it and stay as
 *  they are: only what is drawn moves. */
export function dressed(design: Design, result: Performance): Performance {
  const { look } = design;
  if (!look || design.body === "blended") return result;
  const layout: Layout = { ...result.layout, look };
  const { radius: r } = layout;
  const half = design.span / 2;
  const under = look.deck === "double" ? r * 1.16 : r;
  if (look.fin) {
    layout.finHeight = look.fin;
    layout.finArea = look.fin ** 2 * (look.tTail || layout.tTail ? 0.8 : 0.72);
  }
  if (look.tTail) layout.tTail = true;
  const open = engineOf(design).open;
  if (look.fan && !(open && !look.blades)) {
    layout.nacelleRadius = look.fan * 0.62;
    layout.nacelleLength = look.fan * 1.85;
  }
  if (look.blades) {
    // A wing on the roof or under the cabin, and each engine in a long body on it.
    layout.wingY = r * (look.low ? -0.62 : 0.96);
    layout.dihedral = look.low ? 5 : 1.5;
    layout.leadingSlope = 0.05;
    layout.nacelleRadius = 0.66;
    layout.nacelleLength = look.longNacelle ? 8.2 : 4.9;
    const wide = look.propeller ?? 3.9;
    const z = Math.max(half * 0.3, r + wide / 2 + 0.45);
    const rise = Math.tan((layout.dihedral * Math.PI) / 180);
    const across = design.engines === 4 ? [z, z + wide + 0.5] : [z];
    layout.engines = across.flatMap((at) => [-1, 1].map((side) => ({ x: layout.wingX + at * layout.leadingSlope - 2.3, y: layout.wingY + (look.low ? at * rise + 0.15 : -0.12), z: side * at })));
    layout.mainGearZ = look.longNacelle || look.low ? z : r * 1.25;
    layout.ground = look.low ? Math.min(-r - 0.95, layout.engines[0]!.y - wide / 2 - 0.45) : -r - (look.longNacelle ? 1.25 : 0.95);
  } else if (look.fan && design.place === "wing" && !design.strut) {
    if (look.deck === "double") layout.wingY = -under * 0.62;
    const tan = Math.tan((layout.dihedral * Math.PI) / 180);
    layout.engines = layout.engines.map(({ z }) => {
      const reach = Math.max(Math.abs(z), r + layout.nacelleRadius * 1.5);
      // The newest fans are so large that they sit ahead of the wing, not under it.
      return { x: layout.wingX + reach * layout.leadingSlope - layout.nacelleLength * 0.82, y: layout.wingY + reach * tan - layout.nacelleRadius * (look.flat ? 0.95 : 1.05), z: Math.sign(z) * reach };
    });
    layout.ground = Math.min(-under - 0.42 * r ** 0.5 - 0.75, ...layout.engines.map(({ y }) => y - layout.nacelleRadius * 1.05 - 0.5));
  } else if (look.fan && design.place === "tail") {
    const x = design.length - layout.tailLength * 0.98 - layout.nacelleLength * 0.3;
    layout.engines = layout.engines.map(({ z }, at) => ({ x, y: r * 0.36, z: Math.sign(z) * (r * 0.95 + layout.nacelleRadius * (at < 2 ? 1.2 : 3.4)) }));
  }
  return { ...result, layout };
}
