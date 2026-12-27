import type { Livery } from "../engine/types.ts";
import type { Choice } from "./founding.ts";

/** The airline as it is kept: only what the player chose. */
export interface Airline {
  choice: Choice;
  name: string;
  paint: Omit<Livery, "title">;
}
