// Run: node --test src/components/appointments/booking/dayHours.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clockLabel, dayHoursLabel, dayWorkingWindow, isOpenNowIST, mergeServiceLabels } from "./dayHours.ts";

describe("dayWorkingWindow", () => {
  const day = { available: true, availableSlots: ["14:00"], bookedSlots: [], workingHours: { start: "14:00", end: "17:00" } };
  it("reads the window from a plain or data-wrapped response", () => {
    assert.deepEqual(dayWorkingWindow(day), { start: "14:00", end: "17:00" });
    assert.deepEqual(dayWorkingWindow({ success: true, data: day }), { start: "14:00", end: "17:00" });
  });
  it("is null on a closed or empty day, or without hours", () => {
    assert.equal(dayWorkingWindow({ ...day, available: false }), null);
    assert.equal(dayWorkingWindow({ ...day, availableSlots: [] }), null);
    assert.equal(dayWorkingWindow({ ...day, workingHours: undefined }), null);
    assert.equal(dayWorkingWindow({ ...day, workingHours: { start: "17:00", end: "14:00" } }), null);
    assert.equal(dayWorkingWindow(null), null);
  });
  it("counts booked slots as a working day", () => {
    assert.deepEqual(dayWorkingWindow({ ...day, availableSlots: [], bookedSlots: ["14:00"] }), {
      start: "14:00",
      end: "17:00",
    });
  });
});

describe("dayHoursLabel", () => {
  it("prints 12-hour times", () => {
    assert.equal(dayHoursLabel({ start: "14:00", end: "17:00" }), "2:00 PM – 5:00 PM");
    assert.equal(clockLabel("00:30"), "12:30 AM");
    assert.equal(clockLabel("12:00"), "12:00 PM");
  });
});

describe("isOpenNowIST", () => {
  const window = { start: "14:00", end: "17:00" };
  it("is true inside the window on the same IST day only", () => {
    // 09:30 UTC = 15:00 IST on 1 Dec 2026.
    const now = new Date("2026-12-01T09:30:00Z");
    assert.equal(isOpenNowIST(window, "2026-12-01", now), true);
    assert.equal(isOpenNowIST(window, "2026-12-02", now), false);
    assert.equal(isOpenNowIST(window, "2026-12-01", new Date("2026-12-01T12:00:00Z")), false);
    assert.equal(isOpenNowIST(null, "2026-12-01", now), false);
  });
});

describe("mergeServiceLabels", () => {
  it("keeps clinic order, then adds profile services without case-insensitive repeats", () => {
    assert.deepEqual(
      mergeServiceLabels(["General Consultation", "Special Case"], [" special case", "Infertility", "", "Autism"]),
      ["General Consultation", "Special Case", "Infertility", "Autism"],
    );
  });
});
