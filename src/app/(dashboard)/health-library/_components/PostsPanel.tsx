"use client";

import { useMemo, useState } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  EmptyBlock,
  ListRow,
  LoadError,
  Note,
  Pager,
  Pill,
  SkeletonRows,
  Surface,
  serverPaging,
} from "@/components/tbd";
import {
  STAFF_POSTS_PAGE_SIZE,
  useStaffLibraryCategories,
  useStaffLibraryPosts,
  useUpdateLibraryPostMeta,
} from "@/hooks/query/useHealthLibraryAdmin";
import { SUPPORTED_LANGUAGES, locales } from "@/lib/i18n/config";
import type { HealthLibraryLanguage, HealthLibraryPost } from "@/lib/actions/health-library.server";
import { sameCategory } from "@/app/(dashboard)/patient/library/_components/library.language";
import { TranslationsDrawer } from "./TranslationsDrawer";

const STATUS_TONE = { PUBLISHED: "green", DRAFT: "amber", ARCHIVED: "slate" } as const;

/** "हिंदी (Hindi)": the language in its own script, with its English name when that differs. */
const languageLabel = (language: HealthLibraryLanguage) => {
  const { name, nativeName } = SUPPORTED_LANGUAGES[language];
  return name === nativeName ? name : `${nativeName} (${name})`;
};

/**
 * Every post of the clinic with the two things that decide how patients find and read it:
 * the language it is written in (translations are made from it) and its treatment type.
 */
export function PostsPanel() {
  const [page, setPage] = useState(1);
  const posts = useStaffLibraryPosts(page);
  const categories = useStaffLibraryCategories();
  const update = useUpdateLibraryPostMeta();
  const [open, setOpen] = useState<HealthLibraryPost | null>(null);

  const categoryNames = useMemo(() => {
    const names = (categories.data ?? []).map((category) => category.name);
    for (const post of posts.data?.items ?? []) {
      if (post.category && !names.some((name) => sameCategory(name, post.category))) names.push(post.category);
    }
    return names;
  }, [categories.data, posts.data]);

  if (posts.error && !posts.data) {
    return <LoadError title="Posts could not be loaded" message={posts.error.message} onRetry={() => void posts.refetch()} />;
  }

  const list = posts.data?.items ?? [];
  const total = posts.data?.total ?? 0;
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
                {...(post.readTime ? { description: post.readTime } : {})}
                right={
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    <Pill tone={STATUS_TONE[post.status]}>{post.status.toLowerCase()}</Pill>
                    <Select
                      value={language}
                      onValueChange={(value) => update.mutate({ id: post.id, language: value as HealthLibraryLanguage })}
                    >
                      <SelectTrigger className="h-9 w-[150px]" aria-label={`Language of ${post.title}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {locales.map((value) => (
                          <SelectItem key={value} value={value}>
                            {languageLabel(value)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={categoryNames.find((name) => sameCategory(name, post.category)) ?? post.category}
                      onValueChange={(value) => update.mutate({ id: post.id, category: value })}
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
        <Pager
          paging={serverPaging({ page, pageSize: STAFF_POSTS_PAGE_SIZE, total, rowCount: list.length, onPageChange: setPage })}
          noun="posts"
          busy={posts.isFetching}
          hideWhenSinglePage
          label="Post pages"
        />
      </Surface>
      <TranslationsDrawer post={open} onClose={() => setOpen(null)} />
    </>
  );
}
