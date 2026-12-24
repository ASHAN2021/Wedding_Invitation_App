"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import type { Lang } from "@/generated/prisma/enums";
import { EVENT_ICON_LABEL, EVENT_ICONS } from "@/lib/events";
import { cn } from "@/lib/utils";
import { type EventValues, eventSchema } from "@/lib/validation/setup";
import { saveEvent } from "@/lib/weddings/timeline-actions";

import { EVENT_ICON_COMPONENT } from "./event-icon";
import { LangSwitch } from "./form-parts";
import type { EventRow } from "./timeline-editor";

const EMPTY = { EN: "", SI: "", TA: "" };

/** Add or edit one timeline event. */
export function EventDialog({
  weddingId,
  langs,
  defaultLang,
  venueName,
  event,
  defaultDate,
  onClose,
}: {
  weddingId: string;
  langs: Lang[];
  defaultLang: Lang;
  venueName: string;
  event: EventRow | null;
  defaultDate: string;
  onClose: () => void;
}) {
  const form = useForm<EventValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: event?.values ?? {
      titles: EMPTY,
      descriptions: EMPTY,
      date: defaultDate,
      startTime: "",
      endTime: "",
      place: "",
      icon: "rings",
      isPoruwa: false,
    },
  });
  const [lang, setLang] = useState<Lang>(defaultLang);
  const [pending, startTransition] = useTransition();
  const { errors } = form.formState;
  const { register } = form;
  const titleError = errors.titles?.EN?.message ?? errors.titles?.message;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveEvent({ weddingId, eventId: event?.id, values });
      if (!result.ok) return void toast.error(result.error);
      toast.success(event ? "Event updated" : "Event added");
      onClose();
    }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? "Edit event" : "Add event"}</DialogTitle>
          <DialogDescription>Times are Sri Lanka time.</DialogDescription>
        </DialogHeader>
        <form id="event-form" onSubmit={onSubmit} noValidate className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Title and description</span>
            <LangSwitch langs={langs} value={lang} onChange={setLang} />
          </div>
          {langs.map((l) => (
            <div key={l} hidden={l !== lang} className="grid gap-4">
              <Field
                id={`title-${l}`}
                label="Title"
                hint="e.g. Poruwa ceremony"
                error={l === lang ? titleError : undefined}
              >
                <Input
                  {...fieldA11y(`title-${l}`, l === lang ? titleError : undefined)}
                  lang={l.toLowerCase()}
                  {...register(`titles.${l}`)}
                />
              </Field>
              <Field
                id={`desc-${l}`}
                label="Short description (optional)"
                error={errors.descriptions?.[l]?.message}
              >
                <Textarea
                  {...fieldA11y(`desc-${l}`, errors.descriptions?.[l]?.message)}
                  rows={2}
                  lang={l.toLowerCase()}
                  {...register(`descriptions.${l}`)}
                />
              </Field>
            </div>
          ))}

          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="ev-date" label="Date" error={errors.date?.message}>
              <Input
                {...fieldA11y("ev-date", errors.date?.message)}
                type="date"
                {...register("date")}
              />
            </Field>
            <Field id="ev-start" label="Start" error={errors.startTime?.message}>
              <Input
                {...fieldA11y("ev-start", errors.startTime?.message)}
                type="time"
                {...register("startTime")}
              />
            </Field>
            <Field id="ev-end" label="End (optional)" error={errors.endTime?.message}>
              <Input
                {...fieldA11y("ev-end", errors.endTime?.message)}
                type="time"
                {...register("endTime")}
              />
            </Field>
          </div>

          <Field
            id="ev-place"
            label="Place (optional)"
            hint={
              venueName
                ? `Leave empty for the venue (${venueName})`
                : "Leave empty for the wedding venue"
            }
            error={errors.place?.message}
          >
            <Input {...fieldA11y("ev-place", errors.place?.message)} {...register("place")} />
          </Field>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Icon</legend>
            <Controller
              control={form.control}
              name="icon"
              render={({ field }) => (
                <div role="radiogroup" aria-label="Icon" className="grid grid-cols-4 gap-2">
                  {EVENT_ICONS.map((icon) => {
                    const Icon = EVENT_ICON_COMPONENT[icon];
                    const selected = field.value === icon;
                    return (
                      <button
                        key={icon}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => field.onChange(icon)}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-md border p-2 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          selected ? "border-primary bg-primary/10" : "hover:bg-accent",
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                        {EVENT_ICON_LABEL[icon]}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </fieldset>

          <Controller
            control={form.control}
            name="isPoruwa"
            render={({ field }) => (
              <div className="flex items-start gap-2 rounded-md bg-muted p-3">
                <Checkbox
                  id="isPoruwa"
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                />
                <Label htmlFor="isPoruwa" className="leading-snug font-normal">
                  This is the Poruwa ceremony: show it in its own highlighted section with the
                  auspicious time (nekath). Only one event can be the Poruwa.
                </Label>
              </div>
            )}
          />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" disabled={pending}>
            {pending ? "Saving…" : event ? "Save event" : "Add event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
