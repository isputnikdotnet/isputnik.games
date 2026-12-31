import { CREWS_SAVE, SMALL_SEATS, markOf, type MarkKind, type StepId } from "@isputnik/games-engine/aviation/airline/progress";
import { sum } from "./airline-money";
import { t } from "./text";
import { whole } from "./words";

export const stepTitle = (id: StepId): string => t(`progress.step.${id}.title`);
export const stepText = (id: StepId): string => t(`progress.step.${id}.text`, { percent: Math.round(CREWS_SAVE * 100), seats: SMALL_SEATS });
export const amountOfMark = (kind: MarkKind, value: number): string => (kind === "profit" ? sum(value) : whole(value));
/** A milestone in the news. */
export function markWords(id: string): string {
  const mark = markOf(id);
  return mark ? t(`progress.mark.${mark.kind}`, { value: amountOfMark(mark.kind, mark.count) }) : "";
}
