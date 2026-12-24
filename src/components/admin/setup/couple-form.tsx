"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Lang } from "@/generated/prisma/enums";
import { normalizePhone } from "@/lib/phone";
import { type CoupleValues, coupleSchema } from "@/lib/validation/setup";
import { DEFAULT_TEXTS } from "@/lib/wedding-defaults";
import { defaultSealInitials } from "@/lib/wedding-format";
import { saveCouple } from "@/lib/weddings/setup-actions";

import { LangSwitch, ResetButton, SaveBar, SectionCard, SwitchField } from "./form-parts";
import { useSectionSave } from "./use-section-save";

/** a) Couple and family (Section 6.3 a). */
export function CoupleForm({
  weddingId,
  updatedAt,
  updatedLabel,
  langs,
  defaultLang,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  langs: Lang[];
  defaultLang: Lang;
  defaults: CoupleValues;
}) {
  const form = useForm<CoupleValues>({
    resolver: zodResolver(coupleSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveCouple,
    weddingId,
    updatedAt,
  });
  const [lang, setLang] = useState<Lang>(defaultLang);
  const { errors, isDirty } = form.formState;
  const { register } = form;

  const fillInitials = () =>
    form.setValue(
      "sealInitials",
      defaultSealInitials(form.getValues("groomShortName"), form.getValues("brideShortName")),
      { shouldDirty: true, shouldValidate: true },
    );

  // Show phones in E.164 once they are valid, so the admin sees how they were understood.
  const tidyPhone = (field: "groomPhone" | "bridePhone") => {
    const value = form.getValues(field);
    const result = value ? normalizePhone(value) : null;
    if (result?.ok && result.e164 !== value)
      form.setValue(field, result.e164, { shouldDirty: true });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard
        title="Names"
        description="Full names appear in formal text; short names in large script."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="groomFullName" label="Groom's full name" error={errors.groomFullName?.message}>
            <Input
              {...fieldA11y("groomFullName", errors.groomFullName?.message)}
              {...register("groomFullName")}
            />
          </Field>
          <Field id="brideFullName" label="Bride's full name" error={errors.brideFullName?.message}>
            <Input
              {...fieldA11y("brideFullName", errors.brideFullName?.message)}
              {...register("brideFullName")}
            />
          </Field>
          <Field
            id="groomShortName"
            label="Groom's short name"
            hint="e.g. Kasun"
            error={errors.groomShortName?.message}
          >
            <Input
              {...fieldA11y("groomShortName", errors.groomShortName?.message)}
              {...register("groomShortName")}
            />
          </Field>
          <Field
            id="brideShortName"
            label="Bride's short name"
            hint="e.g. Nethmi"
            error={errors.brideShortName?.message}
          >
            <Input
              {...fieldA11y("brideShortName", errors.brideShortName?.message)}
              {...register("brideShortName")}
            />
          </Field>
        </div>
        <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,16rem)_auto]">
          <Field
            id="sealInitials"
            label="Initials on the wax seal"
            hint="Up to 12 characters, e.g. K & N"
            error={errors.sealInitials?.message}
          >
            <Input
              {...fieldA11y("sealInitials", errors.sealInitials?.message)}
              {...register("sealInitials")}
            />
          </Field>
          <Button type="button" variant="outline" onClick={fillInitials} className="sm:mb-7">
            Fill from short names
          </Button>
        </div>
      </SectionCard>

      <SectionCard
        title="Parents' blessing"
        description="Shown as “With the blessings of …”. Write it in each language guests can choose."
        action={<LangSwitch langs={langs} value={lang} onChange={setLang} />}
      >
        {/* One set of inputs per language; only the selected one is visible. */}
        {langs.map((l) => (
          <div key={l} hidden={l !== lang} className="grid gap-4">
            <Field
              id={`blessing-${l}`}
              label="Blessing line"
              error={errors.family?.[l]?.parentsBlessing?.message}
            >
              <Input
                {...fieldA11y(`blessing-${l}`, errors.family?.[l]?.parentsBlessing?.message)}
                placeholder={DEFAULT_TEXTS[l].parentsBlessing}
                lang={l.toLowerCase()}
                {...register(`family.${l}.parentsBlessing`)}
              />
              <ResetButton
                onClick={() =>
                  form.setValue(`family.${l}.parentsBlessing`, DEFAULT_TEXTS[l].parentsBlessing, {
                    shouldDirty: true,
                  })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id={`groomParents-${l}`}
                label="Groom's parents"
                hint="e.g. Mr. & Mrs. Sunil Fernando"
                error={errors.family?.[l]?.groomParents?.message}
              >
                <Input
                  {...fieldA11y(`groomParents-${l}`, errors.family?.[l]?.groomParents?.message)}
                  lang={l.toLowerCase()}
                  {...register(`family.${l}.groomParents`)}
                />
              </Field>
              <Field
                id={`brideParents-${l}`}
                label="Bride's parents"
                hint="e.g. Mr. & Mrs. Ranjith Perera"
                error={errors.family?.[l]?.brideParents?.message}
              >
                <Input
                  {...fieldA11y(`brideParents-${l}`, errors.family?.[l]?.brideParents?.message)}
                  lang={l.toLowerCase()}
                  {...register(`family.${l}.brideParents`)}
                />
              </Field>
            </div>
          </div>
        ))}
      </SectionCard>

      <SectionCard
        title="Phone numbers"
        description="Used for the “Call bride” and “Call groom” buttons. Sri Lankan numbers can be typed as 077 123 4567."
      >
        <div className="grid gap-6 sm:grid-cols-2">
          {(["groom", "bride"] as const).map((who) => {
            const phone = `${who}Phone` as const;
            const show = who === "groom" ? "showGroomPhone" : "showBridePhone";
            return (
              <div key={who} className="grid gap-3">
                <Field
                  id={phone}
                  label={who === "groom" ? "Groom's phone" : "Bride's phone"}
                  error={errors[phone]?.message}
                >
                  <Input
                    {...fieldA11y(phone, errors[phone]?.message)}
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="077 123 4567"
                    {...register(phone, { onBlur: () => tidyPhone(phone) })}
                  />
                </Field>
                <Controller
                  control={form.control}
                  name={show}
                  render={({ field }) => (
                    <SwitchField
                      id={show}
                      label="Show a call button"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}
