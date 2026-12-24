"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Lang, MessageKind } from "@/generated/prisma/enums";
import { renderTemplate, type TemplateValues, unknownPlaceholders } from "@/lib/messages/render";
import { MAX_TEMPLATE_LENGTH, type TemplatesValues, templatesSchema } from "@/lib/validation/setup";
import { DEFAULT_TEMPLATES, TEMPLATE_PLACEHOLDERS } from "@/lib/wedding-defaults";
import { saveTemplates } from "@/lib/weddings/setup-actions";

import { LangSwitch, ResetButton, SaveBar, SectionCard } from "./form-parts";
import { useSectionSave } from "./use-section-save";

const KINDS: { kind: MessageKind; label: string; description: string }[] = [
  { kind: "INVITE", label: "Invitation", description: "Sent with each guest's personal link." },
  { kind: "REMINDER", label: "Reminder", description: "For guests who have not replied yet." },
  { kind: "UPDATE", label: "Update", description: "When the date, time or venue changes." },
];

/** i) Message templates (Section 6.3 i): per kind and language, with a live preview. */
export function MessagesForm({
  weddingId,
  updatedAt,
  updatedLabel,
  langs,
  defaultLang,
  samples,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  langs: Lang[];
  defaultLang: Lang;
  samples: Record<Lang, TemplateValues>;
  defaults: TemplatesValues;
}) {
  const form = useForm<TemplatesValues>({
    resolver: zodResolver(templatesSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveTemplates,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const [kind, setKind] = useState<MessageKind>("INVITE");
  const [lang, setLang] = useState<Lang>(defaultLang);
  const field = `${kind}.${lang}` as const;
  const body = useWatch({ control: form.control, name: field }) ?? "";
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const registered = form.register(field);
  const preview = renderTemplate(body, samples[lang]);
  const unknown = unknownPlaceholders(body);
  const error = errors[kind]?.[lang]?.message;

  // Insert "{placeholder}" at the cursor.
  const insert = (name: string) => {
    const el = textarea.current;
    const token = `{${name}}`;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    form.setValue(field, body.slice(0, start) + token + body.slice(end), { shouldDirty: true });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard
        title="WhatsApp messages"
        description="Each guest gets the message in their language. Words in {curly brackets} are filled in for every guest."
        action={<LangSwitch langs={langs} value={lang} onChange={setLang} />}
      >
        <Tabs value={kind} onValueChange={(v) => setKind(v as MessageKind)}>
          <TabsList>
            {KINDS.map((k) => (
              <TabsTrigger key={k.kind} value={k.kind}>
                {k.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="text-sm text-muted-foreground">
          {KINDS.find((k) => k.kind === kind)?.description}
        </p>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="grid content-start gap-2">
            <Label htmlFor="template-body">Message</Label>
            <Textarea
              id="template-body"
              key={field} // a fresh textarea per kind/language keeps the cursor logic simple
              rows={9}
              lang={lang.toLowerCase()}
              aria-invalid={error ? true : undefined}
              aria-describedby="template-count"
              {...registered}
              ref={(el) => {
                registered.ref(el);
                textarea.current = el;
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span id="template-count" aria-live="polite">
                {body.length} / {MAX_TEMPLATE_LENGTH} characters
              </span>
              <ResetButton
                onClick={() =>
                  form.setValue(field, DEFAULT_TEMPLATES[kind][lang], { shouldDirty: true })
                }
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {unknown.length ? (
              <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
                Not recognised: {unknown.map((u) => `{${u}}`).join(", ")}. Check the spelling.
              </p>
            ) : null}
            <div className="grid gap-2">
              <span className="text-sm font-medium">Insert</span>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_PLACEHOLDERS.map((p) => (
                  <Button
                    key={p}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 font-mono text-xs"
                    onClick={() => insert(p)}
                  >
                    {`{${p}}`}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid content-start gap-2">
            <span className="text-sm font-medium">Preview with a sample guest</span>
            <div className="rounded-xl bg-[#e5ddd5] p-4 dark:bg-[#0b141a]">
              <div
                className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#dcf8c6] p-3 text-sm whitespace-pre-wrap text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]"
                lang={lang.toLowerCase()}
              >
                {preview || <span className="text-muted-foreground italic">Empty message</span>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {preview.length} characters after filling in. An empty message falls back to the
              default language.
            </p>
          </div>
        </div>
      </SectionCard>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}
