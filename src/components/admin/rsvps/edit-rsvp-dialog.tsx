"use client";

import { useId, useState, useTransition } from "react";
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
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { RsvpStatus } from "@/generated/prisma/enums";
import { MAX_SEATS, RSVP_STATUS_LABEL } from "@/lib/guests/labels";
import type { RsvpRow } from "@/lib/rsvp/admin";
import type { Option } from "@/lib/rsvp/answers";
import { adminSetRsvp } from "@/lib/rsvp/admin-actions";
import { MAX_DIETARY } from "@/lib/rsvp/limits";

interface Props {
  weddingId: string;
  guest: RsvpRow | null;
  meals: Option[];
  askDietary: boolean;
  allowMaybe: boolean;
  onOpenChange: (open: boolean) => void;
}

const NO_MEAL = "__none";

/** Set or change a guest's reply for them, e.g. after a phone call (Section 6.6). */
export function EditRsvpDialog(props: Props) {
  const open = props.guest !== null;
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        {props.guest ? <EditRsvpForm key={props.guest.id} {...props} guest={props.guest} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function EditRsvpForm({
  weddingId,
  guest,
  meals,
  askDietary,
  allowMaybe,
  onOpenChange,
}: Props & { guest: RsvpRow }) {
  const ids = useId();
  const f = (name: string) => `${ids}-${name}`;
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<RsvpStatus>(guest.rsvpStatus);
  const [people, setPeople] = useState(String(guest.peopleCount || Math.min(guest.maxSeats, 2)));
  const [meal, setMeal] = useState(guest.mealChoice ?? NO_MEAL);
  const [dietary, setDietary] = useState(guest.dietaryNotes ?? "");
  const [error, setError] = useState<string | undefined>();
  const [warnings, setWarnings] = useState<string[] | null>(null);

  const coming = status === "ATTENDING" || status === "MAYBE";
  const statuses: RsvpStatus[] = [
    "ATTENDING",
    ...(allowMaybe || guest.rsvpStatus === "MAYBE" ? (["MAYBE"] as const) : []),
    "NOT_ATTENDING",
    "NO_REPLY",
  ];

  const save = (confirmed: boolean) => {
    const count = Number(people);
    if (coming && (!Number.isInteger(count) || count < 1 || count > MAX_SEATS)) {
      setError(`Enter a number from 1 to ${MAX_SEATS}`);
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await adminSetRsvp({
        weddingId,
        guestId: guest.id,
        status,
        peopleCount: coming ? count : 0,
        mealChoice: coming && meal !== NO_MEAL ? meal : null,
        dietaryNotes: coming ? dietary : "",
        expectedUpdatedAt: guest.updatedAt,
        confirmed,
      });
      if (!result.ok) {
        const fieldError = result.fieldErrors?.peopleCount?.[0];
        if (fieldError) setError(fieldError);
        return void toast.error(result.error);
      }
      if (!result.data.saved) return void setWarnings(result.data.warnings);
      toast.success(`Reply for ${guest.displayName} saved.`);
      onOpenChange(false);
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit reply</DialogTitle>
        <DialogDescription>
          For {guest.displayName} ({guest.maxSeats} {guest.maxSeats === 1 ? "seat" : "seats"}{" "}
          offered). Saved as changed by you; the guest&apos;s own answers to other questions stay.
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
            <Button size="sm" disabled={pending} onClick={() => save(true)}>
              Save anyway
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWarnings(null)}>
              Change it
            </Button>
          </div>
        </div>
      ) : null}

      <form
        id={f("form")}
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Answer</legend>
          <RadioGroup
            value={status}
            onValueChange={(v) => {
              setStatus(v as RsvpStatus);
              setWarnings(null);
            }}
            className="grid grid-cols-2 gap-2"
          >
            {statuses.map((s) => (
              <Label
                key={s}
                htmlFor={f(s)}
                className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
              >
                <RadioGroupItem id={f(s)} value={s} />
                {RSVP_STATUS_LABEL[s]}
              </Label>
            ))}
          </RadioGroup>
        </fieldset>

        {coming ? (
          <>
            <Field id={f("people")} label="People coming" error={error}>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_SEATS}
                value={people}
                onChange={(e) => {
                  setPeople(e.target.value);
                  setWarnings(null);
                }}
                className="w-28"
                {...fieldA11y(f("people"), error)}
              />
            </Field>
            {meals.length > 0 ? (
              <Field id={f("meal")} label="Meal">
                <Select value={meal} onValueChange={setMeal}>
                  <SelectTrigger id={f("meal")} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_MEAL}>Not chosen</SelectItem>
                    {meals.map((m) => (
                      <SelectItem key={m.key} value={m.key}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            {askDietary || guest.dietaryNotes ? (
              <Field id={f("dietary")} label="Dietary notes (optional)">
                <Textarea
                  id={f("dietary")}
                  rows={2}
                  maxLength={MAX_DIETARY}
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                />
              </Field>
            ) : null}
          </>
        ) : null}
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" form={f("form")} disabled={pending || warnings !== null}>
          {pending ? "Saving…" : "Save reply"}
        </Button>
      </DialogFooter>
    </>
  );
}
