"use client";

import { useState } from "react";
import { Pencil, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Field,
  LoadErrorNote,
  Note,
  Pill,
  SideDrawer,
  SideDrawerActions,
  SideDrawerBody,
  SkeletonRows,
  SoftCard,
} from "@/components/tbd";
import {
  useLibraryTranslations,
  useRefreshLibraryTranslations,
  useSaveLibraryTranslation,
  type HealthLibraryTranslation,
  type HealthLibraryTranslationInput,
} from "@/hooks/query/useHealthLibraryAdmin";
import type { HealthLibraryLanguage, HealthLibraryPost } from "@/lib/actions/health-library.server";
import { LANGUAGE_NAME, translationErrorText } from "./library-staff.logic";

const ALL_LANGUAGES: HealthLibraryLanguage[] = ["en", "hi", "mr"];

/** The draft a staff member edits: the saved translation, or the original to translate from. */
function draftFrom(
  translation: HealthLibraryTranslation | undefined,
  post: HealthLibraryPost
): HealthLibraryTranslationInput {
  const source = translation ?? post;
  return {
    title: source.title,
    summary: source.summary,
    sections: (source.sections ?? []).map((section) => ({ ...section })),
    whenToSeeDoctor: source.whenToSeeDoctor ?? "",
  };
}

/**
 * A post's translations into the clinic's other languages: where each one comes from
 * (automatic or by staff), whether it is outdated, a form to correct it, and "Translate again".
 */
