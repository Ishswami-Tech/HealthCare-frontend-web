// Pure helpers for the Health Library reading language. Type-only imports, so the unit tests
// (`npm run test:unit`, plain `node --test`) can load this file without the path aliases.
import type { SupportedLanguage } from "@/lib/i18n/config";
import type {
  HealthLibraryPost,
  HealthLibraryTranslationStatus,
} from "@/lib/actions/health-library.server";

/** Each language's name as written in each reading language (`[language][readingLanguage]`). */
const LANGUAGE_NAME_IN: Record<SupportedLanguage, Record<SupportedLanguage, string>> = {
  en: { en: "English", hi: "अंग्रेज़ी", mr: "इंग्रजी" },
  hi: { en: "Hindi", hi: "हिंदी", mr: "हिंदी" },
  mr: { en: "Marathi", hi: "मराठी", mr: "मराठी" },
};

/**
 * One line for a post that is not shown in the language it was written in: an automatic or a
 * clinic translation, or "not translated yet" (the original is shown). Null otherwise.
 *
 * PENDING only means "no usable translation": the backend also returns it when automatic
 * translation is switched off, so the copy must not promise that one is coming.
 */
export function translationNote(
  status: HealthLibraryTranslationStatus | undefined,
  originalLanguage: SupportedLanguage | undefined,
  lang: SupportedLanguage,
): string | null {
  if (!status || !originalLanguage || status === "ORIGINAL" || originalLanguage === lang) return null;
  const from = LANGUAGE_NAME_IN[originalLanguage][lang];
  if (status === "MACHINE") {
    return { en: `Automatically translated from ${from}`, hi: `${from} से स्वचालित अनुवाद`, mr: `${from} मधून स्वयंचलित भाषांतर` }[lang];
  }
  if (status === "MANUAL") {
    return { en: `Translated from ${from} by the clinic`, hi: `क्लिनिक द्वारा ${from} से अनुवादित`, mr: `क्लिनिकने ${from} मधून भाषांतरित केले` }[lang];
  }
  if (status === "PENDING") {
    return {
      en: `Not translated yet — showing the original in ${from}`,
      hi: `अभी अनुवाद नहीं हुआ है — मूल ${from} में दिखाया जा रहा है`,
      mr: `अजून भाषांतर झालेले नाही — मूळ ${from} मध्ये दाखवत आहोत`,
    }[lang];
  }
  return null;
}

/**
 * A clinic (MANUAL) translation made before the original was last edited is still shown; this
 * says it may be behind. Null for anything else (outdated automatic ones are never served).
 */
export function outdatedTranslationNote(
  status: HealthLibraryTranslationStatus | undefined,
  outdated: boolean | undefined,
  lang: SupportedLanguage,
): string | null {
  if (status !== "MANUAL" || !outdated) return null;
  return {
    en: "This translation may be outdated",
    hi: "यह अनुवाद पुराना हो सकता है",
    mr: "हे भाषांतर जुने असू शकते",
  }[lang];
}

type NamedCategory = { name: string; label: string };

/** How category names are matched everywhere (posts, the clinic's list, staff screens): trimmed, any case. */
export const categoryKey = (name: string): string => name.trim().toLowerCase();

/** True when two category names are the same category. */
export const sameCategory = (a: string, b: string): boolean => categoryKey(a) === categoryKey(b);

/** Category name → label in the reading language (falls back to the name). */
export function categoryLabeller(categories: ReadonlyArray<NamedCategory> | undefined) {
  const labels = new Map((categories ?? []).map((c) => [categoryKey(c.name), c.label?.trim() || c.name]));
  return (name: string): string => labels.get(categoryKey(name)) ?? name;
}

export interface RankedTopic {
  /** The category exactly as the clinic wrote it (first spelling seen). */
  name: string;
  /** The category in the reading language (the clinic's label, else `name`). */
  label: string;
  count: number;
}

/**
 * Distinct categories of `posts` (matching ignores case). With the clinic's category list
 * (treatment types, in its order and labelled in the reading language) its categories come
 * first in that order; any other category the posts use follows, most posts first.
 */
export function rankTopics(
  posts: ReadonlyArray<Pick<HealthLibraryPost, "category">>,
  categories: ReadonlyArray<NamedCategory> = [],
): RankedTopic[] {
  const byKey = new Map<string, RankedTopic>();
  for (const post of posts) {
    const name = String(post.category ?? "").trim();
    if (!name) continue;
    const key = categoryKey(name);
    const known = byKey.get(key);
    if (known) known.count += 1;
    else byKey.set(key, { name, label: name, count: 1 });
  }
  const rank = new Map(categories.map((category, index) => [categoryKey(category.name), index] as const));
  for (const category of categories) {
    const topic = byKey.get(categoryKey(category.name));
    if (topic && category.label?.trim()) topic.label = category.label.trim();
  }
  const order = (topic: RankedTopic) => rank.get(categoryKey(topic.name)) ?? Number.MAX_SAFE_INTEGER;
  return [...byKey.values()].sort(
    (a, b) => order(a) - order(b) || b.count - a.count || a.name.localeCompare(b.name),
  );
}

/** How long to wait before looking again for a post whose translation is not there yet. */
export const PENDING_RETRY_MS = 20 * 1000;
/** At most this many extra reads per query: the backend gives no "translation is running" signal. */
export const MAX_PENDING_RETRIES = 6;

/**
 * React Query `refetchInterval` for library reads. A PUBLISHED post served as PENDING may get
 * a background translation (the backend starts one only for published posts, and only when
 * automatic translation is switched on, which patients cannot see), so look again a few times
 * and then stop. `updates` is the query's `dataUpdateCount`.
 */
export function pendingRefetch(
  posts: ReadonlyArray<Pick<HealthLibraryPost, "status" | "translationStatus"> | null | undefined>,
  updates: number,
): number | false {
  return updates <= MAX_PENDING_RETRIES &&
    posts.some((post) => post?.status === "PUBLISHED" && post.translationStatus === "PENDING")
    ? PENDING_RETRY_MS
    : false;
}
