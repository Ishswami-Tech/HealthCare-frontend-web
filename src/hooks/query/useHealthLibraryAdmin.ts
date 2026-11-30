"use client";

import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { useQueryData } from "../core/useQueryData";
import { useMutationOperation } from "../core/useMutationOperation";
import { useLibraryScope } from "./useHealthLibrary";
import {
  fetchHealthLibraryCategories,
  fetchHealthLibraryPosts,
  type HealthLibraryCategory,
  type HealthLibraryLanguage,
  type HealthLibraryList,
} from "@/lib/actions/health-library.server";
import {
  createHealthLibraryCategory,
  deleteHealthLibraryCategory,
  fetchHealthLibraryTranslations,
  refreshHealthLibraryTranslations,
  saveHealthLibraryTranslation,
  updateHealthLibraryCategory,
  updateHealthLibraryPostMeta,
  type HealthLibraryCategoryInput,
  type HealthLibraryTranslationInput,
  type HealthLibraryTranslationList,
} from "@/lib/actions/health-library-admin.server";
import { isTranslationOffError } from "@/app/(dashboard)/health-library/_components/library-staff.logic";

export type {
  HealthLibraryCategoryInput,
  HealthLibraryTranslation,
  HealthLibraryTranslationInput,
  HealthLibraryTranslationList,
} from "@/lib/actions/health-library-admin.server";

/**
 * Staff side of the Health Library: every post (any status, as written), the clinic's
 * categories (empty ones included) and a post's translations. Keys sit under "healthLibrary"
 * next to the patient keys (`healthLibraryKeys`); each mutation refreshes only what it changed.
 */
export const healthLibraryStaffKeys = {
  posts: (clinicId: string | undefined, offset = 0, limit = STAFF_POSTS_PAGE_SIZE) =>
    ["healthLibrary", "staff", "posts", clinicId, offset, limit] as const,
  categories: (clinicId: string | undefined) => ["healthLibrary", "staff", "categories", clinicId] as const,
  translations: (clinicId: string | undefined, postId: string) =>
    ["healthLibrary", "staff", "translations", clinicId, postId] as const,
};

export const STAFF_POSTS_PAGE_SIZE = 25;

/** Throws the action's message so React Query (and the mutation toasts) see a failure. */
function unwrap<T>(result: { success: true; data: T } | { success: false; error: string }): T {
  if (!result.success) throw new Error(result.error);
  return result.data;
}

/**
 * Prefixes to invalidate, clinic-scoped when the clinic is known (else the wider prefix).
 * Patient keys: `healthLibraryKeys` (list / overview / detail / categories, then clinicId).
 */
function libraryPrefixes(clinicId: string | undefined) {
  const scoped = (...parts: string[]) => (clinicId ? [...parts, clinicId] : parts);
  return {
    staffPosts: scoped("healthLibrary", "staff", "posts"),
    staffCategories: scoped("healthLibrary", "staff", "categories"),
    staffTranslations: (postId: string) =>
      clinicId ? ["healthLibrary", "staff", "translations", clinicId, postId] : ["healthLibrary", "staff", "translations"],
    lists: scoped("healthLibrary", "list"),
    overview: scoped("healthLibrary", "overview"),
    categories: scoped("healthLibrary", "categories"),
    details: scoped("healthLibrary", "detail"),
    detail: (postId: string) =>
      clinicId ? ["healthLibrary", "detail", clinicId, postId] : ["healthLibrary", "detail"],
  };
}

/** Invalidates each prefix once (active queries refetch, as with `useMutationOperation`). */
function useInvalidate() {
  const queryClient = useQueryClient();
  return (keys: string[][]) =>
    Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey, exact: false }))).then(() => undefined);
}

/** One page of the clinic's posts, drafts and archived included, in the language they were written in. */
export const useStaffLibraryPosts = (page: number, pageSize = STAFF_POSTS_PAGE_SIZE) => {
  const { userId, clinicId } = useLibraryScope();
  const offset = Math.max(0, page - 1) * pageSize;
  return useQueryData<HealthLibraryList>(
    healthLibraryStaffKeys.posts(clinicId, offset, pageSize),
    async () => unwrap(await fetchHealthLibraryPosts({ limit: pageSize, offset })),
    { enabled: !!userId, staleTime: 60 * 1000, refetchOnWindowFocus: false, placeholderData: keepPreviousData }
  );
};

/** The clinic's categories in its order, with post counts (staff also get empty ones). */
export const useStaffLibraryCategories = () => {
  const { userId, clinicId } = useLibraryScope();
  return useQueryData<HealthLibraryCategory[]>(
    healthLibraryStaffKeys.categories(clinicId),
    async () => unwrap(await fetchHealthLibraryCategories("en")),
    { enabled: !!userId, staleTime: 60 * 1000, refetchOnWindowFocus: false }
  );
};

export const useLibraryTranslations = (postId: string | null) => {
  const { userId, clinicId } = useLibraryScope();
  return useQueryData<HealthLibraryTranslationList>(
    healthLibraryStaffKeys.translations(clinicId, postId ?? ""),
    async () => unwrap(await fetchHealthLibraryTranslations(postId ?? "")),
    { enabled: !!userId && !!postId, staleTime: 30 * 1000, refetchOnWindowFocus: false }
  );
};

