import type { Metadata } from "next";

import { MessagesForm } from "@/components/admin/setup/messages-form";
import type { Lang, MessageKind } from "@/generated/prisma/enums";
import { requireWeddingPage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import type { TemplateValues } from "@/lib/messages/render";
import { SAMPLE_GUEST_NAME } from "@/lib/i18n";
import { appBaseUrl, invitePath } from "@/lib/invitation/links";
import { templateValues } from "@/lib/messages/values";
import { LANGS } from "@/lib/wedding-defaults";
import { lastSavedLabel } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Message templates · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/messages">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [rows, updatedLabel] = await Promise.all([
    db.messageTemplate.findMany({ where: { weddingId: id } }),
    lastSavedLabel(wedding),
  ]);

  const body = (kind: MessageKind, lang: Lang) =>
    rows.find((r) => r.kind === kind && r.lang === lang)?.body ?? "";
  const templates = Object.fromEntries(
    (["INVITE", "REMINDER", "UPDATE"] as const).map((kind) => [
      kind,
      Object.fromEntries(LANGS.map((lang) => [lang, body(kind, lang)])),
    ]),
  ) as Parameters<typeof MessagesForm>[0]["defaults"];

  // Sample values for the live preview, formatted per language like the real messages.
  const link = `${appBaseUrl()}${invitePath(wedding.customSlug ?? wedding.weddingCode, "sample0guest1")}`;
  const samples = Object.fromEntries(
    LANGS.map((lang): [Lang, TemplateValues] => [
      lang,
      templateValues(wedding, SAMPLE_GUEST_NAME[lang], link, lang),
    ]),
  ) as Record<Lang, TemplateValues>;

  return (
    <MessagesForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      langs={wedding.enabledLangs}
      defaultLang={wedding.defaultLang}
      samples={samples}
      defaults={templates}
    />
  );
}
