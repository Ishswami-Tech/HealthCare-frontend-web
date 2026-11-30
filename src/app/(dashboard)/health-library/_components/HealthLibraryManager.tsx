"use client";

import { useState } from "react";
import { SegTabs, TbdPage } from "@/components/tbd";
import { CategoriesPanel } from "./CategoriesPanel";
import { PostsPanel } from "./PostsPanel";

type View = "posts" | "categories";

/** Staff Health Library: posts (language, category, translations) and the category list. */
export function HealthLibraryManager() {
  const [view, setView] = useState<View>("posts");
  return (
    <TbdPage
      title="Health Library"
      description="Set the language and treatment type of each post, check its Hindi / Marathi / English translations, and manage the clinic's categories."
    >
      <SegTabs<View>
        options={[
          { value: "posts", label: "Posts" },
          { value: "categories", label: "Categories" },
        ]}
        value={view}
        onChange={setView}
        ariaLabel="Health Library sections"
      />
      {view === "posts" ? <PostsPanel /> : <CategoriesPanel />}
    </TbdPage>
  );
}
