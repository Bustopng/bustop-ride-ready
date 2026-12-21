import { describe, expect, it } from "vitest";

import { formatTime, hoursByDay } from "@/lib/hours";

describe("working hours shown to customers", () => {
  it("shows times the way people say them", () => {
    expect(formatTime("08:00:00")).toBe("8am");
    expect(formatTime("17:30:00")).toBe("5:30pm");
    expect(formatTime("12:00")).toBe("12pm");
  });
  it("starts the week on Monday and marks days without hours as closed", () => {
    const week = hoursByDay([{ weekday: 1, start_time: "08:00:00", end_time: "18:00:00" }]);
    expect(week[0]).toEqual({ weekday: 1, label: "Monday", hours: "8am – 6pm" });
    expect(week[6]).toMatchObject({ label: "Sunday", hours: null });
  });
});
