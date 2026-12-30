import { PRESETS, cabinIn, presetsIn, type SavedCabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { SINCE } from "@isputnik/games-engine/aviation/airline/times";
import { t } from "./text";

const EARLIER = Object.values(SINCE).flatMap((year) => presetsIn(year - 1));
/** A cabin by the name the player or the game gave it. */
export function cabinName(cabins: SavedCabin[], code: string | null): string {
  if (code === null) return t("fit.makers");
  const saved = cabins.find((each) => each.code === code);
  // A ready one of an earlier year had less in it, and keeps its name.
  const preset = PRESETS.find((each) => each.code === code) ?? EARLIER.find((each) => each.code === code);
  return saved?.name ?? (preset ? t(`fit.preset.${preset.id}`) : t("fit.other"));
}
export const cabinNameOf = (cabins: SavedCabin[], model: string): string => cabinName(cabins, cabinIn(model));
