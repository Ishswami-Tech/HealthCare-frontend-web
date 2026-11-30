"use client";

import { useState } from "react";
import { Pencil, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  Field,
  LoadErrorNote,
  Note,
  Pill,
  SideDrawer,
  SideDrawerActions,
  SideDrawerBody,
  SkeletonRows,
  SoftCard,
  fieldAria,
} from "@/components/tbd";
import {
  useLibraryTranslations,
  useRefreshLibraryTranslations,
  useSaveLibraryTranslation,
} from "@/hooks/query/useHealthLibraryAdmin";
import useZodForm from "@/hooks/utils/useZodForm";
import { SUPPORTED_LANGUAGES, locales } from "@/lib/i18n/config";
import type { HealthLibraryLanguage, HealthLibraryPost } from "@/lib/actions/health-library.server";
import {
  TRANSLATION_OFF_TEXT,
  isTranslationOffError,
  translationFormSchema,
  translationFormValues,
  translationInput,
  type TranslationFormValues,
} from "./library-staff.logic";

const languageName = (language: HealthLibraryLanguage) => SUPPORTED_LANGUAGES[language].name;

/**
 * A post's translations into the clinic's other languages: where each one comes from
 * (automatic or by staff), whether it is outdated, a form to correct it, and "Translate again".
 */
export function TranslationsDrawer({ post, onClose }: { post: HealthLibraryPost | null; onClose: () => void }) {
  const translations = useLibraryTranslations(post?.id ?? null);
  const refresh = useRefreshLibraryTranslations();
  const [editing, setEditing] = useState<{ language: HealthLibraryLanguage; values: TranslationFormValues } | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const data = translations.data;
  const original = data?.originalLanguage ?? post?.originalLanguage ?? "en";
  const others = locales.filter((language) => language !== original);
  const busy = saving || refresh.isPending;
  const hasManual = (data?.items ?? []).some((item) => item.source === "MANUAL");
  const canTranslate = !!post && data?.machineTranslationEnabled === true;

  const close = () => {
    setEditing(null);
    setRefreshError(null);
    setConfirmReplace(false);
    onClose();
  };

  const translateAgain = (force: boolean) => {
    if (!post) return;
    setRefreshError(null);
    refresh.mutate(
      { postId: post.id, force },
      {
        onSuccess: () => setConfirmReplace(false),
        // Other failures are toasted by the hook; "not switched on" is explained here instead.
        onError: (error: Error) => {
          setConfirmReplace(false);
          if (isTranslationOffError(error.message)) setRefreshError(TRANSLATION_OFF_TEXT);
        },
      }
    );
  };

  return (
    <>
      <SideDrawer
        open={post !== null}
        onClose={close}
        busy={busy}
        width={640}
        title={editing ? `${languageName(editing.language)} translation` : "Translations"}
        description={post ? `${post.title} · written in ${languageName(original)}` : undefined}
      >
        {editing && post ? (
          <TranslationForm
            key={`${post.id}-${editing.language}`}
            postId={post.id}
            language={editing.language}
            values={editing.values}
            withWhenToSeeDoctor={!!post.whenToSeeDoctor}
            onBusyChange={setSaving}
            onDone={() => setEditing(null)}
          />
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
                      Automatic translation is not switched on for this clinic yet. Patients reading in another
                      language see the original until a translation is saved here.
                    </Note>
                  ) : null}
                  {refreshError ? <Note tone="rose">{refreshError}</Note> : null}
                  {others.map((language) => {
                    const translation = data?.items.find((item) => item.language === language);
                    return (
                      <SoftCard key={language} className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink">{languageName(language)}</span>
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
                            onClick={() => setEditing({ language, values: translationFormValues(translation ?? post) })}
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
                <Button variant="outline" size="md" disabled={busy || !canTranslate} onClick={() => setConfirmReplace(true)}>
                  Replace all
                </Button>
              ) : null}
              <Button size="md" disabled={busy || !canTranslate} onClick={() => translateAgain(false)}>
                <RefreshCw aria-hidden="true" /> {refresh.isPending ? "Translating…" : "Translate again"}
              </Button>
            </SideDrawerActions>
          </>
        )}
      </SideDrawer>
      <ConfirmDialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        title="Replace every translation?"
        description="Translations written by staff are replaced by automatic ones too. Their wording cannot be brought back."
        confirmLabel="Replace all"
        busyLabel="Translating…"
        tone="danger"
        busy={refresh.isPending}
        onConfirm={() => translateAgain(true)}
      />
    </>
  );
}

