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
  fieldAria,
} from "@/components/tbd";
import {
  useAddLibraryCategories,
  useDeleteLibraryCategory,
  useSaveLibraryCategory,
  useStaffLibraryCategories,
} from "@/hooks/query/useHealthLibraryAdmin";
import useZodForm from "@/hooks/utils/useZodForm";
import type { HealthLibraryCategory } from "@/lib/actions/health-library.server";
import { sameCategory } from "@/app/(dashboard)/patient/library/_components/library.language";
import {
  EMPTY_CATEGORY_DRAFT,
  MAX_CATEGORY_SORT_ORDER,
  STARTER_CATEGORIES,
  categoryFormSchema,
  categoryInput,
  starterSortOrders,
  toCategoryDraft,
  type CategoryDraft,
} from "./library-staff.logic";

/**
 * The clinic's treatment types. Patients filter the library by these; only categories with
 * published posts are shown to them. Renaming moves the posts with it; a category that still
 * has posts cannot be deleted.
 */
export function CategoriesPanel() {
  const categories = useStaffLibraryCategories();
  const remove = useDeleteLibraryCategory();
  const addMany = useAddLibraryCategories();
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<HealthLibraryCategory | null>(null);

  const list = categories.data ?? [];
  const listed = list.filter((category) => category.id);
  const missingStarters = STARTER_CATEGORIES.filter(
    (starter) => !listed.some((category) => sameCategory(category.name, starter.name))
  );

  const addStarters = () => {
    const orders = starterSortOrders(
      listed.map((category) => category.sortOrder),
      missingStarters.length
    );
    addMany.mutate(
      missingStarters.map((starter, index) => ({
        name: starter.name,
        names: { hi: starter.hi, mr: starter.mr },
        sortOrder: orders[index] ?? MAX_CATEGORY_SORT_ORDER,
      }))
    );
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
        <Button size="md" onClick={() => setDraft(EMPTY_CATEGORY_DRAFT)}>
          <Plus aria-hidden="true" /> Add category
        </Button>
        {missingStarters.length > 0 ? (
          <Button variant="outline" size="md" disabled={addMany.isPending} onClick={addStarters}>
            <Sparkles aria-hidden="true" />
            {addMany.isPending ? "Adding…" : `Add the starter list (${missingStarters.length})`}
          </Button>
        ) : null}
      </div>

      <Note tone="blue">
        Patients see a category only when it has published posts, in the order below and in their
        reading language. When you add a category, Hindi and Marathi names left empty are translated
        automatically if translation is switched on.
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
                    onClick={() => setDraft(toCategoryDraft(category))}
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
        busy={busy}
        title={draft?.id ? "Edit category" : "Add category"}
        description={
          draft?.id
            ? "Renaming also moves every post of this category to the new name."
            : "A treatment type patients can filter the library by."
        }
      >
        {draft ? (
          <CategoryForm
            key={draft.id ?? `new-${draft.values.name}`}
            draft={draft}
            onBusyChange={setBusy}
            onDone={() => setDraft(null)}
          />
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
        onConfirm={() => {
          if (!deleting?.id) return;
          // Stays open on failure (the hook shows the error).
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
        }}
      />
    </>
  );
}

/** Add / edit form of one category (zod-validated; see `categoryFormSchema`). */
function CategoryForm({
  draft,
  onBusyChange,
  onDone,
}: {
  draft: CategoryDraft;
  onBusyChange: (busy: boolean) => void;
  onDone: () => void;
}) {
  const save = useSaveLibraryCategory();
  const editing = draft.id !== null;
  const form = useZodForm(
    categoryFormSchema,
    (values) => {
      const input = categoryInput(draft, values);
      onBusyChange(true);
      save.mutate(
        {
          ...(draft.id ? { id: draft.id } : {}),
          input,
          renamed: editing && !sameCategory(input.name, draft.values.name),
        },
        {
          onSuccess: onDone,
          onSettled: () => onBusyChange(false),
        }
      );
    },
    draft.values
  );
  const { errors } = form.formState;
  // Only adding fills in missing names automatically (the backend translates on create only).
  const nameHint = editing ? undefined : "Leave empty to translate automatically.";

  return (
    <form className="contents" noValidate onSubmit={(event) => void form.onFormSubmit(event)}>
      <SideDrawerBody>
        <Field label="Name (English)" htmlFor="category-name" required error={errors.name?.message}>
          <Input {...fieldAria("category-name", errors.name?.message)} maxLength={60} {...form.register("name")} />
        </Field>
        <Field label="Hindi name" htmlFor="category-hi" hint={nameHint} error={errors.hi?.message}>
          <Input
            {...fieldAria("category-hi", errors.hi?.message, !!nameHint)}
            maxLength={60}
            lang="hi"
            {...form.register("hi")}
          />
        </Field>
        <Field label="Marathi name" htmlFor="category-mr" hint={nameHint} error={errors.mr?.message}>
          <Input
            {...fieldAria("category-mr", errors.mr?.message, !!nameHint)}
            maxLength={60}
            lang="mr"
            {...form.register("mr")}
          />
        </Field>
        <Field
          label="Position"
          htmlFor="category-order"
          hint={`Lower numbers come first (0 to ${MAX_CATEGORY_SORT_ORDER}).`}
          error={errors.sortOrder?.message}
        >
          <Input
            {...fieldAria("category-order", errors.sortOrder?.message, true)}
            inputMode="numeric"
            {...form.register("sortOrder")}
          />
        </Field>
      </SideDrawerBody>
      <SideDrawerActions>
        <Button type="button" variant="outline" size="md" disabled={save.isPending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="md" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </SideDrawerActions>
    </form>
  );
}
