"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Lang, Side } from "@/generated/prisma/enums";
import { saveGuest } from "@/lib/guests/actions";
import { GROUP_SUGGESTIONS, LANG_LABEL, MAX_SEATS, SIDE_LABEL, SIDES } from "@/lib/guests/labels";
import { formatPhone } from "@/lib/phone";
import {
  type GuestValues,
  type GuestValuesInput,
  guestValuesSchema,
} from "@/lib/validation/guests";

export interface EditableGuest {
  id: string;
  displayName: string;
  phoneE164: string | null;
  side: Side;
  groupName: string | null;
  maxSeats: number;
  lang: Lang | null;
  notes: string | null;
  updatedAt: string;
}

interface GuestFormProps {
  weddingId: string;
  /** The wedding's languages, default first. */
  langs: Lang[];
  /** Groups already used in this wedding, for suggestions. */
  groups: string[];
  defaultMaxSeats: number;
  /** Absent: add a new guest. */
  guest?: EditableGuest | null;
  onOpenChange: (open: boolean) => void;
}

/** Add or edit a guest (Section 6.4). The form mounts on open, so it always starts fresh. */
export function GuestFormDialog({ open, ...props }: GuestFormProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        {open ? <GuestForm key={props.guest?.id ?? "new"} {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function GuestForm({
  weddingId,
  langs,
  groups,
  defaultMaxSeats,
  guest,
  onOpenChange,
}: GuestFormProps) {
  const ids = useId();
  const [pending, startTransition] = useTransition();
  const [warnings, setWarnings] = useState<string[] | null>(null);
  const [pendingValues, setPendingValues] = useState<GuestValues | null>(null);

  const defaults: GuestValuesInput = {
    displayName: guest?.displayName ?? "",
    phone: guest?.phoneE164 ? formatPhone(guest.phoneE164) : "",
    side: guest?.side ?? "BOTH",
    groupName: guest?.groupName ?? "",
    maxSeats: guest?.maxSeats ?? defaultMaxSeats,
    lang: guest?.lang ?? "",
    notes: guest?.notes ?? "",
  };
  const form = useForm<GuestValuesInput, unknown, GuestValues>({
    resolver: zodResolver(guestValuesSchema),
    defaultValues: defaults,
  });
  const { errors } = form.formState;

  const save = (values: GuestValues, confirmed: boolean) =>
    startTransition(async () => {
      const result = await saveGuest({
        weddingId,
        guestId: guest?.id,
        expectedUpdatedAt: guest?.updatedAt,
        values,
        confirmed,
      });
      if (!result.ok) {
        for (const [key, messages] of Object.entries(result.fieldErrors ?? {})) {
          const field = key.replace(/^values\./, "") as keyof GuestValuesInput;
          if (messages[0]) form.setError(field, { message: messages[0] });
        }
        return void toast.error(result.error);
      }
      if (!result.data.saved) {
        setPendingValues(values);
        setWarnings(result.data.warnings);
        return;
      }
      toast.success(guest ? `${values.displayName} updated.` : `${values.displayName} added.`);
      setWarnings(null);
      onOpenChange(false);
    });

  const onSubmit = form.handleSubmit((values) => save(values, false));
  const f = (name: string) => `${ids}-${name}`;
  const suggestions = [...new Set([...GROUP_SUGGESTIONS, ...groups])];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{guest ? "Edit guest" : "Add guest"}</DialogTitle>
        <DialogDescription>
          The name appears on the envelope exactly as you write it.
        </DialogDescription>
      </DialogHeader>

      {warnings ? (
        <div
          role="alert"
          className="grid gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <ul className="grid list-disc gap-1 pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={pending}
              onClick={() => pendingValues && save(pendingValues, true)}
            >
              Save anyway
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWarnings(null)}>
              Change it
            </Button>
          </div>
        </div>
      ) : null}

      <form id={f("form")} onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field
          id={f("name")}
          label="Name on the invitation"
          error={errors.displayName?.message}
          hint='For example "Mr. & Mrs. Perera" or "Nimal & family".'
        >
          <Input
            {...fieldA11y(f("name"), errors.displayName?.message)}
            autoComplete="off"
            {...form.register("displayName")}
          />
        </Field>
        <Field
          id={f("phone")}
          label="WhatsApp number (optional)"
          error={errors.phone?.message}
          hint="Sri Lankan numbers can start with 07…; others need their country code."
        >
          <Input
            {...fieldA11y(f("phone"), errors.phone?.message)}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            {...form.register("phone")}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={f("side")} label="Side">
            <Controller
              control={form.control}
              name="side"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id={f("side")} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SIDES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {SIDE_LABEL[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field id={f("group")} label="Group (optional)" error={errors.groupName?.message}>
            <Input
              {...fieldA11y(f("group"), errors.groupName?.message)}
              list={f("groups")}
              autoComplete="off"
              {...form.register("groupName")}
            />
            <datalist id={f("groups")}>
              {suggestions.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field id={f("seats")} label="Max seats" error={errors.maxSeats?.message}>
            <Input
              {...fieldA11y(f("seats"), errors.maxSeats?.message)}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_SEATS}
              {...form.register("maxSeats", { valueAsNumber: true })}
            />
          </Field>
          <Field id={f("lang")} label="Language">
            <Controller
              control={form.control}
              name="lang"
              render={({ field }) => (
                <Select
                  value={field.value || "DEFAULT"}
                  onValueChange={(v) => field.onChange(v === "DEFAULT" ? "" : v)}
                >
                  <SelectTrigger id={f("lang")} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DEFAULT">
                      Wedding default ({LANG_LABEL[langs[0] ?? "EN"]})
                    </SelectItem>
                    {langs.map((l) => (
                      <SelectItem key={l} value={l}>
                        {LANG_LABEL[l]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
        <Field
          id={f("notes")}
          label="Private notes (optional)"
          error={errors.notes?.message}
          hint="Only admins see these."
        >
          <Textarea
            {...fieldA11y(f("notes"), errors.notes?.message)}
            rows={2}
            {...form.register("notes")}
          />
        </Field>
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" form={f("form")} disabled={pending || warnings !== null}>
          {pending ? "Saving…" : guest ? "Save changes" : "Add guest"}
        </Button>
      </DialogFooter>
    </>
  );
}
