import type { Metadata } from "next";

import { TextsForm } from "@/components/admin/setup/texts-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { LANGS } from "@/lib/wedding-defaults";
import { lastSavedLabel, loadTexts } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Texts & languages · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/texts">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [rows, updatedLabel] = await Promise.all([loadTexts(id), lastSavedLabel(wedding)]);
  const texts = Object.fromEntries(
    LANGS.map((lang) => [
      lang,
      {
        welcomeText: rows[lang]?.welcomeText ?? "",
        invitationText: rows[lang]?.invitationText ?? "",
        closingNote: rows[lang]?.closingNote ?? "",
        rsvpIntro: rows[lang]?.rsvpIntro ?? "",
      },
    ]),
  ) as Parameters<typeof TextsForm>[0]["defaults"]["texts"];

  return (
    <TextsForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      defaults={{ defaultLang: wedding.defaultLang, enabledLangs: wedding.enabledLangs, texts }}
    />
  );
}
