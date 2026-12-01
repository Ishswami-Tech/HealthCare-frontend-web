"use client";

import { useState } from "react";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogActions, DialogBody, DialogError, DialogShell, IconBox, LoadError, SkeletonRows } from "@/components/tbd";
import { LocalizedProfileFields } from "./DoctorProfileLocalizedCard";
import {
  draftServicesError,
  localizedProfileOfDoctor,
  toLocalizedProfileDraft,
  toLocalizedProfilePayload,
  type LocalizedProfileDraft,
} from "./doctor-profile-localized";
import { useDoctor, useUpdateDoctor } from "@/hooks/query/useDoctors";

interface DoctorPublicProfileDialogProps {
  /** The doctor's User id (the id of GET / PATCH /doctors/:id). Null keeps the dialog closed. */
  doctorUserId: string | null;
  doctorName: string;
  onClose: () => void;
}

/**
 * Admin editor for a doctor's public profile (headline, services and highlights per language),
 * the same fields the doctor edits on their own Profile page. Saves only `localizedProfile`.
 */
export function DoctorPublicProfileDialog({ doctorUserId, doctorName, onClose }: DoctorPublicProfileDialogProps) {
  const open = Boolean(doctorUserId);
  const doctor = useDoctor(doctorUserId ?? "");
  const update = useUpdateDoctor();
  const busy = update.isPending;
  // The first load fills the form; later background refetches must not reset what is typed.
  const loaded = doctor.data !== undefined;

  return (
    <DialogShell
      open={open}
      onClose={onClose}
      busy={busy}
      width={640}
      stretch
      lead={<IconBox icon={Globe} size={36} />}
      title={`Public profile · ${doctorName}`}
      description="Shown on the doctor's booking card in the patient's language. Empty languages fall back to English."
    >
      {doctor.error && !loaded ? (
        <DialogBody>
          <LoadError
            title="The doctor's profile could not be loaded"
            message={doctor.error instanceof Error ? doctor.error.message : undefined}
            onRetry={() => void doctor.refetch()}
            retrying={doctor.isFetching}
          />
        </DialogBody>
      ) : !loaded || !doctorUserId ? (
        <DialogBody aria-busy="true">
          <SkeletonRows rows={5} />
        </DialogBody>
      ) : (
        <PublicProfileForm
          key={doctorUserId}
          initial={toLocalizedProfileDraft(localizedProfileOfDoctor(doctor.data))}
          busy={busy}
          onCancel={onClose}
          onSave={async (draft) => {
            await update.mutateAsync({
              doctorId: doctorUserId,
              updates: { localizedProfile: toLocalizedProfilePayload(draft) },
            });
            onClose();
          }}
        />
      )}
    </DialogShell>
  );
}

function PublicProfileForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial: LocalizedProfileDraft;
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: LocalizedProfileDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [saveError, setSaveError] = useState<string | null>(null);
  const servicesError = draftServicesError(draft);

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (servicesError || busy) return;
        setSaveError(null);
        onSave(draft).catch((error: unknown) => {
          // The mutation hook shows the toast; keep the form so the admin can retry.
          setSaveError(error instanceof Error && error.message ? error.message : "The profile could not be saved.");
        });
      }}
    >
      <DialogBody>
        <LocalizedProfileFields value={draft} onChange={setDraft} owner="the doctor's" />
        <DialogError lead="Not saved:" message={saveError} />
      </DialogBody>
      <DialogActions hint={servicesError ?? undefined}>
        <Button type="button" variant="outline" size="md" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" size="md" disabled={busy || Boolean(servicesError)}>
          {busy ? "Saving…" : "Save profile"}
        </Button>
      </DialogActions>
    </form>
  );
}
