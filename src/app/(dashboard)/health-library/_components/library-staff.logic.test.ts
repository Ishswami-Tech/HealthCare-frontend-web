// Run: node --test "src/app/(dashboard)/health-library/_components/library-staff.logic.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EMPTY_CATEGORY_DRAFT,
  MAX_CATEGORY_SORT_ORDER,
  STARTER_CATEGORIES,
  TRANSLATION_OFF_TEXT,
  categoryFormSchema,
  categoryInput,
  isTranslationOffError,
  starterSortOrders,
  toCategoryDraft,
  translationFormSchema,
  translationFormValues,
  translationInput,
} from "./library-staff.logic.ts";

const eyes = {
  id: "cat-1",
  name: "Eyes",
  label: "Eyes",
  names: { en: "Eyes", hi: "आँखें", mr: "डोळे" },
  sortOrder: 20,
  postCount: 3,
};

describe("starterSortOrders", () => {
  it("continues after the last position in steps of 10", () => {
    assert.deepEqual(starterSortOrders([5, 40, 20], 3), [50, 60, 70]);
    assert.deepEqual(starterSortOrders([], 2), [10, 20]);
  });

  it("never goes past the backend maximum", () => {
    const orders = starterSortOrders([MAX_CATEGORY_SORT_ORDER - 20], STARTER_CATEGORIES.length);
    assert.equal(orders.length, STARTER_CATEGORIES.length);
    assert.ok(orders.every((order) => order <= MAX_CATEGORY_SORT_ORDER));
    assert.deepEqual(starterSortOrders([MAX_CATEGORY_SORT_ORDER], 2), [MAX_CATEGORY_SORT_ORDER, MAX_CATEGORY_SORT_ORDER]);
  });

  it("is empty for nothing to add", () => {
    assert.deepEqual(starterSortOrders([10], 0), []);
  });
});

describe("categoryFormSchema", () => {
  const valid = { name: "Eyes", hi: "", mr: "", sortOrder: "" };

  it("accepts a name with an empty position", () => {
    assert.equal(categoryFormSchema.safeParse(valid).success, true);
  });

  it("requires a name", () => {
    assert.equal(categoryFormSchema.safeParse({ ...valid, name: "   " }).success, false);
  });

  it("keeps the position between 0 and the backend maximum", () => {
    assert.equal(categoryFormSchema.safeParse({ ...valid, sortOrder: "0" }).success, true);
    assert.equal(categoryFormSchema.safeParse({ ...valid, sortOrder: String(MAX_CATEGORY_SORT_ORDER) }).success, true);
    assert.equal(categoryFormSchema.safeParse({ ...valid, sortOrder: String(MAX_CATEGORY_SORT_ORDER + 1) }).success, false);
    assert.equal(categoryFormSchema.safeParse({ ...valid, sortOrder: "-1" }).success, false);
    assert.equal(categoryFormSchema.safeParse({ ...valid, sortOrder: "1.5" }).success, false);
  });

  it("limits names to 60 characters", () => {
    assert.equal(categoryFormSchema.safeParse({ ...valid, hi: "क".repeat(61) }).success, false);
  });
});

