// Run: node --test "src/app/(dashboard)/doctor/profile/_components/doctor-profile-localized.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseServicesText,
  servicesTextError,
  toLocalizedProfileDraft,
  toLocalizedProfilePayload,
} from "./doctor-profile-localized.ts";

describe("localized profile services", () => {
  it("round trips services through the draft and keeps them on save", () => {
    const loaded = { en: { headline: "Specialist", services: ["Infertility", "Autism"] } };
    const draft = toLocalizedProfileDraft(loaded);
    assert.equal(draft.en.services, "Infertility, Autism");
    assert.deepEqual(toLocalizedProfilePayload(draft), loaded);
  });

  it("parses comma-separated text without blanks or repeats", () => {
    assert.deepEqual(parseServicesText(" Infertility, autism ,, Autism\nPCOS"), ["Infertility", "autism", "PCOS"]);
  });

  it("a language with only services is still sent", () => {
    const draft = toLocalizedProfileDraft(null);
    draft.hi.services = "बांझपन";
    assert.deepEqual(toLocalizedProfilePayload(draft), { hi: { services: ["बांझपन"] } });
  });

  it("flags too many or over-long services", () => {
    assert.equal(servicesTextError("Infertility, Autism"), null);
    assert.match(servicesTextError(Array.from({ length: 21 }, (_, i) => `S${i}`).join(",")) ?? "", /At most 20/);
    assert.match(servicesTextError("x".repeat(61)) ?? "", /under 60/);
  });
});
