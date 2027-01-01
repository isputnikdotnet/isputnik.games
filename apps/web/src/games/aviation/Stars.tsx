import { Star } from "lucide-react";
import { t } from "./text";

export function Stars({ value, label }: { value: number; label: string }) {
  const on = Math.round(value);
  return <span className="stars" role="img" aria-label={t("fit.stars", { label, value: on })}>{[1, 2, 3, 4, 5].map((each) => <Star key={each} className={each <= on ? "on" : undefined} aria-hidden />)}</span>;
}
