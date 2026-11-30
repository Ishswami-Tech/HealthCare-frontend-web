"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { HealthLibraryLanguage } from "@/lib/actions/health-library.server";

/**
 * The Health Library reading language (English / हिंदी / मराठी). A browser-local preference:
 * it is only sent as `lang=` with library requests, separate from the rest of the app's language.
 */
interface LibraryLanguageState {
  language: HealthLibraryLanguage;
  setLanguage: (language: HealthLibraryLanguage) => void;
}

export const useLibraryLanguageStore = create<LibraryLanguageState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (language) => {
        if (language === "en" || language === "hi" || language === "mr") set({ language });
      },
    }),
    {
      name: "health-library-language",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

/** The reading language (English until the stored choice has loaded). */
export const useLibraryLanguage = (): HealthLibraryLanguage => useLibraryLanguageStore((state) => state.language);
