import type { Metadata } from "next";
import { HealthLibraryManager } from "./_components/HealthLibraryManager";

export const metadata: Metadata = { title: "Health Library" };

/** Staff Health Library: posts' language / category, their translations, and the category list. */
export default function HealthLibraryStaffPage() {
  return <HealthLibraryManager />;
}
