import { describe, expect, it } from "vitest";
import { sessionOptions } from "@/lib/hiring/session-slots";

const slot = (dayOfWeek: number, startTime: string, endTime: string) => ({
  dayOfWeek,
  startTime,
  endTime,
});

describe("sessionOptions", () => {
  it("spans back-to-back slots on a 30-minute grid with the exact duration", () => {
    const options = sessionOptions(
      [slot(3, "09:00", "10:00"), slot(3, "10:00", "11:00")],
      [],
      90
    );
    expect(options).toEqual([
      slot(3, "09:00", "10:30"),
      slot(3, "09:30", "11:00"),
    ]);
  });

  it("skips busy time, snaps odd starts forward, and drops windows too short", () => {
    expect(
      sessionOptions(
        [slot(4, "12:10", "14:00"), slot(5, "12:00", "13:00")],
        [slot(4, "13:30", "14:00")],
        60
      )
    ).toEqual([slot(4, "12:30", "13:30"), slot(5, "12:00", "13:00")]);
    expect(sessionOptions([slot(5, "12:00", "13:00")], [], 90)).toEqual([]);
  });
});
