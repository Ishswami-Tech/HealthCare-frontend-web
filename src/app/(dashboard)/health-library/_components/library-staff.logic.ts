// Pure helpers for the staff Health Library screens. Runtime imports are relative or packages only,
// so the unit tests (`npm run test:unit`, plain `node --test`) can load this file.
import { z } from "zod";
import type { SupportedLanguage } from "@/lib/i18n/config";
import type { HealthLibraryCategory, HealthLibrarySection } from "@/lib/actions/health-library.server";
import type {
  HealthLibraryCategoryInput,
  HealthLibraryTranslationInput,
} from "@/lib/actions/health-library-admin.server";

/** Backend limits (`health-library.dto.ts`). */
export const MAX_CATEGORY_SORT_ORDER = 10000;
const CATEGORY_MAX_LENGTH = 60;
const TITLE_MAX_LENGTH = 200;
const SUMMARY_MAX_LENGTH = 500;
const WHEN_TO_SEE_DOCTOR_MAX_LENGTH = 1000;
const SECTION_HEADING_MAX_LENGTH = 150;
const SECTION_BODY_MAX_LENGTH = 4000;
const MAX_SECTIONS = 30;
/** Gap between the positions given to starter categories (room to slot others in between). */
const STARTER_SORT_STEP = 10;

/** Treatment types offered as a starting list, with their Hindi and Marathi names. */
export const STARTER_CATEGORIES: ReadonlyArray<{ name: string; hi: string; mr: string }> = [
  { name: "Eyes", hi: "आँखें", mr: "डोळे" },
  { name: "Head & Migraine", hi: "सिर दर्द और माइग्रेन", mr: "डोकेदुखी व मायग्रेन" },
  { name: "Back & Spine", hi: "कमर और रीढ़", mr: "पाठ व मणका" },
  { name: "Legs & Knees", hi: "पैर और घुटने", mr: "पाय व गुडघे" },
  { name: "Joints", hi: "जोड़", mr: "सांधे" },
  { name: "Skin", hi: "त्वचा", mr: "त्वचा" },
  { name: "Digestion", hi: "पाचन", mr: "पचन" },
  { name: "Pregnancy", hi: "गर्भावस्था", mr: "गर्भावस्था" },
  { name: "Autism", hi: "ऑटिज़्म", mr: "ऑटिझम" },
  { name: "COVID-19", hi: "कोविड-19", mr: "कोविड-१९" },
  { name: "Ayurveda", hi: "आयुर्वेद", mr: "आयुर्वेद" },
];

/**
 * Positions for `count` new categories after the existing ones: steps of 10 while they fit, closer
 * together when the list is near the backend's maximum, never above it.
 */
export function starterSortOrders(existing: readonly number[], count: number): number[] {
  if (count <= 0) return [];
  const start = Math.min(Math.max(0, ...existing.filter(Number.isFinite)), MAX_CATEGORY_SORT_ORDER);
  const step = Math.min(STARTER_SORT_STEP, Math.floor((MAX_CATEGORY_SORT_ORDER - start) / count));
  return Array.from({ length: count }, (_, index) => Math.min(MAX_CATEGORY_SORT_ORDER, start + (index + 1) * step));
}

// ── Category form ──────────────────────────────────────────────────────────

const categoryName = (label: string) =>
  z.string().trim().max(CATEGORY_MAX_LENGTH, `${label} can be at most ${CATEGORY_MAX_LENGTH} characters`);

