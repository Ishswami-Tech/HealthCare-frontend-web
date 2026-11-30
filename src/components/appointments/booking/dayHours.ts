/**
 * The picked day's consultation hours for the pill beside "Available slots" (pure).
 *
 * Built from the day's slots (free and booked), not from `workingHours`: the backend's
 * `workingHours` is the outer span of every session, so it hides a lunch break and, for video
 * visits, the clinic's narrower video window. The slots already follow both.
 */
// Relative + .ts so `node --test` can load them (no path aliases there).
import { slotToMinutes } from "./clinicHours.ts";
import { formatSlotLabel } from "./format.ts";

export interface DayHoursWindow {
  /** Minutes after midnight (IST). */
  start: number;
  end: number;
}

const IST_OFFSET_MINUTES = 330;
/** A gap between slots of at least this long is a break (lunch), not a missing slot. */
const BREAK_MINUTES = 60;
/** Slot length when the day has a single slot and nothing to measure it from. */
const DEFAULT_SLOT_MINUTES = 30;

function slotList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** The availability record, plain or wrapped in `data` (one or two levels). */
function availabilityRecord(availability: unknown): Record<string, unknown> | null {
  let node: unknown = availability;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!node || typeof node !== "object" || Array.isArray(node)) return null;
    const record = node as Record<string, unknown>;
    if ("availableSlots" in record || "bookedSlots" in record) return record;
    node = record.data;
  }
  return null;
}

/**
 * The day's working windows from an availability response. A fully booked day still counts
 * (the backend sends `available: false` with only `bookedSlots`). Empty when no slots.
 */
export function dayWorkingWindows(
  availability: unknown,
  slotMinutes: number = DEFAULT_SLOT_MINUTES,
): DayHoursWindow[] {
  const record = availabilityRecord(availability);
  if (!record) return [];
  const starts = Array.from(
    new Set(
      [...slotList(record.availableSlots), ...slotList(record.bookedSlots)]
        .map(slotToMinutes)
        .filter((m): m is number => m !== null),
    ),
  ).sort((a, b) => a - b);
  if (starts.length === 0) return [];

  const gaps = starts.slice(1).map((m, i) => m - (starts[i] as number));
  const step = gaps.length > 0 ? Math.min(...gaps) : Math.max(1, slotMinutes);

  const windows: DayHoursWindow[] = [];
  let start = starts[0] as number;
  let last = start;
  for (const minute of starts.slice(1)) {
    if (minute - last - step >= BREAK_MINUTES) {
      windows.push({ start, end: last + step });
      start = minute;
    }
    last = minute;
  }
  windows.push({ start, end: last + step });
  return windows;
}

function minutesToClock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "02:00 PM – 05:00 PM", or "10:00 AM – 01:00 PM, 05:00 PM – 08:00 PM" for a split day. */
export function dayHoursLabel(windows: readonly DayHoursWindow[]): string {
  return windows
    .map((w) => `${formatSlotLabel(minutesToClock(w.start), "12h")} – ${formatSlotLabel(minutesToClock(w.end), "12h")}`)
    .join(", ");
}

/** True when `now` falls inside one of the windows on `dateKey` (YYYY-MM-DD), both read in IST. */
export function isOpenNowIST(
  windows: readonly DayHoursWindow[],
  dateKey: string | undefined,
  now: Date,
): boolean {
  if (windows.length === 0 || !dateKey) return false;
  const shifted = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  if (shifted.toISOString().slice(0, 10) !== dateKey) return false;
  const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  return windows.some((w) => minutes >= w.start && minutes < w.end);
}
