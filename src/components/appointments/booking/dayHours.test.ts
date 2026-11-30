// Run: node --test src/components/appointments/booking/dayHours.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayHoursLabel, dayWorkingWindows, isOpenNowIST } from "./dayHours.ts";

const slots = (from: string, to: string, step = 30): string[] => {
  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);
  const out: string[] = [];
  for (let m = (fh ?? 0) * 60 + (fm ?? 0); m < (th ?? 0) * 60 + (tm ?? 0); m += step) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
};

describe("dayWorkingWindows", () => {
  it("builds one window from free and booked slots, plain or data-wrapped", () => {
    const day = { available: true, availableSlots: slots("14:30", "17:00"), bookedSlots: ["14:00"] };
    assert.deepEqual(dayWorkingWindows(day), [{ start: 14 * 60, end: 17 * 60 }]);
    assert.deepEqual(dayWorkingWindows({ success: true, data: day }), [{ start: 14 * 60, end: 17 * 60 }]);
  });

  it("splits a day with a lunch break into two windows", () => {
    const day = { availableSlots: [...slots("10:00", "13:00"), ...slots("17:00", "20:00")], bookedSlots: [] };
    assert.deepEqual(dayWorkingWindows(day), [
      { start: 10 * 60, end: 13 * 60 },
      { start: 17 * 60, end: 20 * 60 },
    ]);
  });

  it("does not split around a single blocked slot", () => {
    const free = slots("09:00", "12:00").filter((s) => s !== "10:30");
    assert.deepEqual(dayWorkingWindows({ availableSlots: free, bookedSlots: [] }), [{ start: 9 * 60, end: 12 * 60 }]);
  });

  it("follows the video window the slots were limited to", () => {
    // Sessions 09:00–18:00 but video only 14:00–16:00: the backend sends only those slots.
    const day = { availableSlots: slots("14:00", "16:00"), bookedSlots: [], workingHours: { start: "09:00", end: "18:00" } };
    assert.equal(dayHoursLabel(dayWorkingWindows(day)), "02:00 PM – 04:00 PM");
  });

  it("still shows the hours of a fully booked day (available: false)", () => {
    const day = { available: false, availableSlots: [], bookedSlots: slots("14:00", "15:00") };
    assert.deepEqual(dayWorkingWindows(day), [{ start: 14 * 60, end: 15 * 60 }]);
  });

  it("uses the given slot length when there is only one slot", () => {
    assert.deepEqual(dayWorkingWindows({ availableSlots: ["14:00"], bookedSlots: [] }, 20), [
      { start: 14 * 60, end: 14 * 60 + 20 },
    ]);
  });

  it("is empty on a day without slots or for anything else", () => {
    assert.deepEqual(dayWorkingWindows({ available: false, availableSlots: [], bookedSlots: [] }), []);
    assert.deepEqual(dayWorkingWindows(null), []);
    assert.deepEqual(dayWorkingWindows({ data: { nothing: true } }), []);
  });
});

describe("dayHoursLabel", () => {
  it("prints 12-hour times like the slot buttons, comma-separating split days", () => {
    assert.equal(dayHoursLabel([{ start: 14 * 60, end: 17 * 60 }]), "02:00 PM – 05:00 PM");
    assert.equal(
      dayHoursLabel([
        { start: 10 * 60, end: 13 * 60 },
        { start: 17 * 60, end: 20 * 60 },
      ]),
      "10:00 AM – 01:00 PM, 05:00 PM – 08:00 PM",
    );
    assert.equal(dayHoursLabel([{ start: 30, end: 12 * 60 }]), "12:30 AM – 12:00 PM");
  });
});

describe("isOpenNowIST", () => {
  const split = [
    { start: 10 * 60, end: 13 * 60 },
    { start: 17 * 60, end: 20 * 60 },
  ];
  it("is true only inside a window on the same IST day", () => {
    assert.equal(isOpenNowIST(split, "2026-12-01", new Date("2026-12-01T05:30:00Z")), true); // 11:00 IST
    assert.equal(isOpenNowIST(split, "2026-12-02", new Date("2026-12-01T05:30:00Z")), false);
  });
  it("is false during the break and after closing", () => {
    assert.equal(isOpenNowIST(split, "2026-12-01", new Date("2026-12-01T09:30:00Z")), false); // 15:00 IST
    assert.equal(isOpenNowIST(split, "2026-12-01", new Date("2026-12-01T15:00:00Z")), false); // 20:30 IST
    assert.equal(isOpenNowIST([], "2026-12-01", new Date("2026-12-01T05:30:00Z")), false);
  });
});
