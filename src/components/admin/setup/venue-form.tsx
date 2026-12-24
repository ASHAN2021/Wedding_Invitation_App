"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { directionsUrl, isShortMapsLink, parseMapsUrl } from "@/lib/maps";
import { type VenueValues, venueSchema } from "@/lib/validation/setup";
import { saveVenue } from "@/lib/weddings/setup-actions";
import { resolveMapsLink } from "@/lib/weddings/timeline-actions";

import { SaveBar, SectionCard } from "./form-parts";
import { useSectionSave } from "./use-section-save";

// Leaflet touches `window`, so the picker only loads in the browser, when opened.
const MapPickerDialog = dynamic(() => import("./map-picker").then((m) => m.MapPickerDialog), {
  ssr: false,
});

/** b) Date and venue (Section 6.3 b). */
export function VenueForm({
  weddingId,
  updatedAt,
  updatedLabel,
  eventCount,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  eventCount: number;
  defaults: VenueValues;
}) {
  const form = useForm<VenueValues>({
    resolver: zodResolver(venueSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveVenue,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const { register } = form;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [resolving, startResolving] = useTransition();

  const [date, lat, lng, venueName, address] = useWatch({
    control: form.control,
    name: ["date", "latitude", "longitude", "venueName", "address"],
  });
  const dateChanged = date !== defaults.date;

  const setCoords = (coords: { lat: number; lng: number }) => {
    form.setValue("latitude", coords.lat.toFixed(6), { shouldDirty: true, shouldValidate: true });
    form.setValue("longitude", coords.lng.toFixed(6), { shouldDirty: true, shouldValidate: true });
  };

  // When a maps link is pasted, read the coordinates from it (short links via the server).
  const onMapsLinkBlur = () => {
    const url = form.getValues("mapsUrl").trim();
    if (!url) return;
    const coords = parseMapsUrl(url);
    if (coords) return setCoords(coords);
    if (!isShortMapsLink(url)) return;
    startResolving(async () => {
      const result = await resolveMapsLink(url);
      if (result.ok && result.data.coords) {
        setCoords(result.data.coords);
        toast.success("Location found from the link.");
      } else {
        toast.message("Could not read the location from that link. Pick it on the map instead.");
      }
    });
  };

  const directions = directionsUrl({
    lat: lat ? Number(lat) : null,
    lng: lng ? Number(lng) : null,
    query: [venueName, address].filter(Boolean).join(", "),
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard title="Date and time" description="Sri Lanka time (UTC+05:30).">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="date" label="Wedding date" error={errors.date?.message}>
            <Input {...fieldA11y("date", errors.date?.message)} type="date" {...register("date")} />
          </Field>
          <Field id="startTime" label="Start time" error={errors.startTime?.message}>
            <Input
              {...fieldA11y("startTime", errors.startTime?.message)}
              type="time"
              {...register("startTime")}
            />
          </Field>
          <Field
            id="endTime"
            label="End time (optional)"
            hint="Earlier than the start means the next day."
            error={errors.endTime?.message}
          >
            <Input
              {...fieldA11y("endTime", errors.endTime?.message)}
              type="time"
              {...register("endTime")}
            />
          </Field>
        </div>
        {dateChanged && eventCount > 0 ? (
          <Controller
            control={form.control}
            name="shiftEvents"
            render={({ field }) => (
              <div className="flex items-start gap-2 rounded-md bg-muted p-3">
                <Checkbox
                  id="shiftEvents"
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                />
                <Label htmlFor="shiftEvents" className="leading-snug font-normal">
                  Also move the {eventCount} timeline event{eventCount === 1 ? "" : "s"} by the same
                  amount of time
                </Label>
              </div>
            )}
          />
        ) : null}
      </SectionCard>

      <SectionCard title="Venue">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="venueName"
            label="Venue / hotel"
            hint="e.g. Cinnamon Grand"
            error={errors.venueName?.message}
          >
            <Input
              {...fieldA11y("venueName", errors.venueName?.message)}
              {...register("venueName")}
            />
          </Field>
          <Field
            id="hallName"
            label="Hall (optional)"
            hint="e.g. Oak Room"
            error={errors.hallName?.message}
          >
            <Input {...fieldA11y("hallName", errors.hallName?.message)} {...register("hallName")} />
          </Field>
        </div>
        <Field id="address" label="Full address" error={errors.address?.message}>
          <Textarea
            {...fieldA11y("address", errors.address?.message)}
            rows={2}
            {...register("address")}
          />
        </Field>
      </SectionCard>

      <SectionCard
        title="Location"
        description="Paste a Google Maps link, type the coordinates, or pick the spot on a map. Used for the map and the “Get directions” button."
      >
        <Field
          id="mapsUrl"
          label="Google Maps link"
          hint={resolving ? "Reading the location…" : "In Google Maps: Share → Copy link"}
          error={errors.mapsUrl?.message}
        >
          <Input
            {...fieldA11y("mapsUrl", errors.mapsUrl?.message)}
            type="url"
            inputMode="url"
            placeholder="https://maps.app.goo.gl/…"
            {...register("mapsUrl", { onBlur: onMapsLinkBlur })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <Field id="latitude" label="Latitude" error={errors.latitude?.message}>
            <Input
              {...fieldA11y("latitude", errors.latitude?.message)}
              inputMode="decimal"
              placeholder="6.9175"
              {...register("latitude")}
            />
          </Field>
          <Field id="longitude" label="Longitude" error={errors.longitude?.message}>
            <Input
              {...fieldA11y("longitude", errors.longitude?.message)}
              inputMode="decimal"
              placeholder="79.8484"
              {...register("longitude")}
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            className="sm:mt-6"
            onClick={() => setPickerOpen(true)}
          >
            <MapPin aria-hidden /> Pick on map
          </Button>
        </div>
        {directions ? (
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
          >
            Test “Get directions” <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Dress code"
        description="Optional, e.g. “Traditional / formal”. Hidden when empty."
      >
        <Field id="dressCode" label="Dress code" error={errors.dressCode?.message}>
          <Input
            {...fieldA11y("dressCode", errors.dressCode?.message)}
            {...register("dressCode")}
          />
        </Field>
      </SectionCard>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
      {pickerOpen ? (
        <MapPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          initial={lat && lng ? { lat: Number(lat), lng: Number(lng) } : null}
          onPick={setCoords}
        />
      ) : null}
    </form>
  );
}
