"use client";

import { create } from "zustand";
import { useLanguage } from "@/lib/i18n/context";
import type { SupportedLanguage } from "@/lib/i18n/config";

/**
 * The Health Library reading language. It follows the app's language (the one a patient sets in
 * Settings); the switcher on the library pages only overrides it for this visit. The override is
 * not persisted, so there is still one stored language preference.
 */
interface LibraryLanguageState {
  /** Chosen on a library page; null follows the app's language. */
  override: SupportedLanguage | null;
  setOverride: (language: SupportedLanguage | null) => void;
}

export const useLibraryLanguageStore = create<LibraryLanguageState>()((set) => ({
  override: null,
  setOverride: (override) => set({ override }),
}));

/** The reading language: the library override when one was picked, else the app's language. */
export const useLibraryLanguage = (): SupportedLanguage => {
  const { language } = useLanguage();
  const override = useLibraryLanguageStore((state) => state.override);
  return override ?? language;
};
