// Run: node --test "src/app/(dashboard)/doctor/profile/_components/doctor-profile-localized.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  draftServicesError,
  localizedProfileOfDoctor,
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

describe("admin public profile editor", () => {
  it("reads localizedProfile from the doctor response, with or without envelopes", () => {
    const profile = { en: { headline: "Specialist" } };
    const user = { id: "u1", doctor: { id: "d1", localizedProfile: profile } };
    assert.deepEqual(localizedProfileOfDoctor(user), profile);
    assert.deepEqual(localizedProfileOfDoctor({ success: true, data: user }), profile);
    assert.deepEqual(localizedProfileOfDoctor({ data: { success: true, data: user } }), profile);
    assert.deepEqual(localizedProfileOfDoctor({ localizedProfile: profile }), profile);
  });

  it("gives undefined when the doctor has no public profile yet", () => {
    assert.equal(localizedProfileOfDoctor({ id: "u1", doctor: { id: "d1", localizedProfile: null } }), undefined);
    assert.equal(localizedProfileOfDoctor(null), undefined);
    assert.equal(localizedProfileOfDoctor("x"), undefined);
    assert.deepEqual(toLocalizedProfileDraft(localizedProfileOfDoctor(null)), toLocalizedProfileDraft(undefined));
  });

  it("names the language of the first services problem", () => {
    const draft = toLocalizedProfileDraft(undefined);
    assert.equal(draftServicesError(draft), null);
    draft.hi.services = "x".repeat(61);
    assert.match(draftServicesError(draft) ?? "", /^हिंदी: Each service can be at most 60 characters/);
  });
});
