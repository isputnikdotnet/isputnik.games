import { lookOf, type SeatLook, type SeatLooks } from "@isputnik/games-engine/aviation/airline/seats";
import type { CabinClass } from "@isputnik/games-engine/aviation/airline/cabins";

/** What the seats in a picture are made of. */
export interface Trim { fabric: string; accent: string; shell: string; logo: boolean; /** A colour from the tail: too bright for cloth as it is. */ own: boolean }
export const SHELL_COLOURS: Record<SeatLook["shell"], string> = { light: "#b3b8bd", white: "#e6e8ea", sand: "#bfae90", dark: "#42484f" };
export const trimFrom = (look: SeatLook, paint: { tail: string; accent: string }): Trim =>
  ({ fabric: look.own ? paint.tail : look.fabric, accent: look.own ? paint.accent : look.accent, shell: SHELL_COLOURS[look.shell], logo: look.logo, own: look.own });
export const trimOf = (looks: SeatLooks, kind: CabinClass, paint: { tail: string; accent: string }): Trim => trimFrom(lookOf(looks, kind), paint);
