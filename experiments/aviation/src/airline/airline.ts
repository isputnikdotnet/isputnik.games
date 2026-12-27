import type { Livery } from "../engine/types.ts";
import type { Choice } from "./founding.ts";
import type { State } from "./game.ts";

/** The airline as it is kept: what the player chose, and how it stands. */
export interface Airline {
  choice: Choice;
  name: string;
  paint: Omit<Livery, "title">;
  state: State;
}
