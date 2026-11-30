import type {
  HealthLibraryLanguage,
  HealthLibraryTranslationStatus,
} from "@/lib/actions/health-library.server";

/** The reading languages, labelled in their own script. */
export const LIBRARY_LANGUAGE_OPTIONS: ReadonlyArray<{ value: HealthLibraryLanguage; label: string }> = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिंदी" },
  { value: "mr", label: "मराठी" },
];

const LANGUAGE_NAME_IN: Record<HealthLibraryLanguage, Record<HealthLibraryLanguage, string>> = {
  en: { en: "English", hi: "अंग्रेज़ी", mr: "इंग्रजी" },
  hi: { en: "Hindi", hi: "हिंदी", mr: "हिंदी" },
  mr: { en: "Marathi", hi: "मराठी", mr: "मराठी" },
};

/**
 * One line for a post that is not shown in the language it was written in: an automatic or a
 * clinic translation, or "translation on its way" (the original is shown). Null otherwise.
 */
export function translationNote(
  status: HealthLibraryTranslationStatus | undefined,
  originalLanguage: HealthLibraryLanguage | undefined,
  lang: HealthLibraryLanguage,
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
      en: `Translation on its way — showing the original in ${from}`,
      hi: `अनुवाद जल्द आ रहा है — मूल ${from} में दिखाया जा रहा है`,
      mr: `भाषांतर लवकरच — मूळ ${from} मध्ये दाखवत आहोत`,
    }[lang];
  }
  return null;
}

/** Category name → label in the reading language (falls back to the name). */
export function categoryLabeller(categories: ReadonlyArray<{ name: string; label: string }> | undefined) {
  const labels = new Map((categories ?? []).map((c) => [c.name.trim().toLowerCase(), c.label?.trim() || c.name]));
  return (name: string): string => labels.get(name.trim().toLowerCase()) ?? name;
}