describe("categoryInput", () => {
  it("adding sends only the names typed (the backend translates the rest)", () => {
    const values = categoryFormSchema.parse({ name: " Skin ", hi: "त्वचा", mr: "", sortOrder: "30" });
    assert.deepEqual(categoryInput(EMPTY_CATEGORY_DRAFT, values), { name: "Skin", names: { hi: "त्वचा" }, sortOrder: 30 });
    const bare = categoryFormSchema.parse({ name: "Skin", hi: "", mr: "", sortOrder: "" });
    assert.deepEqual(categoryInput(EMPTY_CATEGORY_DRAFT, bare), { name: "Skin" });
  });

  it("an unlisted category (no id) is added", () => {
    const draft = toCategoryDraft({ id: null, name: "Joints", label: "Joints", sortOrder: 0, postCount: 2 });
    assert.equal(draft.id, null);
    assert.deepEqual(draft.values, { name: "Joints", hi: "", mr: "", sortOrder: "" });
    assert.deepEqual(categoryInput(draft, draft.values), { name: "Joints" });
  });

  it("editing without touching the names leaves them out", () => {
    const draft = toCategoryDraft(eyes);
    assert.deepEqual(categoryInput(draft, draft.values), { name: "Eyes" });
  });

  it("editing a name sends the whole set and keeps the English one", () => {
    const draft = toCategoryDraft(eyes);
    assert.deepEqual(categoryInput(draft, { ...draft.values, mr: "नेत्र" }), {
      name: "Eyes",
      names: { en: "Eyes", hi: "आँखें", mr: "नेत्र" },
    });
    // Clearing one removes it (the backend replaces the set).
    assert.deepEqual(categoryInput(draft, { ...draft.values, hi: "" }), {
      name: "Eyes",
      names: { en: "Eyes", mr: "डोळे" },
    });
  });

  it("editing sends the position only when it changed", () => {
    const draft = toCategoryDraft(eyes);
    assert.deepEqual(categoryInput(draft, { ...draft.values, name: "Eye care", sortOrder: "5" }), {
      name: "Eye care",
      sortOrder: 5,
    });
  });
});

describe("translationFormSchema", () => {
  const values = {
    title: "डोळ्यांची काळजी",
    summary: "थोडक्यात",
    sections: [{ heading: "काय करावे", body: "रोज डोळे धुवा." }],
    whenToSeeDoctor: "",
  };

  it("accepts a complete translation", () => {
    assert.equal(translationFormSchema.safeParse(values).success, true);
  });

  it("rejects an empty section heading or text instead of dropping the section", () => {
    const noHeading = translationFormSchema.safeParse({ ...values, sections: [{ heading: " ", body: "x" }] });
    assert.equal(noHeading.success, false);
    assert.deepEqual(noHeading.error?.issues[0]?.path, ["sections", 0, "heading"]);
    const noBody = translationFormSchema.safeParse({ ...values, sections: [{ heading: "x", body: "" }] });
    assert.deepEqual(noBody.error?.issues[0]?.path, ["sections", 0, "body"]);
  });

  it("requires a title and a summary", () => {
    assert.equal(translationFormSchema.safeParse({ ...values, title: "" }).success, false);
    assert.equal(translationFormSchema.safeParse({ ...values, summary: "  " }).success, false);
  });
});

describe("translationFormValues / translationInput", () => {
  it("starts from the source and sends trimmed values, an empty 'when to see a doctor' as null", () => {
    const start = translationFormValues({
      title: "Eye care",
      summary: "Short",
      sections: [{ heading: "Do", body: "Wash" }],
      whenToSeeDoctor: null,
    });
    assert.deepEqual(start, {
      title: "Eye care",
      summary: "Short",
      sections: [{ heading: "Do", body: "Wash" }],
      whenToSeeDoctor: "",
    });
    const parsed = translationFormSchema.parse({ ...start, title: " Eye care ", sections: [{ heading: " Do ", body: "Wash " }] });
    assert.deepEqual(translationInput(parsed), {
      title: "Eye care",
      summary: "Short",
      sections: [{ heading: "Do", body: "Wash" }],
      whenToSeeDoctor: null,
    });
  });
});

describe("isTranslationOffError", () => {
  it("recognises the backend's 503 refusal however it arrives", () => {
    assert.equal(isTranslationOffError("Machine translation is not configured (X)"), true);
    assert.equal(isTranslationOffError("Translations request failed with status 503"), true);
    assert.equal(isTranslationOffError("Library item was not found"), false);
  });

  it("explains it without technical names", () => {
    assert.doesNotMatch(TRANSLATION_OFF_TEXT, /[A-Z]{2,}_[A-Z]+|key|Google/);
  });
});
