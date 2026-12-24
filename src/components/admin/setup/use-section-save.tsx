"use client";

import { useEffect, useState, useTransition } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { EditConflict } from "@/lib/weddings/setup-common";
import type { SaveResult } from "@/lib/weddings/setup-actions";

/**
 * Save flow shared by the setup forms: calls the section action with the version the form was
 * loaded from, maps server field errors back onto the form, keeps the form open with the saved
 * values, and tells the admin if someone else saved in between (Section 8.4).
 */
export function useSectionSave<T extends FieldValues>({
  form,
  action,
  weddingId,
  updatedAt,
}: {
  form: UseFormReturn<T>;
  action: (input: unknown) => Promise<SaveResult>;
  weddingId: string;
  updatedAt: string;
}) {
  const [pending, startTransition] = useTransition();
  const [version, setVersion] = useState(updatedAt);
  const [conflict, setConflict] = useState<EditConflict | null>(null);

  useUnsavedChangesWarning(form.formState.isDirty);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await action({ weddingId, expectedUpdatedAt: version, values });
      if (!result.ok) {
        for (const [path, messages] of Object.entries(result.fieldErrors ?? {})) {
          const field = path.replace(/^values\./, "") as Path<T>;
          if (messages[0]) form.setError(field, { message: messages[0] });
        }
        toast.error(result.error);
        return;
      }
      setVersion(result.data.updatedAt);
      form.reset(values);
      toast.success("Saved");
      if (result.data.conflict) setConflict(result.data.conflict);
    }),
  );

  const conflictDialog = (
    <AlertDialog open={conflict !== null} onOpenChange={(open) => !open && setConflict(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Someone else edited this wedding</AlertDialogTitle>
          <AlertDialogDescription>
            {conflict?.by} saved changes at {conflict?.at} while you were editing. Your changes were
            saved and replace theirs on this page. Reload to see everything as it is now.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction onClick={() => window.location.reload()}>Reload</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { onSubmit, pending, conflictDialog };
}

/** Ask before closing or reloading the tab with unsaved changes. */
export function useUnsavedChangesWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
