// Run: node --test "src/app/(dashboard)/patient/library/_components/library.language.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_PENDING_RETRIES,
  PENDING_RETRY_MS,
  categoryLabeller,
  outdatedTranslationNote,
  pendingRefetch,
  rankTopics,
  sameCategory,
  translationNote,
} from "./library.language.ts";

describe("translationNote", () => {
  it("is null for a post shown as written", () => {
    assert.equal(translationNote("ORIGINAL", "mr", "en"), null);
    assert.equal(translationNote("PENDING", "en", "en"), null);
    assert.equal(translationNote(undefined, "mr", "en"), null);
    assert.equal(translationNote("MACHINE", undefined, "en"), null);
  });

  it("names the original language in the reading language", () => {
    assert.equal(translationNote("MACHINE", "mr", "en"), "Automatically translated from Marathi");
    assert.equal(translationNote("MANUAL", "en", "hi"), "क्लिनिक द्वारा अंग्रेज़ी से अनुवादित");
    assert.equal(translationNote("MACHINE", "hi", "mr"), "हिंदी मधून स्वयंचलित भाषांतर");
  });

  it("does not promise a translation for PENDING (it is also returned when translation is off)", () => {
    const note = translationNote("PENDING", "mr", "en");
    assert.equal(note, "Not translated yet — showing the original in Marathi");
    assert.doesNotMatch(note ?? "", /on its way/i);
    assert.match(translationNote("PENDING", "en", "mr") ?? "", /इंग्रजी/);
  });
});

describe("outdatedTranslationNote", () => {
  it("flags only an outdated clinic translation", () => {
    assert.equal(outdatedTranslationNote("MANUAL", true, "en"), "This translation may be outdated");
    assert.equal(outdatedTranslationNote("MANUAL", false, "en"), null);
    assert.equal(outdatedTranslationNote("MANUAL", undefined, "en"), null);
    assert.equal(outdatedTranslationNote("MACHINE", true, "en"), null);
    assert.equal(outdatedTranslationNote("PENDING", true, "hi"), null);
  });

  it("is written in the reading language", () => {
    assert.equal(outdatedTranslationNote("MANUAL", true, "hi"), "यह अनुवाद पुराना हो सकता है");
    assert.equal(outdatedTranslationNote("MANUAL", true, "mr"), "हे भाषांतर जुने असू शकते");
  });
});

describe("sameCategory", () => {
  it("ignores case and surrounding spaces", () => {
    assert.equal(sameCategory(" Head & Migraine", "head & migraine "), true);
    assert.equal(sameCategory("Eyes", "Eye"), false);
  });
});

describe("categoryLabeller", () => {
  it("maps a category name to its label, ignoring case and spaces", () => {
    const label = categoryLabeller([
      { name: "Eyes", label: "डोळे" },
      { name: "Skin", label: "  " },
    ]);
    assert.equal(label("eyes "), "डोळे");
    assert.equal(label("Skin"), "Skin");
  });

  it("falls back to the name for unknown categories or no list", () => {
    assert.equal(categoryLabeller([{ name: "Eyes", label: "डोळे" }])("Joints"), "Joints");
    assert.equal(categoryLabeller(undefined)("Eyes"), "Eyes");
  });
});

describe("rankTopics", () => {
  const posts = [
    { category: "Skin" },
    { category: "skin " },
    { category: "Joints" },
    { category: "Joints" },
    { category: "Joints" },
    { category: "Eyes" },
    { category: "" },
  ];

  it("without a category list, orders by post count then name (first spelling kept)", () => {
    assert.deepEqual(rankTopics(posts), [
      { name: "Joints", label: "Joints", count: 3 },
      { name: "Skin", label: "Skin", count: 2 },
      { name: "Eyes", label: "Eyes", count: 1 },
    ]);
  });

  it("puts the clinic's categories first in its order, with their labels", () => {
    const ranked = rankTopics(posts, [
      { name: "eyes", label: "डोळे" },
      { name: "Skin", label: "त्वचा" },
      { name: "Pregnancy", label: "गर्भावस्था" },
    ]);
    assert.deepEqual(ranked, [
      { name: "Eyes", label: "डोळे", count: 1 },
      { name: "Skin", label: "त्वचा", count: 2 },
      { name: "Joints", label: "Joints", count: 3 },
    ]);
  });

  it("is empty without categorised posts", () => {
    assert.deepEqual(rankTopics([{ category: " " }], [{ name: "Eyes", label: "डोळे" }]), []);
  });
});

describe("pendingRefetch", () => {
  const pending = { status: "PUBLISHED" as const, translationStatus: "PENDING" as const };
  const done = { status: "PUBLISHED" as const, translationStatus: "MACHINE" as const };

  it("looks again while a published post is pending", () => {
    assert.equal(pendingRefetch([done, pending], 1), PENDING_RETRY_MS);
  });

  it("stops after the bounded number of reads", () => {
    assert.equal(pendingRefetch([pending], MAX_PENDING_RETRIES), PENDING_RETRY_MS);
    assert.equal(pendingRefetch([pending], MAX_PENDING_RETRIES + 1), false);
  });

  it("does not poll for translated, unpublished or missing posts", () => {
    assert.equal(pendingRefetch([done], 1), false);
    assert.equal(pendingRefetch([{ status: "DRAFT", translationStatus: "PENDING" }], 1), false);
    assert.equal(pendingRefetch([null, undefined], 1), false);
    assert.equal(pendingRefetch([], 0), false);
  });
});
