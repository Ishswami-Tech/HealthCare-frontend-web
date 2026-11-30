"use client";

import { useState } from "react";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ConfirmDialog,
  EmptyBlock,
  Field,
  ListRow,
  LoadError,
  Note,
  Pill,
  SideDrawer,
  SideDrawerActions,
  SideDrawerBody,
  SkeletonRows,
  Surface,
} from "@/components/tbd";
import {
  useDeleteLibraryCategory,
  useSaveLibraryCategory,
  useStaffLibraryCategories,
} from "@/hooks/query/useHealthLibraryAdmin";
import type { HealthLibraryCategory } from "@/lib/actions/health-library.server";
import { STARTER_CATEGORIES, sameName } from "./library-staff.logic";

interface Draft {
  id?: string;
  name: string;
  hi: string;
  mr: string;
  sortOrder: string;
}

const EMPTY_DRAFT: Draft = { name: "", hi: "", mr: "", sortOrder: "" };

function toDraft(category: HealthLibraryCategory): Draft {
  return {
    ...(category.id ? { id: category.id } : {}),
    name: category.name,
    hi: category.names?.hi ?? "",
    mr: category.names?.mr ?? "",
    sortOrder: category.id ? String(category.sortOrder) : "",
  };
}

/**
 * The clinic's treatment types. Patients filter the library by these; only categories with
 * published posts are shown to them. Renaming moves the posts with it; a category that still
 * has posts cannot be deleted.
 */
export function CategoriesPanel() {
  const categories = useStaffLibraryCategories();
  const save = useSaveLibraryCategory();
  const remove = useDeleteLibraryCategory();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<HealthLibraryCategory | null>(null);
  const [addingStarters, setAddingStarters] = useState(false);

  const list = categories.data ?? [];
  const listed = list.filter((category) => category.id);
  const missingStarters = STARTER_CATEGORIES.filter((starter) => !listed.some((c) => sameName(c.name, starter.name)));

  const submit = async () => {
    if (!draft || !draft.name.trim()) return;
    const order = Number.parseInt(draft.sortOrder, 10);
    const names = {
      ...(draft.hi.trim() ? { hi: draft.hi.trim() } : {}),
      ...(draft.mr.trim() ? { mr: draft.mr.trim() } : {}),
    };
    await save.mutateAsync({
      ...(draft.id ? { id: draft.id } : {}),
      input: { name: draft.name.trim(), names, ...(Number.isFinite(order) ? { sortOrder: order } : {}) },
    });
    setDraft(null);
  };

  const addStarters = async () => {
    setAddingStarters(true);
    try {
      const start = listed.reduce((max, c) => Math.max(max, c.sortOrder), 0);
      for (const [index, starter] of missingStarters.entries()) {
        await save.mutateAsync({
          input: {
            name: starter.name,
            names: { hi: starter.hi, mr: starter.mr },
            sortOrder: start + (index + 1) * 10,
          },
        });
      }
    } finally {
      setAddingStarters(false);
    }
  };

  if (categories.error && !categories.data) {
    return (
      <LoadError
        title="Categories could not be loaded"
        message={categories.error.message}
        onRetry={() => void categories.refetch()}
      />
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="md" onClick={() => setDraft({ ...EMPTY_DRAFT })}>
          <Plus aria-hidden="true" /> Add category
        </Button>
        {missingStarters.length > 0 ? (
          <Button variant="outline" size="md" disabled={addingStarters} onClick={() => void addStarters()}>
            <Sparkles aria-hidden="true" />
            {addingStarters ? "Adding…" : `Add the starter list (${missingStarters.length})`}
          </Button>
        ) : null}
      </div>

      <Note tone="blue">
        Patients see a category only when it has published posts, in the order below and in their
        reading language. Hindi and Marathi names left empty are translated automatically when
        translation is switched on.
      </Note>

      <Surface>
        {categories.isPending ? (
          <SkeletonRows rows={5} />
        ) : list.length === 0 ? (
          <EmptyBlock
            title="No categories yet"
            description="Add the treatment types your posts are about, for example Eyes, Pregnancy or Autism."
          />
        ) : (
          list.map((category) => (
            <ListRow
              key={category.id ?? `unlisted-${category.name}`}
              title={category.name}
              description={
                [category.names?.hi, category.names?.mr].filter(Boolean).join(" · ") ||
                (category.id ? "No Hindi / Marathi names yet" : "Used by posts but not in your list yet")
              }
              right={
                <div className="flex shrink-0 items-center gap-2">
                  <Pill tone={category.postCount > 0 ? "green" : "slate"}>
                    {category.postCount} {category.postCount === 1 ? "post" : "posts"}
                  </Pill>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDraft(toDraft(category))}
                    aria-label={category.id ? `Edit ${category.name}` : `Add ${category.name} to the list`}
                  >
                    {category.id ? <Pencil aria-hidden="true" /> : <Plus aria-hidden="true" />}
                    {category.id ? "Edit" : "Add to list"}
                  </Button>
                  {category.id ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleting(category)}
                      aria-label={`Delete ${category.name}`}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              }
            />
          ))
        )}
      </Surface>

      <SideDrawer
        open={draft !== null}
        onClose={() => setDraft(null)}
        busy={save.isPending}
        title={draft?.id ? "Edit category" : "Add category"}
        description={
          draft?.id
            ? "Renaming also moves every post of this category to the new name."
            : "A treatment type patients can filter the library by."
        }
      >
        {draft ? (
          <>
            <SideDrawerBody>
              <Field label="Name (English)" htmlFor="category-name" required>
                <Input
                  id="category-name"
                  value={draft.name}
                  maxLength={60}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </Field>
              <Field label="Hindi name" htmlFor="category-hi" hint="Leave empty to translate automatically.">
                <Input
                  id="category-hi"
                  value={draft.hi}
                  maxLength={60}
                  lang="hi"
                  onChange={(event) => setDraft({ ...draft, hi: event.target.value })}
                />
              </Field>
              <Field label="Marathi name" htmlFor="category-mr" hint="Leave empty to translate automatically.">
                <Input
                  id="category-mr"
                  value={draft.mr}
                  maxLength={60}
                  lang="mr"
                  onChange={(event) => setDraft({ ...draft, mr: event.target.value })}
                />
              </Field>
              <Field label="Position" htmlFor="category-order" hint="Lower numbers come first.">
                <Input
                  id="category-order"
                  inputMode="numeric"
                  value={draft.sortOrder}
                  onChange={(event) => setDraft({ ...draft, sortOrder: event.target.value.replace(/\D/g, "") })}
                />
              </Field>
            </SideDrawerBody>
            <SideDrawerActions>
              <Button variant="outline" size="md" disabled={save.isPending} onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button size="md" disabled={save.isPending || !draft.name.trim()} onClick={() => void submit()}>
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            </SideDrawerActions>
          </>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.name ?? ""}”?`}
        description={
          deleting && deleting.postCount > 0
            ? `It still has ${deleting.postCount} post(s). Move them to another category first.`
            : "Patients will no longer see this category."
        }
        confirmLabel="Delete"
        busyLabel="Deleting…"
        tone="danger"
        busy={remove.isPending}
        confirmDisabled={!deleting || deleting.postCount > 0}
        onConfirm={async () => {
          if (deleting?.id) await remove.mutateAsync(deleting.id);
          setDeleting(null);
        }}
      />
    </>
  );
}
