"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLanguage } from "@/lib/i18n/context";
import { localeNames, locales, type SupportedLanguage } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { useLibraryLanguage, useLibraryLanguageStore } from "@/stores/library-language.store";

/**
 * English / हिंदी / मराठी switch for the library pages: a single-choice radio group (Radix toggle
 * group) drawn like the segmented control. It starts at the app's language; another choice
 * holds for this visit only (see `library-language.store`).
 */
export function LibraryLanguageSwitcher({ className }: { className?: string }) {
  const { language: appLanguage } = useLanguage();
  const language = useLibraryLanguage();
  const setOverride = useLibraryLanguageStore((state) => state.setOverride);

  return (
    <ToggleGroup
      type="single"
      spacing={1}
      value={language}
      // Radix sends "" when the checked item is pressed again: keep the current choice then.
      onValueChange={(value) => {
        if (!value) return;
        const next = value as SupportedLanguage;
        setOverride(next === appLanguage ? null : next);
      }}
      aria-label="Reading language"
      className={cn("max-w-full gap-1 self-start rounded-[13px] bg-[#e8eef5] p-1 dark:bg-white/10", className)}
    >
      {locales.map((value) => (
        <ToggleGroupItem
          key={value}
          value={value}
          lang={value}
          className={cn(
            "min-h-[38px] rounded-[10px] px-[18px] text-sm font-medium text-ink-soft hover:bg-transparent hover:text-ink",
            "focus-visible:ring-2 focus-visible:ring-brand/40",
            "data-[state=on]:bg-card data-[state=on]:font-bold data-[state=on]:text-brand data-[state=on]:shadow-[0_1px_3px_rgba(15,27,45,0.12)]",
          )}
        >
          {localeNames[value]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
