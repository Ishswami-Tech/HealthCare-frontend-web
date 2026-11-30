/**
 * The picked day's consultation hours for the pill beside "Available slots" (pure).
 * Same source as the mobile app: the availability response's `workingHours`, only when the
 * doctor actually works that day (available, with at least one free or booked slot).
 */

export interface DayHoursWindow {
  start: string;
  end: string;
}

const IST_OFFSET_MINUTES = 330;

function clockMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return Number.isFinite(minutes) ? minutes : null;
}

/** The day's working window from an availability response (plain or wrapped in `data`), else null. */
export function dayWorkingWindow(availability: unknown): DayHoursWindow | null {
  let node: unknown = availability;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!node || typeof node !== "object" || Array.isArray(node)) return null;
    const record = node as Record<string, unknown>;
    if ("workingHours" in record || "availableSlots" in record) {
      if (record.available === false) return null;
      const free = Array.isArray(record.availableSlots) ? record.availableSlots.length : 0;
      const booked = Array.isArray(record.bookedSlots) ? record.bookedSlots.length : 0;
      if (free + booked <= 0) return null;
      const hours = record.workingHours;
      if (!hours || typeof hours !== "object") return null;
      const { start, end } = hours as Record<string, unknown>;
      if (typeof start !== "string" || typeof end !== "string") return null;
      const from = clockMinutes(start);
      const to = clockMinutes(end);
      return from !== null && to !== null && from < to ? { start: start.trim(), end: end.trim() } : null;
    }
    node = record.data;
  }
  return null;
}

/** "14:00" -> "2:00 PM". */
export function clockLabel(value: string): string {
  const minutes = clockMinutes(value);
  if (minutes === null) return value;
  const hours = Math.floor(minutes / 60);
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${String(minutes % 60).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

/** "2:00 PM – 5:00 PM". */
export function dayHoursLabel(window: DayHoursWindow): string {
  return `${clockLabel(window.start)} – ${clockLabel(window.end)}`;
}

/** True when `now` falls inside the window on `dateKey` (YYYY-MM-DD), both read in IST. */
export function isOpenNowIST(window: DayHoursWindow | null, dateKey: string | undefined, now: Date): boolean {
  if (!window || !dateKey) return false;
  const shifted = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  const todayKey = shifted.toISOString().slice(0, 10);
  if (todayKey !== dateKey) return false;
  const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  const start = clockMinutes(window.start);
  const end = clockMinutes(window.end);
  return start !== null && end !== null && minutes >= start && minutes < end;
}

/** Service tags for the doctor card: `first` (clinic services) then `extra` (doctor's profile), no repeats. */
export function mergeServiceLabels(first: readonly string[], extra: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...first, ...extra]) {
    const label = raw.trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}
