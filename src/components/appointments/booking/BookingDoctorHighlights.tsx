"use client";

import { useId, useState } from "react";
import { Award, ChevronDown, ChevronUp } from "lucide-react";

/** Lines shown before "Show all". */
const PREVIEW = 4;

/**
 * The doctor's recognitions as icon-in-a-tinted-square rows; the first few, then "Show all N".
 * `icon` is the doctor's own emoji; lines without one get an award badge.
 */
export function BookingDoctorHighlights({
  items,
}: {
  items: ReadonlyArray<{ icon?: string | undefined; text: string }>;
}) {
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  if (items.length === 0) return null;
  const shown = showAll ? items : items.slice(0, PREVIEW);
  const hidden = items.length - PREVIEW;
  return (
    <div className="flex flex-col gap-2">
      <ul id={listId} className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Recognitions">
        {shown.map((item, index) => (
          <li key={`${index}-${item.text}`} className="flex items-center gap-2.5 text-[13px] leading-snug text-ink">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-mint-soft text-[15px] leading-none"
              aria-hidden="true"
            >
              {item.icon ? item.icon : <Award className="size-4 text-brand" strokeWidth={2} />}
            </span>
            <span className="min-w-0 break-words font-medium">{item.text}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={listId}
          onClick={() => setShowAll((value) => !value)}
          className="inline-flex min-h-11 items-center gap-1 self-start rounded-md text-[13px] font-bold text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {showAll ? "Show less" : `Show all ${items.length}`}
          {showAll ? (
            <ChevronUp className="size-4" strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" strokeWidth={2.4} aria-hidden="true" />
          )}
        </button>
      ) : null}
    </div>
  );
}
