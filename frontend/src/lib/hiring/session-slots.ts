import { freeGaps, type WeeklyTimeWindow } from "./busy-windows";

/** Session start times snap to this grid (e.g. 09:00, 09:30, 10:00). */
export const SESSION_STEP_MINUTES = 30;

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const sessionKey = (window: WeeklyTimeWindow) =>
  `${window.dayOfWeek}-${window.startTime}`;

/** Back-to-back availability on one day is one block; the server merges it the same way. */
function mergedBlocks(availability: readonly WeeklyTimeWindow[]) {
  const sorted = [...availability].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
  );
  const blocks: WeeklyTimeWindow[] = [];
  for (const slot of sorted) {
    const last = blocks.at(-1);
    if (last && last.dayOfWeek === slot.dayOfWeek && slot.startTime <= last.endTime) {
      if (slot.endTime > last.endTime) last.endTime = slot.endTime;
    } else
      blocks.push({
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
  }
  return blocks;
}

/** Every free session of exactly `durationMinutes`, starting on the 30-minute grid. */
export function sessionOptions(
  availability: readonly WeeklyTimeWindow[],
  busy: readonly WeeklyTimeWindow[],
  durationMinutes: number
): WeeklyTimeWindow[] {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) return [];
  return mergedBlocks(availability).flatMap((block) =>
    freeGaps(block, busy).flatMap((gap) => {
      const end = toMinutes(gap.endTime);
      const first =
        Math.ceil(toMinutes(gap.startTime) / SESSION_STEP_MINUTES) *
        SESSION_STEP_MINUTES;
      const options: WeeklyTimeWindow[] = [];
      for (let start = first; start + durationMinutes <= end; start += SESSION_STEP_MINUTES)
        options.push({
          dayOfWeek: gap.dayOfWeek,
          startTime: toTime(start),
          endTime: toTime(start + durationMinutes),
        });
      return options;
    })
  );
}