export const categoryFormSchema = z.object({
  name: categoryName("The name").min(1, "Enter a name"),
  hi: categoryName("The Hindi name"),
  mr: categoryName("The Marathi name"),
  sortOrder: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d+$/.test(value), "Use a whole number")
    .refine(
      (value) => value === "" || Number(value) <= MAX_CATEGORY_SORT_ORDER,
      `Use a number from 0 to ${MAX_CATEGORY_SORT_ORDER}`,
    ),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

/** The category being edited (null id: adding, possibly a name posts already use). */
export interface CategoryDraft {
  id: string | null;
  values: CategoryFormValues;
  /** The saved names, kept so an edit can tell what changed and keep the English one. */
  names: Partial<Record<SupportedLanguage, string>>;
  sortOrder: number | null;
}

export const EMPTY_CATEGORY_DRAFT: CategoryDraft = {
  id: null,
  values: { name: "", hi: "", mr: "", sortOrder: "" },
  names: {},
  sortOrder: null,
};

export function toCategoryDraft(category: HealthLibraryCategory): CategoryDraft {
  const names = { ...(category.names ?? {}) };
  return {
    id: category.id,
    values: {
      name: category.name,
      hi: names.hi ?? "",
      mr: names.mr ?? "",
      sortOrder: category.id ? String(category.sortOrder) : "",
    },
    names,
    sortOrder: category.id ? category.sortOrder : null,
  };
}

/**
 * The request body for a category form. Adding sends the names typed (the backend translates
 * missing ones). Editing sends `names` only when Hindi or Marathi changed, and then keeps the
 * saved English name (the backend replaces the whole set); `sortOrder` only when it changed.
 */
export function categoryInput(draft: CategoryDraft, values: CategoryFormValues): HealthLibraryCategoryInput {
  const name = values.name.trim();
  const hi = values.hi.trim();
  const mr = values.mr.trim();
  const sortOrder = values.sortOrder.trim() === "" ? null : Number(values.sortOrder.trim());
  if (!draft.id) {
    const names = { ...(hi ? { hi } : {}), ...(mr ? { mr } : {}) };
    return {
      name,
      ...(Object.keys(names).length > 0 ? { names } : {}),
      ...(sortOrder !== null ? { sortOrder } : {}),
    };
  }
  const namesChanged = hi !== (draft.names.hi ?? "").trim() || mr !== (draft.names.mr ?? "").trim();
  const en = draft.names.en?.trim();
  return {
    name,
    ...(namesChanged ? { names: { ...(en ? { en } : {}), ...(hi ? { hi } : {}), ...(mr ? { mr } : {}) } } : {}),
    ...(sortOrder !== null && sortOrder !== draft.sortOrder ? { sortOrder } : {}),
  };
}

// ── Translation form ───────────────────────────────────────────────────────

export const translationFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(TITLE_MAX_LENGTH, `The title can be at most ${TITLE_MAX_LENGTH} characters`),
  summary: z
    .string()
    .trim()
    .min(1, "Enter a summary")
    .max(SUMMARY_MAX_LENGTH, `The summary can be at most ${SUMMARY_MAX_LENGTH} characters`),
  sections: z
    .array(
      z.object({
        heading: z
          .string()
          .trim()
          .min(1, "Enter a heading")
          .max(SECTION_HEADING_MAX_LENGTH, `A heading can be at most ${SECTION_HEADING_MAX_LENGTH} characters`),
        body: z
          .string()
          .trim()
          .min(1, "Enter the text")
          .max(SECTION_BODY_MAX_LENGTH, `The text can be at most ${SECTION_BODY_MAX_LENGTH} characters`),
      }),
    )
    .max(MAX_SECTIONS),
  whenToSeeDoctor: z
    .string()
    .trim()
    .max(WHEN_TO_SEE_DOCTOR_MAX_LENGTH, `This can be at most ${WHEN_TO_SEE_DOCTOR_MAX_LENGTH} characters`),
});

export type TranslationFormValues = z.infer<typeof translationFormSchema>;

/** The form a staff member starts from: the saved translation, or the original to translate. */
export function translationFormValues(source: {
  title: string;
  summary: string;
  sections?: readonly HealthLibrarySection[] | null;
  whenToSeeDoctor?: string | null;
}): TranslationFormValues {
  return {
    title: source.title,
    summary: source.summary,
    sections: (source.sections ?? []).map((section) => ({ heading: section.heading, body: section.body })),
    whenToSeeDoctor: source.whenToSeeDoctor ?? "",
  };
}

/** Request body for validated (already trimmed) translation form values. */
export function translationInput(values: TranslationFormValues): HealthLibraryTranslationInput {
  return {
    title: values.title,
    summary: values.summary,
    sections: values.sections.map((section) => ({ heading: section.heading, body: section.body })),
    whenToSeeDoctor: values.whenToSeeDoctor || null,
  };
}

// ── Refresh errors ─────────────────────────────────────────────────────────

/** Shown when the backend refuses to translate because no translation provider is set up (503). */
export const TRANSLATION_OFF_TEXT =
  "Automatic translation is not switched on for this clinic yet. You can still write a translation.";

/** The backend's "translation is not configured" refusal (HTTP 503), however it reached us. */
export function isTranslationOffError(message: string): boolean {
  return /not configured|status 503/i.test(message);
}
