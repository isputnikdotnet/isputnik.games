import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { PlayerPhoto } from "../src/games/football/parts";
import { faceFor } from "../src/games/football/face";

describe("football player photo", () => {
  it("shows the uploaded photo, and the drawn face without one or when it is missing", () => {
    const none = render(<PlayerPhoto worldId="w1" player={{ id: 7, age: 24, photo: null }} size={24} />);
    expect(none.container.querySelector("img")).toBeNull();
    expect(none.container.querySelector("svg.fb-face")).not.toBeNull();
    const some = render(<PlayerPhoto worldId="w1" player={{ id: 7, age: 24, photo: "face_7.png" }} size={24} />);
    const img = some.container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/games/api/football/worlds/w1/pictures/face_7.png");
    fireEvent.error(img);
    expect(some.container.querySelector("img")).toBeNull();
    expect(some.container.querySelector("svg.fb-face")).not.toBeNull();
  });

  it("keeps a player's face, greys it with age, and varies it between players", () => {
    expect(faceFor("w1", 7, 24)).toEqual(faceFor("w1", 7, 24));
    const old = faceFor("w1", 7, 45);
    expect(["#a8a29a", "#dcd8d2"]).toContain(old.hair);
    expect(old.receding).toBe(2);
    expect(faceFor("w1", 7, 24).skin).toBe(old.skin);
    const looks = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(faceFor("w1", i, 25))));
    expect(looks.size).toBe(50);
  });
});
