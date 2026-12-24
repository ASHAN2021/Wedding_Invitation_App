"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { type ThemeValues, themeSchema } from "@/lib/validation/setup";
import { SECTION_KEYS, type SectionKey } from "@/lib/wedding-defaults";
import { saveTheme } from "@/lib/weddings/setup-actions";
import { contrastRatio, HEX_COLOR, resolveThemeColors, type Theme, THEMES } from "@/themes";

import { SaveBar, SectionCard, SwitchField } from "./form-parts";
import { useSectionSave } from "./use-section-save";

const SECTION_INFO: Record<SectionKey, { label: string; description: string }> = {
  parentsBlessing: { label: "Parents' blessing", description: "“With the blessings of …”" },
  countdown: {
    label: "Countdown",
    description: "Days, hours, minutes and seconds to the wedding.",
  },
  poruwa: {
    label: "Poruwa ceremony",
    description: "Highlighted section for the event marked as Poruwa.",
  },
  gallery: { label: "Photo gallery", description: "Shown when there are gallery photos." },
  timeline: { label: "Event timeline", description: "The list of events of the day." },
  map: { label: "Map and directions", description: "Embedded map and a “Get directions” button." },
  calendar: { label: "Add to calendar", description: "Google Calendar, Apple and Outlook." },
  rsvp: { label: "RSVP", description: "Guests reply with how many are coming." },
  wishesWall: { label: "Wishes wall", description: "Approved messages from guests." },
  callButtons: {
    label: "Call buttons",
    description: "“Call bride” and “Call groom”, if phones are set.",
  },
  dressCode: { label: "Dress code", description: "Shown when a dress code is set." },
};

/** f) Theme and design (Section 6.3 f). */
export function ThemeForm({
  weddingId,
  updatedAt,
  updatedLabel,
  initials,
  names,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  initials: string;
  names: string;
  defaults: ThemeValues;
}) {
  const form = useForm<ThemeValues>({
    resolver: zodResolver(themeSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveTheme,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const [themeKey, accent] = useWatch({ control: form.control, name: ["themeKey", "accentColor"] });
  const validAccent = HEX_COLOR.test(accent) ? accent : "";
  const theme = THEMES.find((t) => t.key === themeKey) ?? THEMES[0];
  const lowContrast = validAccent && contrastRatio(validAccent, theme.colors.paper) < 3;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard
        title="Theme"
        description="Colours, fonts, ornaments, envelope and seal. All themes are original designs."
      >
        <Controller
          control={form.control}
          name="themeKey"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-3">
              {THEMES.map((t) => (
                <ThemeCard
                  key={t.key}
                  theme={t}
                  accent={field.value === t.key ? validAccent : ""}
                  selected={field.value === t.key}
                  onSelect={() => field.onChange(t.key)}
                  initials={initials}
                  names={names}
                />
              ))}
            </div>
          )}
        />
      </SectionCard>

      <SectionCard
        title="Accent colour (optional)"
        description="Replaces the theme's accent for lines, headings, buttons and the seal."
      >
        <Controller
          control={form.control}
          name="accentColor"
          render={({ field }) => (
            <div className="flex flex-wrap items-end gap-3">
              <input
                type="color"
                aria-label="Pick accent colour"
                value={validAccent || theme.colors.accent}
                onChange={(e) => field.onChange(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-md border bg-transparent p-1"
              />
              <Field
                id="accentColor"
                label="Hex code"
                error={errors.accentColor?.message}
                className="w-40"
              >
                <Input
                  {...fieldA11y("accentColor", errors.accentColor?.message)}
                  placeholder={theme.colors.accent}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value.trim())}
                  onBlur={field.onBlur}
                />
              </Field>
              {field.value ? (
                <Button type="button" variant="ghost" onClick={() => field.onChange("")}>
                  Use theme colour
                </Button>
              ) : null}
            </div>
          )}
        />
        {lowContrast ? (
          <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
            This colour is hard to read on the theme&apos;s paper. Choose a darker shade.
          </p>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Sections"
        description="Choose what the invitation shows. Sections without content (no gallery photos, no phone numbers…) are hidden anyway."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {SECTION_KEYS.map((key) => (
            <Controller
              key={key}
              control={form.control}
              name={`sections.${key}`}
              render={({ field }) => (
                <SwitchField
                  id={`section-${key}`}
                  label={SECTION_INFO[key].label}
                  description={SECTION_INFO[key].description}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          ))}
        </div>
      </SectionCard>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}

/** Small swatch preview: backdrop, envelope with seal, and the letter's colours. */
function ThemeCard({
  theme,
  accent,
  selected,
  onSelect,
  initials,
  names,
}: {
  theme: Theme;
  accent: string;
  selected: boolean;
  onSelect: () => void;
  initials: string;
  names: string;
}) {
  const c = resolveThemeColors(theme, accent);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "group grid overflow-hidden rounded-xl border-2 text-left transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
        selected ? "border-primary" : "border-transparent hover:border-muted-foreground/30",
      )}
    >
      <div
        className="relative flex h-32 items-center justify-center"
        style={{ background: c.backdrop }}
        aria-hidden
      >
        {/* envelope */}
        <div className="relative h-16 w-24 rounded-sm shadow-md" style={{ background: c.envelope }}>
          <div
            className="absolute inset-x-0 top-0 h-9"
            style={{ background: c.envelopeShade, clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
          />
          <div
            className="absolute top-5 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full text-[9px] font-semibold shadow"
            style={{ background: c.seal, color: c.sealText }}
          >
            {initials.slice(0, 7)}
          </div>
        </div>
        {selected ? (
          <span className="absolute top-2 right-2 rounded-full bg-primary p-1 text-primary-foreground">
            <Check className="size-3.5" />
          </span>
        ) : null}
      </div>
      <div className="grid gap-1 p-3" style={{ background: c.paper, color: c.ink }}>
        <span
          className="truncate font-serif text-lg italic"
          style={{ color: c.accent }}
          aria-hidden
        >
          {names}
        </span>
        <span className="text-sm font-semibold">{theme.name}</span>
        <span className="text-xs" style={{ color: c.muted }}>
          {theme.description}
        </span>
      </div>
    </button>
  );
}
