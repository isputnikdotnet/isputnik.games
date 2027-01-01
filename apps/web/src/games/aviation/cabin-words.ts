import { PRESETS, PRESETS_BEFORE, cabinIn, presetsIn, type SavedCabin } from "@isputnik/games-engine/aviation/airline/cabins";
import { modelOf } from "@isputnik/games-engine/aviation/airline/market";
import { FITTED_SINCE, SINCE } from "@isputnik/games-engine/aviation/airline/times";
import { t } from "./text";

const YEARS = [...Object.values(SINCE), ...Object.values(FITTED_SINCE)];
const EARLIER = [...PRESETS_BEFORE, ...YEARS.flatMap((year) => [...presetsIn(year - 1), ...presetsIn(year - 1, PRESETS_BEFORE)])];
/** A cabin by the name the player or the game gave it. */
export function cabinName(cabins: SavedCabin[], code: string | null): string {
  if (code === null) return t("fit.makers");
  const saved = cabins.find((each) => each.code === code);
  // A ready one of an earlier year had less in it, and keeps its name.
  const preset = PRESETS.find((each) => each.code === code) ?? EARLIER.find((each) => each.code === code);
  return saved?.name ?? (preset ? t(`fit.preset.${preset.id}`) : t("fit.other"));
}
/** The same for an aircraft: a cabin without a name is told from others by its seats. */
export function cabinNameOf(cabins: SavedCabin[], model: string): string {
  const name = cabinName(cabins, cabinIn(model));
  return name === t("fit.other") ? `${name} (${t("fit.seats", { count: modelOf(model).seats })})` : name;
}
