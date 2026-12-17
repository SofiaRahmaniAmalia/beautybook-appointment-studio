// Salon time: bookings are validated against this time zone in the database too.
export const SALON_TIME_ZONE = "Asia/Makassar";

export interface TimeRange {
  start_time: string;
  end_time: string;
}

export interface SlotInput {
  open: string;
  close: string;
  durationMinutes: number;
  booked: TimeRange[];
  stepMinutes?: number;
  /** Slots must start strictly after this minute of the day (used for today). */
  notBeforeMinutes?: number;
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
}

export function toTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Start times where the whole service fits inside opening hours and overlaps no booking. */
export function availableSlots(input: SlotInput): string[] {
  const step = input.stepMinutes ?? 30;
  const open = toMinutes(input.open);
  const close = toMinutes(input.close);
  const taken = input.booked.map((b) => [toMinutes(b.start_time), toMinutes(b.end_time)] as const);
  const slots: string[] = [];
  for (let start = open; start + input.durationMinutes <= close; start += step) {
    const end = start + input.durationMinutes;
    if (input.notBeforeMinutes !== undefined && start <= input.notBeforeMinutes) continue;
    if (taken.some(([s, e]) => s < end && e > start)) continue;
    slots.push(toTime(start));
  }
  return slots;
}

/** Current date (yyyy-MM-dd) and minute of the day at the salon. */
export function salonNow(now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SALON_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}
