// Working hours. Weekdays are numbered as in the database: 0 = Sunday … 6 = Saturday.
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
/** Display order: the working week starts on Monday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** "08:00:00" → "8am", "17:30" → "5:30pm". */
export function formatTime(time: string): string {
  const [h = "0", m = "00"] = time.split(":");
  const hour = Number(h);
  const suffix = hour >= 12 ? "pm" : "am";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return m === "00" ? `${display}${suffix}` : `${display}:${m}${suffix}`;
}

export type Slot = { weekday: number; start_time: string; end_time: string };

export function hoursByDay(slots: Slot[]): { weekday: number; label: string; hours: string | null }[] {
  return WEEK_ORDER.map((weekday) => {
    const day = slots
      .filter((s) => s.weekday === weekday)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
    return {
      weekday,
      label: WEEKDAYS[weekday] ?? "",
      hours: day.length ? day.map((s) => `${formatTime(s.start_time)} – ${formatTime(s.end_time)}`).join(", ") : null,
    };
  });
}
