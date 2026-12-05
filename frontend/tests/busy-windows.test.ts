import { describe, expect, it } from "vitest";
import {
  busyInSlot,
  freeGaps,
  overlapsBusy,
} from "@/lib/hiring/busy-windows";

const slot = { dayOfWeek: 1, startTime: "18:00", endTime: "21:00" };

describe("busy windows", () => {
  it("clips booked time to the slot and leaves touching edges free", () => {
    const busy = [
      { dayOfWeek: 1, startTime: "17:00", endTime: "18:30" },
      { dayOfWeek: 1, startTime: "19:30", endTime: "20:00" },
      { dayOfWeek: 3, startTime: "18:00", endTime: "21:00" },
    ];
    expect(busyInSlot(slot, busy)).toEqual([
      { dayOfWeek: 1, startTime: "18:00", endTime: "18:30" },
      { dayOfWeek: 1, startTime: "19:30", endTime: "20:00" },
    ]);
    expect(freeGaps(slot, busy)).toEqual([
      { dayOfWeek: 1, startTime: "18:30", endTime: "19:30" },
      { dayOfWeek: 1, startTime: "20:00", endTime: "21:00" },
    ]);
    expect(overlapsBusy({ dayOfWeek: 1, startTime: "18:30", endTime: "19:30" }, busy)).toBe(false);
    expect(overlapsBusy({ dayOfWeek: 1, startTime: "19:00", endTime: "19:45" }, busy)).toBe(true);
  });

  it("reports no free gap when the slot is fully booked", () => {
    const busy = [
      { dayOfWeek: 1, startTime: "18:00", endTime: "19:30" },
      { dayOfWeek: 1, startTime: "19:00", endTime: "21:00" },
    ];
    expect(freeGaps(slot, busy)).toEqual([]);
  });
});
