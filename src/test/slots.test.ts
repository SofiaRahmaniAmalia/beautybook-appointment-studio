import { describe, expect, it } from "vitest";

import { availableSlots, salonNow } from "@/lib/slots";

describe("availableSlots", () => {
  it("only offers times where the service ends before closing", () => {
    const slots = availableSlots({ open: "09:00", close: "11:00", durationMinutes: 60, booked: [] });
    expect(slots).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("hides times that overlap an existing booking", () => {
    const slots = availableSlots({
      open: "09:00:00",
      close: "12:00:00",
      durationMinutes: 60,
      booked: [{ start_time: "10:00:00", end_time: "11:00:00" }],
    });
    expect(slots).toEqual(["09:00", "11:00"]);
  });

  it("hides times that have already passed today", () => {
    const slots = availableSlots({
      open: "09:00",
      close: "11:00",
      durationMinutes: 30,
      booked: [],
      notBeforeMinutes: 9 * 60 + 30,
    });
    expect(slots).toEqual(["10:00", "10:30"]);
  });
});

describe("salonNow", () => {
  it("reads the clock in the salon's time zone (UTC+8)", () => {
    expect(salonNow(new Date("2026-12-17T17:15:00Z"))).toEqual({ date: "2026-12-18", minutes: 75 });
  });
});
