"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Lang } from "@/generated/prisma/enums";
import { type TextsValues, textsSchema } from "@/lib/validation/setup";
import { DEFAULT_TEXTS, LANGS } from "@/lib/wedding-defaults";
import { saveTexts } from "@/lib/weddings/setup-actions";

import { LANG_LABEL, LangSwitch, ResetButton, SaveBar, SectionCard } from "./form-parts";
import { useSectionSave } from "./use-section-save";

const FIELDS = [
  { name: "welcomeText", label: "Welcome text", hint: "Above the couple's names.", rows: 2 },
  {
    name: "invitationText",
    label: "Invitation sentence",
    hint: "Below the couple's names.",
    rows: 3,
  },
  { name: "rsvpIntro", label: "RSVP intro", hint: "Above the reply buttons.", rows: 2 },
  { name: "closingNote", label: "Closing note", hint: "At the end of the invitation.", rows: 2 },
] as const;

/** g) Texts and languages (Section 6.3 g). */
export function TextsForm({
  weddingId,
  updatedAt,
  updatedLabel,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  defaults: TextsValues;
}) {
  const form = useForm<TextsValues>({
    resolver: zodResolver(textsSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveTexts,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const [enabled, texts] = useWatch({ control: form.control, name: ["enabledLangs", "texts"] });
  const enabledLangs = LANGS.filter((l) => enabled.includes(l));
  const [lang, setLang] = useState<Lang>(defaults.defaultLang);
  const shown = enabledLangs.includes(lang) ? lang : (enabledLangs[0] ?? "EN");
  const missing = enabledLangs.filter((l) => FIELDS.some((f) => !texts[l][f.name].trim()));

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard
        title="Languages"
        description="Guests can switch between the enabled languages. Fixed labels (buttons, dates) are translated automatically."
      >
        <Controller
          control={form.control}
          name="enabledLangs"
          render={({ field }) => (
            <fieldset className="grid gap-3">
              <legend className="mb-2 text-sm font-medium">Enabled languages</legend>
              {LANGS.map((l) => (
                <div key={l} className="flex items-center gap-2">
                  <Checkbox
                    id={`lang-${l}`}
                    checked={field.value.includes(l)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked ? [...field.value, l] : field.value.filter((v) => v !== l),
                      )
                    }
                  />
                  <Label htmlFor={`lang-${l}`} className="font-normal">
                    {LANG_LABEL[l]}
                  </Label>
                </div>
              ))}
              {errors.enabledLangs ? (
                <p role="alert" className="text-sm text-destructive">
                  {errors.enabledLangs.message}
                </p>
              ) : null}
            </fieldset>
          )}
        />
        <Controller
          control={form.control}
          name="defaultLang"
          render={({ field }) => (
            <Field
              id="defaultLang"
              label="Default language"
              hint="Used when a guest has no language set. Can be changed per guest."
              error={errors.defaultLang?.message}
              className="max-w-xs"
            >
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  {...fieldA11y("defaultLang", errors.defaultLang?.message)}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGS.map((l) => (
                    <SelectItem key={l} value={l} disabled={!enabled.includes(l)}>
                      {LANG_LABEL[l]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />
      </SectionCard>

      <SectionCard
        title="Invitation texts"
        description="Good default texts are filled in for every language. Empty fields fall back to the default language."
        action={
          <LangSwitch langs={enabledLangs} value={shown} onChange={setLang} missing={missing} />
        }
      >
        {LANGS.map((l) => (
          <div key={l} hidden={l !== shown} className="grid gap-4">
            {FIELDS.map((f) => {
              const id = `${f.name}-${l}`;
              const error = errors.texts?.[l]?.[f.name]?.message;
              return (
                <Field key={f.name} id={id} label={f.label} hint={f.hint} error={error}>
                  <Textarea
                    {...fieldA11y(id, error)}
                    rows={f.rows}
                    lang={l.toLowerCase()}
                    placeholder={DEFAULT_TEXTS[l][f.name]}
                    {...form.register(`texts.${l}.${f.name}`)}
                  />
                  <ResetButton
                    onClick={() =>
                      form.setValue(`texts.${l}.${f.name}`, DEFAULT_TEXTS[l][f.name], {
                        shouldDirty: true,
                      })
                    }
                  />
                </Field>
              );
            })}
          </div>
        ))}
      </SectionCard>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}
