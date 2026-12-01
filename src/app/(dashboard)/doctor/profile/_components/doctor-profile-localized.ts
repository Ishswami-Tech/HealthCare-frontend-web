// Relative + .ts so `node --test` can load it (no path aliases there).
import {
  pickLocalizedProfile,
  uniqueLabels,
  type LocalizedProfile,
} from "../../../../../lib/utils/localized-profile.ts";

export const PROFILE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
] as const;

export type ProfileLanguageCode = (typeof PROFILE_LANGUAGES)[number]["code"];

export interface LocalizedHighlightDraft {
  icon: string;
  text: string;
}

export interface LocalizedLanguageDraft {
  name: string;
  headline: string;
  highlights: LocalizedHighlightDraft[];
  /** Services as typed: one per line (a service name may itself contain a comma). */
  services: string;
}

export type LocalizedProfileDraft = Record<ProfileLanguageCode, LocalizedLanguageDraft>;

/** Same limits as the server (localizedProfile.services). */
export const SERVICES_LIMITS = { max: 20, labelMax: 60 } as const;

const emptyLanguage = (): LocalizedLanguageDraft => ({ name: "", headline: "", highlights: [], services: "" });

/** One service per line -> labels (trimmed, inner spaces collapsed, no blanks or repeats). */
export function parseServicesText(text: string): string[] {
  return uniqueLabels(text.split("\n"));
}

/** A message when the typed services break the server limits, else null. */
export function servicesTextError(text: string): string | null {
  const labels = parseServicesText(text);
  if (labels.length > SERVICES_LIMITS.max) return `At most ${SERVICES_LIMITS.max} services.`;
  // Counted in characters (code points), as the server counts them.
  const long = labels.find((label) => Array.from(label).length > SERVICES_LIMITS.labelMax);
  if (!long) return null;
  const preview = Array.from(long).slice(0, 20).join("");
  return `Each service can be at most ${SERVICES_LIMITS.labelMax} characters ("${preview}…").`;
}

export function emptyLocalizedProfileDraft(): LocalizedProfileDraft {
  return { en: emptyLanguage(), hi: emptyLanguage(), mr: emptyLanguage() };
}

/** Form state from the doctor record's `localizedProfile` (anything else gives empty groups). */
export function toLocalizedProfileDraft(raw: unknown): LocalizedProfileDraft {
  const draft = emptyLocalizedProfileDraft();
  if (!raw || typeof raw !== "object") return draft;
  for (const { code } of PROFILE_LANGUAGES) {
    const entry = pickLocalizedProfile({ [code]: (raw as Record<string, unknown>)[code] }, code);
    if (!entry) continue;
    draft[code] = {
      name: entry.name ?? "",
      headline: entry.headline ?? "",
      highlights: (entry.highlights ?? []).map((item) => ({ icon: item.icon ?? "", text: item.text })),
      services: (entry.services ?? []).join("\n"),
    };
  }
  return draft;
}

/** Request body value: only languages with content; null when everything is empty. */
export function toLocalizedProfilePayload(draft: LocalizedProfileDraft): LocalizedProfile | null {
  const payload: LocalizedProfile = {};
  for (const { code } of PROFILE_LANGUAGES) {
    const { name, headline, highlights, services } = draft[code];
    const cleanServices = parseServicesText(services);
    const cleanHighlights = highlights
      .map((item) => ({ icon: item.icon.trim(), text: item.text.trim() }))
      .filter((item) => item.text)
      .map((item) => (item.icon ? item : { text: item.text }));
    const cleanName = name.trim();
    const cleanHeadline = headline.trim();
    if (!cleanName && !cleanHeadline && cleanHighlights.length === 0 && cleanServices.length === 0) continue;
    payload[code] = {
      ...(cleanName ? { name: cleanName } : {}),
      ...(cleanHeadline ? { headline: cleanHeadline } : {}),
      ...(cleanHighlights.length > 0 ? { highlights: cleanHighlights } : {}),
      ...(cleanServices.length > 0 ? { services: cleanServices } : {}),
    };
  }
  return Object.keys(payload).length > 0 ? payload : null;
}

/** The first services problem in any language, named by its tab ("हिंदी: At most 20 services."). */
export function draftServicesError(draft: LocalizedProfileDraft): string | null {
  for (const { code, label } of PROFILE_LANGUAGES) {
    const error = servicesTextError(draft[code].services);
    if (error) return `${label}: ${error}`;
  }
  return null;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/**
 * `localizedProfile` from a GET /doctors/:userId response: the User with its `doctor` record,
 * possibly inside a `{ data }` envelope. Undefined when the response has none.
 */
export function localizedProfileOfDoctor(response: unknown): unknown {
  let record = asRecord(response);
  // The API client and the server may each wrap the body once.
  for (let depth = 0; record && depth < 2 && !("doctor" in record) && asRecord(record.data); depth += 1) {
    record = asRecord(record.data);
  }
  if (!record) return undefined;
  return asRecord(record.doctor)?.localizedProfile ?? record.localizedProfile;
}
