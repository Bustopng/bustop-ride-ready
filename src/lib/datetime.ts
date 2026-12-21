// Dates and times are always shown in the provider's time zone, so an appointment reads the same for both sides.

/** "2026-12-21" for the given instant in the given time zone. */
export function dateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export type DayOption = { key: string; weekday: string; day: string; month: string };

/** The next `count` calendar days in the provider's time zone, starting today. */
export function upcomingDays(timeZone: string, count = 14, now = new Date()): DayOption[] {
  const days: DayOption[] = [];
  const part = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(date);
  // Step in 12-hour hops so a daylight-saving change never skips a day; duplicates are dropped.
  for (let i = 0; days.length < count && i < count * 2 + 2; i++) {
    const date = new Date(now.getTime() + i * 12 * 60 * 60 * 1000);
    const key = dateKey(date, timeZone);
    if (days.some((d) => d.key === key)) continue;
    days.push({
      key,
      weekday: part(date, { weekday: "short" }),
      day: part(date, { day: "numeric" }),
      month: part(date, { month: "short" }),
    });
  }
  return days;
}

/** "9:30am" */
export function formatClock(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(iso))
    .replace(/\s/g, "")
    .replace(":00", "")
    .toLowerCase();
}

/** "Mon 21 Dec" */
export function formatDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short" })
    .format(new Date(iso))
    .replace(",", "");
}

/** "Mon 21 Dec, 9:30am" */
export function formatDayTime(iso: string, timeZone: string): string {
  return `${formatDay(iso, timeZone)}, ${formatClock(iso, timeZone)}`;
}
