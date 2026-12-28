import type { Livery } from "../design/types.js";
import type { Choice } from "./founding.js";
import type { State } from "./game.js";

/** The airline as it is kept: what the player chose, and how it stands. */
export interface Airline {
  choice: Choice;
  name: string;
  paint: Omit<Livery, "title">;
  state: State;
}