export function TranslationsDrawer({ post, onClose }: { post: HealthLibraryPost | null; onClose: () => void }) {
  const translations = useLibraryTranslations(post?.id ?? null);
  const save = useSaveLibraryTranslation();
  const refresh = useRefreshLibraryTranslations();
  const [editing, setEditing] = useState<{ language: HealthLibraryLanguage; draft: HealthLibraryTranslationInput } | null>(
    null
  );
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const data = translations.data;
  const original = data?.originalLanguage ?? post?.originalLanguage ?? "en";
  const others = ALL_LANGUAGES.filter((language) => language !== original);
  const busy = save.isPending || refresh.isPending;
  const hasManual = (data?.items ?? []).some((item) => item.source === "MANUAL");

  const close = () => {
    setEditing(null);
    setRefreshError(null);
    onClose();
  };

  const translateAgain = async (force: boolean) => {
    if (!post) return;
    setRefreshError(null);
    try {
      await refresh.mutateAsync({ postId: post.id, force });
    } catch (error) {
      setRefreshError(translationErrorText(error instanceof Error ? error.message : String(error)));
    }
  };

  const saveDraft = async () => {
    if (!post || !editing) return;
    const draft = editing.draft;
    await save.mutateAsync({
      postId: post.id,
      language: editing.language,
      input: {
        title: draft.title.trim(),
        summary: draft.summary.trim(),
        sections: draft.sections
          .map((section) => ({ heading: section.heading.trim(), body: section.body.trim() }))
          .filter((section) => section.heading && section.body),
        whenToSeeDoctor: draft.whenToSeeDoctor?.trim() || null,
      },
    });
    setEditing(null);
  };

  const setDraft = (patch: Partial<HealthLibraryTranslationInput>) =>
    setEditing((current) => (current ? { ...current, draft: { ...current.draft, ...patch } } : current));

  return (
    <SideDrawer
      open={post !== null}
      onClose={close}
      busy={busy}
      width={640}
      title={editing ? `${LANGUAGE_NAME[editing.language]} translation` : "Translations"}
      description={post ? `${post.title} · written in ${LANGUAGE_NAME[original]}` : undefined}
    >
      {editing && post ? (
        <>
          <SideDrawerBody>
            <Note tone="blue">
              Saved translations are kept as you wrote them: automatic translation never replaces them unless
              you choose &quot;Replace all&quot;.
            </Note>
            <Field label="Title" htmlFor="tr-title" required>
              <Input
                id="tr-title"
                lang={editing.language}
                maxLength={200}
                value={editing.draft.title}
                onChange={(event) => setDraft({ title: event.target.value })}
              />
            </Field>
            <Field label="Summary" htmlFor="tr-summary" required>
              <Textarea
                id="tr-summary"
                lang={editing.language}
                maxLength={500}
                rows={3}
                value={editing.draft.summary}
                onChange={(event) => setDraft({ summary: event.target.value })}
              />
            </Field>
            {editing.draft.sections.map((section, index) => (
              <SoftCard key={index} className="flex flex-col gap-3">
                <Field label={`Section ${index + 1} heading`} htmlFor={`tr-h-${index}`}>
                  <Input
                    id={`tr-h-${index}`}
                    lang={editing.language}
                    maxLength={150}
                    value={section.heading}
                    onChange={(event) =>
                      setDraft({
                        sections: editing.draft.sections.map((entry, i) =>
                          i === index ? { ...entry, heading: event.target.value } : entry
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Text" htmlFor={`tr-b-${index}`}>
                  <Textarea
                    id={`tr-b-${index}`}
                    lang={editing.language}
                    maxLength={4000}
                    rows={8}
                    value={section.body}
                    onChange={(event) =>
                      setDraft({
                        sections: editing.draft.sections.map((entry, i) =>
                          i === index ? { ...entry, body: event.target.value } : entry
                        ),
                      })
                    }
                  />
                </Field>
              </SoftCard>
            ))}
            {post.whenToSeeDoctor ? (
              <Field label="When to see a doctor" htmlFor="tr-when">
                <Textarea
                  id="tr-when"
                  lang={editing.language}
                  maxLength={1000}
                  rows={3}
                  value={editing.draft.whenToSeeDoctor ?? ""}
                  onChange={(event) => setDraft({ whenToSeeDoctor: event.target.value })}
                />
              </Field>
            ) : null}
          </SideDrawerBody>
          <SideDrawerActions>
            <Button variant="outline" size="md" disabled={busy} onClick={() => setEditing(null)}>
              Back
            </Button>
            <Button
              size="md"
              disabled={busy || !editing.draft.title.trim() || !editing.draft.summary.trim()}
              onClick={() => void saveDraft()}
            >
              {save.isPending ? "Saving…" : "Save translation"}
            </Button>
          </SideDrawerActions>
        </>
      ) : (
        <>
          <SideDrawerBody>
            {translations.error && !data ? (
              <LoadErrorNote
                title="Translations could not be loaded"
                message={translations.error.message}
                onRetry={() => void translations.refetch()}
              />
            ) : translations.isPending || !post ? (
              <SkeletonRows rows={4} />
            ) : (
              <>
                {!data?.machineTranslationEnabled ? (
                  <Note tone="amber">
                    Automatic translation is not switched on yet (the server needs a Google Translate key).
                    Patients reading in another language see the original until a translation is saved.
                  </Note>
                ) : null}
                {refreshError ? <Note tone="rose">{refreshError}</Note> : null}
                {others.map((language) => {
                  const translation = data?.items.find((item) => item.language === language);
                  return (
                    <SoftCard key={language} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink">{LANGUAGE_NAME[language]}</span>
                        {translation ? (
                          <Pill tone={translation.source === "MANUAL" ? "teal" : "blue"}>
                            {translation.source === "MANUAL" ? "By staff" : "Automatic"}
                          </Pill>
                        ) : (
                          <Pill tone="slate">Not translated yet</Pill>
                        )}
                        {translation?.outdated ? <Pill tone="amber">Outdated</Pill> : null}
                        <Button
                          variant="outline"
                          size="sm"
                          className="ml-auto"
                          disabled={busy}
                          onClick={() => setEditing({ language, draft: draftFrom(translation, post) })}
                        >
                          <Pencil aria-hidden="true" /> {translation ? "Edit" : "Write"}
                        </Button>
                      </div>
                      {translation ? (
                        <>
                          <p className="m-0 text-sm font-semibold text-ink" lang={language}>
                            {translation.title}
                          </p>
                          <p className="m-0 line-clamp-3 text-[13px] text-ink-soft" lang={language}>
                            {translation.summary}
                          </p>
                        </>
                      ) : null}
                    </SoftCard>
                  );
                })}
              </>
            )}
          </SideDrawerBody>
          <SideDrawerActions hint="Translating again redoes missing and outdated automatic translations.">
            {hasManual ? (
              <Button variant="outline" size="md" disabled={busy || !post} onClick={() => void translateAgain(true)}>
                Replace all
              </Button>
            ) : null}
            <Button size="md" disabled={busy || !post} onClick={() => void translateAgain(false)}>
              <RefreshCw aria-hidden="true" /> {refresh.isPending ? "Translating…" : "Translate again"}
            </Button>
          </SideDrawerActions>
        </>
      )}
    </SideDrawer>
  );
}
