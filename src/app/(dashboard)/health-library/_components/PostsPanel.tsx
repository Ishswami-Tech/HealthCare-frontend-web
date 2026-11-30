"use client";

import { useMemo, useState } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyBlock, ListRow, LoadError, Note, Pill, SkeletonRows, Surface } from "@/components/tbd";
import {
  useStaffLibraryCategories,
  useStaffLibraryPosts,
  useUpdateLibraryPostMeta,
} from "@/hooks/query/useHealthLibraryAdmin";
import type { HealthLibraryLanguage, HealthLibraryPost } from "@/lib/actions/health-library.server";
import { LANGUAGE_OPTIONS, sameName } from "./library-staff.logic";
import { TranslationsDrawer } from "./TranslationsDrawer";

const STATUS_TONE = { PUBLISHED: "green", DRAFT: "amber", ARCHIVED: "slate" } as const;

/**
 * Every post of the clinic with the two things that decide how patients find and read it:
 * the language it is written in (translations are made from it) and its treatment type.
 */
export function PostsPanel() {
  const posts = useStaffLibraryPosts();
  const categories = useStaffLibraryCategories();
  const update = useUpdateLibraryPostMeta();
  const [open, setOpen] = useState<HealthLibraryPost | null>(null);

  const categoryNames = useMemo(() => {
    const names = (categories.data ?? []).map((category) => category.name);
    for (const post of posts.data ?? []) {
      if (post.category && !names.some((name) => sameName(name, post.category))) names.push(post.category);
    }
    return names;
  }, [categories.data, posts.data]);

  if (posts.error && !posts.data) {
    return <LoadError title="Posts could not be loaded" message={posts.error.message} onRetry={() => void posts.refetch()} />;
  }

  const list = posts.data ?? [];
  return (
    <>
      <Note tone="blue">
        Set the language each post is written in: Hindi, Marathi and English versions are translated from
        it. Changing a post&apos;s text marks its automatic translations as outdated and they are redone.
      </Note>
      <Surface>
        {posts.isPending ? (
          <SkeletonRows rows={6} />
        ) : list.length === 0 ? (
          <EmptyBlock title="No posts yet" description="Posts the clinic writes will be listed here." />
        ) : (
          list.map((post) => {
            const language = post.originalLanguage ?? post.language ?? "en";
            return (
              <ListRow
                key={post.id}
                title={post.title}
                description={[post.status === "PUBLISHED" ? "Published" : post.status.toLowerCase(), post.readTime]
                  .filter(Boolean)
                  .join(" · ")}
                right={
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    <Pill tone={STATUS_TONE[post.status]}>{post.status.toLowerCase()}</Pill>
                    <Select
                      value={language}
                      onValueChange={(value) =>
                        void update.mutateAsync({ id: post.id, language: value as HealthLibraryLanguage })
                      }
                    >
                      <SelectTrigger className="h-9 w-[150px]" aria-label={`Language of ${post.title}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={categoryNames.find((name) => sameName(name, post.category)) ?? post.category}
                      onValueChange={(value) => void update.mutateAsync({ id: post.id, category: value })}
                    >
                      <SelectTrigger className="h-9 w-[170px]" aria-label={`Category of ${post.title}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categoryNames.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => setOpen(post)}>
                      <Languages aria-hidden="true" /> Translations
                    </Button>
                  </div>
                }
              />
            );
          })
        )}
      </Surface>
      <TranslationsDrawer post={open} onClose={() => setOpen(null)} />
    </>
  );
}
