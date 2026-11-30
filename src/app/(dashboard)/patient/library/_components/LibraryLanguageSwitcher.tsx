"use client";

import { SegTabs } from "@/components/tbd";
import { useLibraryLanguageStore } from "@/stores/library-language.store";
import { LIBRARY_LANGUAGE_OPTIONS } from "./library.language";

/** English / हिंदी / मराठी switch for the library pages. The choice stays in this browser. */
export function LibraryLanguageSwitcher({ className }: { className?: string }) {
  const language = useLibraryLanguageStore((state) => state.language);
  const setLanguage = useLibraryLanguageStore((state) => state.setLanguage);
  return (
    <SegTabs
      options={[...LIBRARY_LANGUAGE_OPTIONS]}
      value={language}
      onChange={setLanguage}
      ariaLabel="Reading language"
      {...(className ? { className } : {})}
    />
  );
}