/** Write or correct one translation (zod-validated; see `translationFormSchema`). */
function TranslationForm({
  postId,
  language,
  values,
  withWhenToSeeDoctor,
  onBusyChange,
  onDone,
}: {
  postId: string;
  language: HealthLibraryLanguage;
  values: TranslationFormValues;
  withWhenToSeeDoctor: boolean;
  onBusyChange: (busy: boolean) => void;
  onDone: () => void;
}) {
  const save = useSaveLibraryTranslation();
  const form = useZodForm(
    translationFormSchema,
    (valid) => {
      onBusyChange(true);
      save.mutate(
        { postId, language, input: translationInput(valid) },
        { onSuccess: onDone, onSettled: () => onBusyChange(false) }
      );
    },
    values
  );
  const { errors } = form.formState;

  return (
    <form className="contents" noValidate onSubmit={(event) => void form.onFormSubmit(event)}>
      <SideDrawerBody>
        <Note tone="blue">
          Saved translations are kept as you wrote them: automatic translation never replaces them unless
          you choose &quot;Replace all&quot;.
        </Note>
        <Field label="Title" htmlFor="tr-title" required error={errors.title?.message}>
          <Input {...fieldAria("tr-title", errors.title?.message)} lang={language} maxLength={200} {...form.register("title")} />
        </Field>
        <Field label="Summary" htmlFor="tr-summary" required error={errors.summary?.message}>
          <Textarea
            {...fieldAria("tr-summary", errors.summary?.message)}
            lang={language}
            maxLength={500}
            rows={3}
            {...form.register("summary")}
          />
        </Field>
        {values.sections.map((_, index) => {
          const sectionErrors = errors.sections?.[index];
          return (
            <SoftCard key={index} className="flex flex-col gap-3">
              <Field
                label={`Section ${index + 1} heading`}
                htmlFor={`tr-h-${index}`}
                required
                error={sectionErrors?.heading?.message}
              >
                <Input
                  {...fieldAria(`tr-h-${index}`, sectionErrors?.heading?.message)}
                  lang={language}
                  maxLength={150}
                  {...form.register(`sections.${index}.heading`)}
                />
              </Field>
              <Field label="Text" htmlFor={`tr-b-${index}`} required error={sectionErrors?.body?.message}>
                <Textarea
                  {...fieldAria(`tr-b-${index}`, sectionErrors?.body?.message)}
                  lang={language}
                  maxLength={4000}
                  rows={8}
                  {...form.register(`sections.${index}.body`)}
                />
              </Field>
            </SoftCard>
          );
        })}
        {withWhenToSeeDoctor ? (
          <Field label="When to see a doctor" htmlFor="tr-when" error={errors.whenToSeeDoctor?.message}>
            <Textarea
              {...fieldAria("tr-when", errors.whenToSeeDoctor?.message)}
              lang={language}
              maxLength={1000}
              rows={3}
              {...form.register("whenToSeeDoctor")}
            />
          </Field>
        ) : null}
      </SideDrawerBody>
      <SideDrawerActions>
        <Button type="button" variant="outline" size="md" disabled={save.isPending} onClick={onDone}>
          Back
        </Button>
        <Button type="submit" size="md" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save translation"}
        </Button>
      </SideDrawerActions>
    </form>
  );
}
