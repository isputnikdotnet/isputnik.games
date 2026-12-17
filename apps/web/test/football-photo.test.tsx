import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { PlayerPhoto } from "../src/games/football/parts";

describe("football player photo", () => {
  it("asks for the picture only when the roster named one, and hides a missing one", () => {
    const none = render(<PlayerPhoto worldId="w1" player={{ id: 7, photo: null }} size={24} />);
    expect(none.container.querySelector("img")).toBeNull();
    const some = render(<PlayerPhoto worldId="w1" player={{ id: 7, photo: "face_7.png" }} size={24} />);
    const img = some.container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/games/api/football/worlds/w1/players/7/photo");
    fireEvent.error(img);
    expect(some.container.querySelector("img")).toBeNull();
  });
});
