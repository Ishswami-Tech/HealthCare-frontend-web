"use client";

import { useQueryData } from "../core/useQueryData";
import { useMutationOperation } from "../core/useMutationOperation";
import { useAuth } from "../auth/useAuth";
import {
  fetchHealthLibraryCategories,
  fetchHealthLibraryPosts,
  type HealthLibraryCategory,
  type HealthLibraryLanguage,
  type HealthLibraryPost,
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

export type {
  HealthLibraryCategoryInput,
  HealthLibraryTranslation,
  HealthLibraryTranslationInput,
  HealthLibraryTranslationList,
} from "@/lib/actions/health-library-admin.server";

/**
 * Staff side of the Health Library: every post (any status, as written), the clinic's
 * categories (empty ones included) and a post's translations. Keys sit under "healthLibrary"
 * so a change also refreshes what patients see on this browser.
 */
export const healthLibraryStaffKeys = {
  posts: (clinicId: string | undefined) => ["healthLibrary", "staff", "posts", clinicId] as const,
  categories: (clinicId: string | undefined) => ["healthLibrary", "staff", "categories", clinicId] as const,
  translations: (clinicId: string | undefined, postId: string) =>
    ["healthLibrary", "staff", "translations", clinicId, postId] as const,
};

const STAFF_POSTS_LIMIT = 100;

function useStaffScope() {
  const { session } = useAuth();
  const user = session?.user as { id?: string; clinicId?: string; primaryClinicId?: string } | undefined;
  return { userId: user?.id, clinicId: user?.clinicId || user?.primaryClinicId || undefined };
}

/** Throws the action's message so React Query (and the mutation toasts) see a failure. */
function unwrap<T>(result: { success: true; data: T } | { success: false; error: string }): T {
  if (!result.success) throw new Error(result.error);
  return result.data;
}

/** Every post of the clinic, drafts and archived included, in the language it was written in. */
export const useStaffLibraryPosts = () => {
  const { userId, clinicId } = useStaffScope();
  return useQueryData<HealthLibraryPost[]>(
    healthLibraryStaffKeys.posts(clinicId),
    async () => unwrap(await fetchHealthLibraryPosts({ limit: STAFF_POSTS_LIMIT })).items,
    { enabled: !!userId, staleTime: 60 * 1000, refetchOnWindowFocus: false }
  );
};

/** The clinic's categories in its order, with post counts (staff also get empty ones). */
export const useStaffLibraryCategories = () => {
  const { userId, clinicId } = useStaffScope();
  return useQueryData<HealthLibraryCategory[]>(
    healthLibraryStaffKeys.categories(clinicId),
    async () => unwrap(await fetchHealthLibraryCategories("en")),
    { enabled: !!userId, staleTime: 60 * 1000, refetchOnWindowFocus: false }
  );
};

export const useLibraryTranslations = (postId: string | null) => {
  const { userId, clinicId } = useStaffScope();
  return useQueryData<HealthLibraryTranslationList>(
    healthLibraryStaffKeys.translations(clinicId, postId ?? ""),
    async () => unwrap(await fetchHealthLibraryTranslations(postId ?? "")),
    { enabled: !!userId && !!postId, staleTime: 30 * 1000, refetchOnWindowFocus: false }
  );
};

const INVALIDATE = [["healthLibrary"]];

export const useSaveLibraryCategory = () =>
  useMutationOperation(
    async ({ id, input }: { id?: string; input: HealthLibraryCategoryInput }) =>
      unwrap(id ? await updateHealthLibraryCategory(id, input) : await createHealthLibraryCategory(input)),
    {
      toastId: "health-library-category-save",
      loadingMessage: "Saving category…",
      successMessage: "Category saved",
      errorMessage: "The category could not be saved",
      invalidateQueries: INVALIDATE,
    }
  );

export const useDeleteLibraryCategory = () =>
  useMutationOperation(async (id: string) => unwrap(await deleteHealthLibraryCategory(id)), {
    toastId: "health-library-category-delete",
    loadingMessage: "Deleting category…",
    successMessage: "Category deleted",
    errorMessage: "The category could not be deleted",
    invalidateQueries: INVALIDATE,
  });

export const useUpdateLibraryPostMeta = () =>
  useMutationOperation(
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
      invalidateQueries: INVALIDATE,
    }
  );

export const useSaveLibraryTranslation = () =>
  useMutationOperation(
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
      invalidateQueries: INVALIDATE,
    }
  );

export const useRefreshLibraryTranslations = () =>
  useMutationOperation(
    async ({ postId, force }: { postId: string; force: boolean }) =>
      unwrap(await refreshHealthLibraryTranslations(postId, force)),
    {
      toastId: "health-library-translation-refresh",
      loadingMessage: "Translating…",
      successMessage: "Translations updated",
      errorMessage: "Translation is not available right now",
      invalidateQueries: INVALIDATE,
    }
  );