/**
 * Adds (no id) or edits a category. `renamed` says the name changed: the backend then moves the
 * category's posts, so the post lists are refreshed too.
 */
export const useSaveLibraryCategory = () => {
  const { clinicId } = useLibraryScope();
  const keys = libraryPrefixes(clinicId);
  const invalidate = useInvalidate();
  return useMutationOperation(
    async ({ id, input }: { id?: string; input: HealthLibraryCategoryInput; renamed?: boolean }) =>
      unwrap(id ? await updateHealthLibraryCategory(id, input) : await createHealthLibraryCategory(input)),
    {
      toastId: "health-library-category-save",
      loadingMessage: "Saving category…",
      successMessage: "Category saved",
      errorMessage: "The category could not be saved",
      invalidateQueries: [keys.staffCategories, keys.categories],
      onSuccess: (_data, { renamed }) =>
        renamed ? invalidate([keys.staffPosts, keys.lists, keys.overview, keys.details]) : undefined,
    }
  );
};

/** Creates several categories one after the other and refreshes the lists once at the end. */
export const useAddLibraryCategories = () => {
  const { clinicId } = useLibraryScope();
  const keys = libraryPrefixes(clinicId);
  const invalidate = useInvalidate();
  return useMutationOperation(
    async (inputs: HealthLibraryCategoryInput[]) => {
      let added = 0;
      for (const input of inputs) {
        const result = await createHealthLibraryCategory(input);
        if (!result.success) {
          throw new Error(
            added > 0 ? `${result.error} (${added} of ${inputs.length} categories were added)` : result.error
          );
        }
        added += 1;
      }
      return added;
    },
    {
      toastId: "health-library-category-starters",
      loadingMessage: "Adding categories…",
      successMessage: "Categories added",
      errorMessage: "The categories could not be added",
      invalidateQueries: [keys.staffCategories, keys.categories],
      // A run that stopped half-way still created some: show them.
      onError: () => {
        void invalidate([keys.staffCategories, keys.categories]);
      },
    }
  );
};

export const useDeleteLibraryCategory = () => {
  const { clinicId } = useLibraryScope();
  const keys = libraryPrefixes(clinicId);
  return useMutationOperation(async (id: string) => unwrap(await deleteHealthLibraryCategory(id)), {
    toastId: "health-library-category-delete",
    loadingMessage: "Deleting category…",
    successMessage: "Category deleted",
    errorMessage: "The category could not be deleted",
    invalidateQueries: [keys.staffCategories, keys.categories],
  });
};

/** Sets a post's language and/or category. */
export const useUpdateLibraryPostMeta = () => {
  const { clinicId } = useLibraryScope();
  const keys = libraryPrefixes(clinicId);
  const invalidate = useInvalidate();
  return useMutationOperation(
    async ({ id, language, category }: { id: string; language?: HealthLibraryLanguage; category?: string }) =>
      unwrap(
        await updateHealthLibraryPostMeta(id, {
          ...(language ? { language } : {}),
          ...(category ? { category } : {}),
        })
      ),
    {
      toastId: "health-library-post-meta",
      loadingMessage: "Saving…",
      successMessage: "Post updated",
      errorMessage: "The post could not be updated",
      invalidateQueries: [keys.staffPosts, keys.lists, keys.overview],
      onSuccess: (_data, { id, language, category }) =>
        invalidate([
          keys.detail(id),
          // A new original language changes which translations the post has.
          ...(language ? [keys.staffTranslations(id)] : []),
          // Moving a post changes the category counts.
          ...(category ? [keys.staffCategories, keys.categories] : []),
        ]),
    }
  );
};

/** What a new or redone translation changes: the post's translation list and what patients read. */
function useTranslationChanged() {
  const { clinicId } = useLibraryScope();
  const keys = libraryPrefixes(clinicId);
  const invalidate = useInvalidate();
  return (postId: string) =>
    invalidate([keys.staffTranslations(postId), keys.detail(postId), keys.lists, keys.overview]);
}

export const useSaveLibraryTranslation = () => {
  const translationChanged = useTranslationChanged();
  return useMutationOperation(
    async ({
      postId,
      language,
      input,
    }: {
      postId: string;
      language: HealthLibraryLanguage;
      input: HealthLibraryTranslationInput;
    }) => unwrap(await saveHealthLibraryTranslation(postId, language, input)),
    {
      toastId: "health-library-translation-save",
      loadingMessage: "Saving translation…",
      successMessage: "Translation saved",
      errorMessage: "The translation could not be saved",
      onSuccess: (_data, { postId }) => translationChanged(postId),
    }
  );
};

/**
 * Redoes a post's automatic translations (`force` also replaces staff ones). The backend's
 * "translation is not configured" refusal (503) is left to the caller to explain, without a toast.
 */
export const useRefreshLibraryTranslations = () => {
  const translationChanged = useTranslationChanged();
  return useMutationOperation(
    async ({ postId, force }: { postId: string; force: boolean }) =>
      unwrap(await refreshHealthLibraryTranslations(postId, force)),
    {
      toastId: "health-library-translation-refresh",
      loadingMessage: "Translating…",
      successMessage: "Translations updated",
      errorMessage: "Translation is not available right now",
      isHandledError: (error) => isTranslationOffError(error.message),
      onSuccess: (_data, { postId }) => translationChanged(postId),
    }
  );
};
