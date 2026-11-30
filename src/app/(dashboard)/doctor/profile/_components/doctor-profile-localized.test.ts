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
    assert.equal(draft.en.services, "Infertility\nAutism");
    assert.deepEqual(toLocalizedProfilePayload(draft), loaded);
  });

  it("parses one service per line without blanks or repeats, keeping commas inside a name", () => {
    assert.deepEqual(parseServicesText(" Infertility\n\nautism\nAutism \nSkin,  hair care\nSkin, hair care"), [
      "Infertility",
      "autism",
      "Skin, hair care",
    ]);
  });

  it("a language with only services is still sent", () => {
    const draft = toLocalizedProfileDraft(null);
    draft.hi.services = "बांझपन";
    assert.deepEqual(toLocalizedProfilePayload(draft), { hi: { services: ["बांझपन"] } });
  });

  it("flags too many or over-long services", () => {
    assert.equal(servicesTextError("Infertility\nAutism"), null);
    assert.match(servicesTextError(Array.from({ length: 21 }, (_, i) => `S${i}`).join("\n")) ?? "", /At most 20/);
    assert.equal(servicesTextError("x".repeat(60)), null);
    assert.match(servicesTextError("x".repeat(61)) ?? "", /at most 60/);
  });

  it("counts emoji as one character each, like the server", () => {
    assert.equal(servicesTextError("😀".repeat(60)), null);
    const message = servicesTextError("😀".repeat(61)) ?? "";
    assert.match(message, /at most 60/);
    assert.ok(!message.includes("\uFFFD") && Array.from(message).every((ch) => ch.length <= 2));
  });
});
