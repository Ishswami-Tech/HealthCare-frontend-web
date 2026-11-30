'use server';

import { authenticatedApi } from './auth.server';
import {
  actionFailure,
  actionSuccess,
  caughtFailure,
  clinicHeaders,
  resolveClinicContext,
  statusFailure,
  type ActionResult,
} from './_shared';
import { API_ENDPOINTS } from '../config/config';
import { locales } from '../i18n/config';
import type {
  HealthLibraryCategory,
  HealthLibraryLanguage,
  HealthLibraryPost,
  HealthLibrarySection,
} from './health-library.server';

/**
 * Health Library staff actions: the clinic's category list, a post's language / category,
 * and its translations. The backend allows categories to DOCTOR / CLINIC_ADMIN / SUPER_ADMIN
 * and the post and translation routes to those plus RECEPTIONIST; it stays the real boundary.
 *
 *   POST   health-library/categories                       add (missing hi/mr names are machine-translated)
 *   PATCH  health-library/categories/:id                   rename (moves its posts) / names (replaces all) / order
 *   DELETE health-library/categories/:id                   delete an empty category (409 otherwise)
 *   PATCH  health-library/:id                              post language / category
 *   GET    health-library/:id/translations                 the post's translations
 *   PUT    health-library/:id/translations/:language       save a staff translation
 *   POST   health-library/:id/translations/refresh         make machine translations now (503 when not configured)
 */

export type CategoryNames = Partial<Record<HealthLibraryLanguage, string>>;

export interface HealthLibraryCategoryInput {
  name: string;
  names?: CategoryNames;
  sortOrder?: number;
}

export interface HealthLibraryTranslation {
  language: HealthLibraryLanguage;
  title: string;
  summary: string;
  sections: HealthLibrarySection[];
  whenToSeeDoctor: string | null;
  source: 'MACHINE' | 'MANUAL';
  /** Made from an older version of the original. */
  outdated: boolean;
  updatedAt: string;
}

export interface HealthLibraryTranslationList {
  originalLanguage: HealthLibraryLanguage;
  machineTranslationEnabled: boolean;
  items: HealthLibraryTranslation[];
}

export interface HealthLibraryTranslationInput {
  title: string;
  summary: string;
  sections: HealthLibrarySection[];
  whenToSeeDoctor?: string | null;
}

/** Runs one clinic-scoped request and maps its status the way the other library actions do. */
async function send<T>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  what: string,
  body?: object
): Promise<ActionResult<T>> {
  try {
    const context = await resolveClinicContext('manage the health library');
    if (!context.success) {
      return context;
    }
    const { status, data } = await authenticatedApi<T>(endpoint, {
      method,
      headers: { ...clinicHeaders(context.clinicId), 'Content-Type': 'application/json' },
      omitClinicId: true,
      cache: 'no-store',
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const failure = statusFailure(status, what);
    if (failure) {
      return failure;
    }
    return actionSuccess(data);
  } catch (error) {
    return caughtFailure(error);
  }
}

export async function createHealthLibraryCategory(
  input: HealthLibraryCategoryInput
): Promise<ActionResult<HealthLibraryCategory>> {
  if (!input.name.trim()) return actionFailure('A category name is required', 'UNKNOWN');
  return send(API_ENDPOINTS.HEALTH_LIBRARY.CATEGORIES, 'POST', 'Category', input);
}

export async function updateHealthLibraryCategory(
  id: string,
  input: Partial<HealthLibraryCategoryInput>
): Promise<ActionResult<HealthLibraryCategory>> {
  return send(API_ENDPOINTS.HEALTH_LIBRARY.CATEGORY(id), 'PATCH', 'Category', input);
}

export async function deleteHealthLibraryCategory(id: string): Promise<ActionResult<null>> {
  const result = await send<null>(API_ENDPOINTS.HEALTH_LIBRARY.CATEGORY(id), 'DELETE', 'Category');
  return result.success ? actionSuccess(null) : result;
}

/**
 * Sets the language a post is written in and/or its category. Only those two fields are sent
 * (the PATCH route accepts every post field), whatever else the caller's object carries.
 */
export async function updateHealthLibraryPostMeta(
  id: string,
  input: { language?: HealthLibraryLanguage; category?: string }
): Promise<ActionResult<HealthLibraryPost>> {
  const language = (locales as readonly string[]).includes(String(input.language)) ? input.language : undefined;
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  if (!language && !category) return actionFailure('Choose a language or a category', 'UNKNOWN');
  return send(API_ENDPOINTS.HEALTH_LIBRARY.GET_BY_ID(id), 'PATCH', 'Library item', {
    ...(language ? { language } : {}),
    ...(category ? { category } : {}),
  });
}

export async function fetchHealthLibraryTranslations(
  postId: string
): Promise<ActionResult<HealthLibraryTranslationList>> {
  return send(API_ENDPOINTS.HEALTH_LIBRARY.TRANSLATIONS(postId), 'GET', 'Translations');
}

export async function saveHealthLibraryTranslation(
  postId: string,
  language: HealthLibraryLanguage,
  input: HealthLibraryTranslationInput
): Promise<ActionResult<HealthLibraryTranslation>> {
  return send(API_ENDPOINTS.HEALTH_LIBRARY.TRANSLATION(postId, language), 'PUT', 'Translation', input);
}

export async function refreshHealthLibraryTranslations(
  postId: string,
  force: boolean
): Promise<ActionResult<HealthLibraryTranslationList>> {
  return send(API_ENDPOINTS.HEALTH_LIBRARY.REFRESH_TRANSLATIONS(postId), 'POST', 'Translations', { force });
}
