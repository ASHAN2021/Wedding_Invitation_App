"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Controller,
  type FieldErrors,
  useFieldArray,
  useForm,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Lang } from "@/generated/prisma/enums";
import { type RsvpValues, rsvpSchema } from "@/lib/validation/setup";
import { saveRsvp } from "@/lib/weddings/setup-actions";

import { LangSwitch, SaveBar, SectionCard, SwitchField } from "./form-parts";
import { useSectionSave } from "./use-section-save";

const EMPTY = { EN: "", SI: "", TA: "" };
const newKey = () => crypto.randomUUID().slice(0, 8);
const QUESTION_TYPE_LABEL = {
  TEXT: "Short text",
  SINGLE_CHOICE: "Single choice",
  YES_NO: "Yes / no",
} as const;

type Form = UseFormReturn<RsvpValues>;

/** h) RSVP settings (Section 6.3 h). Labels for options and questions are per language. */
export function RsvpForm({
  weddingId,
  updatedAt,
  updatedLabel,
  langs,
  defaultLang,
  weddingStart,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  langs: Lang[];
  defaultLang: Lang;
  weddingStart: string;
  defaults: RsvpValues;
}) {
  const form = useForm<RsvpValues>({ resolver: zodResolver(rsvpSchema), defaultValues: defaults });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveRsvp,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const { register } = form;
  const [lang, setLang] = useState<Lang>(defaultLang);
  const askMeal = useWatch({ control: form.control, name: "askMeal" });

  const toggle = (
    name:
      "allowMaybe" | "askWishes" | "askMeal" | "askDietary" | "allowPublicRsvp" | "showWishesWall",
    label: string,
    description: string,
  ) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <SwitchField
          id={name}
          label={label}
          description={description}
          checked={field.value}
          onCheckedChange={field.onChange}
        />
      )}
    />
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard title="Replies" description={`The wedding starts ${weddingStart}.`}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="deadlineDate"
            label="Reply by (date)"
            hint="After this the form locks."
            error={errors.deadlineDate?.message}
          >
            <Input
              {...fieldA11y("deadlineDate", errors.deadlineDate?.message)}
              type="date"
              {...register("deadlineDate")}
            />
          </Field>
          <Field id="deadlineTime" label="Time" error={errors.deadlineTime?.message}>
            <Input
              {...fieldA11y("deadlineTime", errors.deadlineTime?.message)}
              type="time"
              {...register("deadlineTime")}
            />
          </Field>
          <Field
            id="defaultMaxSeats"
            label="Default seats per invite"
            hint="Used when adding guests (1–20)."
            error={errors.defaultMaxSeats?.message}
          >
            <Input
              {...fieldA11y("defaultMaxSeats", errors.defaultMaxSeats?.message)}
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              {...register("defaultMaxSeats", { valueAsNumber: true })}
            />
          </Field>
        </div>
        {toggle(
          "allowMaybe",
          "Allow “Maybe”",
          "Besides “Joyfully accept” and “Regretfully decline”.",
        )}
        {toggle(
          "allowPublicRsvp",
          "Allow replies from the general link",
          "Without a personal code, guests can reply by giving their name and phone. They are added to the guest list.",
        )}
      </SectionCard>

      <SectionCard
        title="Questions on the form"
        description="Optional extras guests can fill in."
        action={
          <LangSwitch langs={langs} value={lang} onChange={setLang} label="Language of labels" />
        }
      >
        {toggle(
          "askWishes",
          "Wishes message",
          "A short message for the couple (up to 500 characters).",
        )}
        {toggle(
          "showWishesWall",
          "Show a wishes wall",
          "Shows messages on the invitation after you approve them.",
        )}
        {toggle("askDietary", "Dietary needs", "A free-text field, e.g. “No nuts”.")}
        {toggle("askMeal", "Meal preference", "Guests choose one of your options.")}
        {askMeal ? (
          <ChoiceList
            form={form}
            name="mealOptions"
            langs={langs}
            lang={lang}
            addLabel="Add meal option"
            errors={errors}
          />
        ) : null}
      </SectionCard>

      <CustomQuestions form={form} langs={langs} lang={lang} />

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}

