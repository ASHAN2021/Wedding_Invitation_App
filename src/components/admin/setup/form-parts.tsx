"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Lang } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export const LANG_LABEL: Record<Lang, string> = { EN: "English", SI: "සිංහල", TA: "தமிழ்" };
export const LANG_SHORT: Record<Lang, string> = { EN: "EN", SI: "සිං", TA: "த" };

/** Card for one group of fields. */
export function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="grid gap-1.5">
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {action}
      </CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  );
}

/** Sticky footer with the Save button and "last saved by" note. */
export function SaveBar({
  pending,
  dirty,
  updatedLabel,
  label = "Save changes",
}: {
  pending: boolean;
  dirty: boolean;
  updatedLabel?: string | null;
  label?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {dirty ? "You have unsaved changes." : (updatedLabel ?? "All changes saved.")}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

/** A labelled on/off switch with an optional description. */
export function SwitchField({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor={id}>{label}</Label>
        {description ? (
          <p id={`${id}-desc`} className="text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </div>
  );
}

/** Segmented control to choose which language's text is being edited. */
export function LangSwitch({
  langs,
  value,
  onChange,
  label = "Language",
  missing,
}: {
  langs: readonly Lang[];
  value: Lang;
  onChange: (lang: Lang) => void;
  label?: string;
  /** Languages with empty required text (shown with a dot). */
  missing?: readonly Lang[];
}) {
  if (langs.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border p-0.5">
      {langs.map((lang) => (
        <button
          key={lang}
          type="button"
          role="radio"
          aria-checked={value === lang}
          onClick={() => onChange(lang)}
          className={cn(
            "relative rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            value === lang
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent",
          )}
        >
          {LANG_LABEL[lang]}
          {missing?.includes(lang) ? (
            <span
              className="ml-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle"
              aria-label="(missing text)"
            />
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Small "Reset to default" link-button. */
export function ResetButton({
  onClick,
  label = "Use default text",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onClick}>
      {label}
    </Button>
  );
}
