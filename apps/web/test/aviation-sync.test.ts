import { beforeEach, expect, it, vi } from "vitest";
import type { State } from "@isputnik/games-engine/aviation/airline/game";
import { ApiError, apiFetch } from "../src/api";
import { RETRY, Sender } from "../src/games/aviation/server";
import { ranked } from "../src/games/aviation/FamilyDialog";
import type { FamilyAirline } from "../src/games/aviation/server";

vi.mock("../src/api", async () => ({ ...(await vi.importActual<typeof import("../src/api")>("../src/api")), apiFetch: vi.fn() }));
const call = vi.mocked(apiFetch);
const at = (month: number, cash: number): State => ({ month, cash }) as State;
const sent = (nth: number): { revision: number; decisions: unknown[] } => JSON.parse(call.mock.calls[nth]![1]!.body as string) as never;
const later = (): Promise<void> => new Promise((done) => setTimeout(done, 20));
const make = () => { const moved = vi.fn(); const waiting = vi.fn(); return { moved, waiting, sender: new Sender("a1", 4, moved, waiting) }; };
const pass = { do: "pass", months: 1 } as const;

beforeEach(() => { call.mockReset(); RETRY.ms = 1; });

it("sends decisions in order, and what piled up in one go", async () => {
  const { moved, sender } = make();
  call.mockResolvedValueOnce({ revision: 5, month: 1, cash: 10 }).mockResolvedValueOnce({ revision: 6, month: 3, cash: 12 });
  sender.push(pass, at(1, 10));
  sender.push(pass, at(2, 11));
  sender.push(pass, at(3, 12 + 1e-9));
  await later();
  expect(call).toHaveBeenCalledTimes(2);
  expect([sent(0).revision, sent(0).decisions.length, sent(1).revision, sent(1).decisions.length]).toEqual([4, 1, 5, 2]);
  expect(moved).not.toHaveBeenCalled();
});

it("keeps trying without a connection, and loses nothing", async () => {
  const { moved, waiting, sender } = make();
  call.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockRejectedValueOnce(new ApiError(502, "Bad gateway")).mockResolvedValueOnce({ revision: 5, month: 1, cash: 10 });
  sender.push(pass, at(1, 10));
  await later();
  await later();
  expect(call).toHaveBeenCalledTimes(3);
  expect(sent(2).decisions).toEqual([pass]);
  expect(waiting.mock.calls.map(([is]) => is as boolean)).toEqual([true, true, false]);
  expect(moved).not.toHaveBeenCalled();
});

it("carries on when only the server's answer was lost", async () => {
  const { moved, sender } = make();
  call.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockRejectedValueOnce(new ApiError(409, "moved on"))
    .mockResolvedValueOnce({ airline: { id: "a1", revision: 5, state: at(1, 10) } }).mockResolvedValueOnce({ revision: 6, month: 2, cash: 11 });
  sender.push(pass, at(1, 10));
  await later();
  await later();
  sender.push(pass, at(2, 11));
  await later();
  expect(sent(3).revision).toBe(5);
  expect(moved).not.toHaveBeenCalled();
});

it("says so when the airline is another one now", async () => {
  const { moved, sender } = make();
  call.mockRejectedValueOnce(new ApiError(409, "moved on")).mockResolvedValueOnce({ airline: { id: "a1", revision: 9, state: at(7, 3) } });
  sender.push(pass, at(1, 10));
  await later();
  expect(moved).toHaveBeenCalledTimes(1);
  const other = make();
  call.mockResolvedValueOnce({ revision: 5, month: 1, cash: 99 });
  other.sender.push(pass, at(1, 10));
  await later();
  expect(other.moved).toHaveBeenCalledTimes(1);
});

it("ranks each member's best airline at the time asked for", () => {
  const airline = (id: string, owner: string, worth: number, years: Record<string, number>, ended = false) => ({ id, owner: { id: owner, name: owner }, worth, years, ended }) as FamilyAirline;
  const all = [airline("a", "mum", 50, { 1: 5 }), airline("b", "mum", 90, { 1: 20, 3: 40 }, true), airline("c", "dad", 60, { 1: 10 })];
  expect(ranked(all, 0).map(({ airline: { id } }) => id)).toEqual(["c", "a"]);
  expect(ranked(all, 1).map(({ airline: { id }, worth }) => [id, worth])).toEqual([["b", 20], ["c", 10]]);
  expect(ranked(all, 10)).toEqual([]);
});