/** Editable list of { key, labels } choices (meal options, or a question's options). */
function ChoiceList({
  form,
  name,
  langs,
  lang,
  addLabel,
  errors,
}: {
  form: Form;
  name: "mealOptions" | `questions.${number}.options`;
  langs: Lang[];
  lang: Lang;
  addLabel: string;
  errors: FieldErrors<RsvpValues>;
}) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name });
  const listError =
    name === "mealOptions"
      ? (errors.mealOptions?.message ?? errors.mealOptions?.root?.message)
      : undefined;
  const choiceErrors = (i: number) =>
    name === "mealOptions"
      ? errors.mealOptions?.[i]?.labels?.EN?.message
      : errors.questions?.[Number(name.split(".")[1])]?.options?.[i]?.labels?.EN?.message;

  return (
    <div className="grid gap-2 rounded-md border p-3">
      {fields.map((f, i) => (
        <div key={f.id} className="grid gap-1">
          <div className="flex items-center gap-2">
            {langs.map((l) => (
              <Input
                key={l}
                hidden={l !== lang}
                lang={l.toLowerCase()}
                aria-label={`Choice ${i + 1} (${l})`}
                aria-invalid={choiceErrors(i) ? true : undefined}
                placeholder={name === "mealOptions" ? "e.g. Vegetarian" : `Choice ${i + 1}`}
                {...form.register(`${name}.${i}.labels.${l}` as `mealOptions.${number}.labels.EN`)}
              />
            ))}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => remove(i)}
              aria-label={`Remove choice ${i + 1}`}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
          {choiceErrors(i) ? <p className="text-sm text-destructive">{choiceErrors(i)}</p> : null}
        </div>
      ))}
      {listError ? (
        <p role="alert" className="text-sm text-destructive">
          {listError}
        </p>
      ) : null}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={fields.length >= 10}
          onClick={() => append({ key: newKey(), labels: EMPTY })}
        >
          <Plus aria-hidden /> {addLabel}
        </Button>
      </div>
    </div>
  );
}

function CustomQuestions({ form, langs, lang }: { form: Form; langs: Lang[]; lang: Lang }) {
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "questions",
  });
  const types = useWatch({ control: form.control, name: "questions" }).map((q) => q.type);
  const { errors } = form.formState;

  return (
    <SectionCard
      title="Custom questions"
      description="Ask anything else, e.g. “Will you need transport from Kandy?”. Changing or removing a question does not delete answers already given."
      action={
        <Button
          type="button"
          size="sm"
          disabled={fields.length >= 10}
          onClick={() => append({ type: "TEXT", required: false, labels: EMPTY, options: [] })}
        >
          <Plus aria-hidden /> Add question
        </Button>
      }
    >
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">No custom questions.</p>
      ) : null}
      {fields.map((f, i) => {
        const labelError = errors.questions?.[i]?.labels?.EN?.message;
        const optionsError =
          errors.questions?.[i]?.options?.message ?? errors.questions?.[i]?.options?.root?.message;
        return (
          <fieldset key={f.id} className="grid gap-3 rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">Question {i + 1}</legend>
            {langs.map((l) => (
              <Field
                key={l}
                id={`q-${i}-${l}`}
                label="Question"
                error={l === lang ? labelError : undefined}
                className={l === lang ? "" : "hidden"}
              >
                <Input
                  {...fieldA11y(`q-${i}-${l}`, l === lang ? labelError : undefined)}
                  lang={l.toLowerCase()}
                  {...form.register(`questions.${i}.labels.${l}`)}
                />
              </Field>
            ))}
            <div className="flex flex-wrap items-end gap-4">
              <Controller
                control={form.control}
                name={`questions.${i}.type`}
                render={({ field }) => (
                  <Field id={`q-${i}-type`} label="Answer type" className="w-48">
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id={`q-${i}-type`} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.keys(QUESTION_TYPE_LABEL) as (keyof typeof QUESTION_TYPE_LABEL)[]
                        ).map((t) => (
                          <SelectItem key={t} value={t}>
                            {QUESTION_TYPE_LABEL[t]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name={`questions.${i}.required`}
                render={({ field }) => (
                  <div className="min-w-48 flex-1 pb-2">
                    <SwitchField
                      id={`q-${i}-required`}
                      label="Required"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                )}
              />
            </div>
            {types[i] === "SINGLE_CHOICE" ? (
              <>
                <ChoiceList
                  form={form}
                  name={`questions.${i}.options`}
                  langs={langs}
                  lang={lang}
                  addLabel="Add choice"
                  errors={errors}
                />
                {optionsError ? <p className="text-sm text-destructive">{optionsError}</p> : null}
              </>
            ) : null}
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp aria-hidden /> Up
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={i === fields.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown aria-hidden /> Down
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 aria-hidden /> Remove
              </Button>
            </div>
          </fieldset>
        );
      })}
    </SectionCard>
  );
}
