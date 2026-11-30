import type { HealthLibraryLanguage } from "@/lib/actions/health-library.server";

export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: HealthLibraryLanguage; label: string }> = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिंदी (Hindi)" },
  { value: "mr", label: "मराठी (Marathi)" },
];

export const LANGUAGE_NAME: Record<HealthLibraryLanguage, string> = { en: "English", hi: "Hindi", mr: "Marathi" };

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

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Friendlier text for the backend's "translation is not configured" refusal. */
export function translationErrorText(message: string): string {
  return /not configured/i.test(message)
    ? "Automatic translation is not switched on for this clinic yet (the server needs a Google Translate key). You can still type a translation."
    : message;
}
