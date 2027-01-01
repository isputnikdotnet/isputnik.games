import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LookPage, PAINTS } from "../src/games/aviation/Paint";
import { readable } from "../src/games/aviation/scene/livery";

vi.mock("../src/games/aviation/Hangar", () => ({ PaintedAircraft: () => null }));
afterEach(cleanup);

const press = (name: string): void => { fireEvent.click(screen.getByRole("button", { name })); };

describe("an airline's name and colours", () => {
  it("are changed together, and only kept when saved", async () => {
    const onSave = vi.fn(async () => true);
    const onDirty = vi.fn();
    render(<LookPage name="Blue Heron" paint={PAINTS[0]!} onSave={onSave} onDirty={onDirty} />);
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Red Kite " } });
    fireEvent.click(screen.getAllByRole("button", { name: "Coral" })[1]!);
    fireEvent.change(screen.getByLabelText("Body: Any colour"), { target: { value: "#123456" } });
    expect(onDirty).toHaveBeenLastCalledWith(true);
    fireEvent.click(save);
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: "Red Kite", paint: { ...PAINTS[0]!, accent: "#ff7a59", base: "#123456" } }));
  });

  it("go back to what they were, and say when they can't be saved", async () => {
    render(<LookPage name="Blue Heron" paint={PAINTS[0]!} onSave={async () => false} onDirty={() => {}} />);
    press("Colours 12");
    expect(screen.getByRole("button", { name: "Colours 12" }).getAttribute("aria-pressed")).toBe("true");
    press("Save");
    expect(await screen.findByText("Unable to save. Try again.")).toBeTruthy();
    press("Undo changes");
    expect(screen.getByRole("button", { name: "Colours 1" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("leave the name on the aircraft readable", () => {
    expect(readable(PAINTS[0]!)).toBe(PAINTS[0]!.tail);
    expect(readable({ base: "#22252f", tail: "#22252f", accent: "#1b2a6b" })).toBe("#f7f9fa");
  });
});
