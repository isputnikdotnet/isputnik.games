import { PRESETS, cabinIn, type SavedCabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { t } from "./text";

/** A cabin by the name the player or the game gave it. */
export function cabinName(cabins: SavedCabin[], code: string | null): string {
  if (code === null) return t("fit.makers");
  const saved = cabins.find((each) => each.code === code);
  const preset = PRESETS.find((each) => each.code === code);
  return saved?.name ?? (preset ? t(`fit.preset.${preset.id}`) : t("fit.other"));
}
export const cabinNameOf = (cabins: SavedCabin[], model: string): string => cabinName(cabins, cabinIn(model));
