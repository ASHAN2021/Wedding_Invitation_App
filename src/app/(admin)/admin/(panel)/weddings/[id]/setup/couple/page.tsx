import type { Metadata } from "next";

import { CoupleForm } from "@/components/admin/setup/couple-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { formatPhone } from "@/lib/phone";
import { LANGS } from "@/lib/wedding-defaults";
import { lastSavedLabel, loadTexts } from "@/lib/weddings/setup-queries";

export const metadata: Metadata = { title: "Couple & family · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/couple">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const [texts, updatedLabel] = await Promise.all([loadTexts(id), lastSavedLabel(wedding)]);

  const family = Object.fromEntries(
    LANGS.map((lang) => [
      lang,
      {
        parentsBlessing: texts[lang]?.parentsBlessing ?? "",
        groomParents: texts[lang]?.groomParents ?? "",
        brideParents: texts[lang]?.brideParents ?? "",
      },
    ]),
  ) as Parameters<typeof CoupleForm>[0]["defaults"]["family"];

  return (
    <CoupleForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      langs={wedding.enabledLangs}
      defaultLang={wedding.defaultLang}
      defaults={{
        groomFullName: wedding.groomFullName,
        brideFullName: wedding.brideFullName,
        groomShortName: wedding.groomShortName,
        brideShortName: wedding.brideShortName,
        sealInitials: wedding.sealInitials,
        groomPhone: formatPhone(wedding.groomPhone),
        bridePhone: formatPhone(wedding.bridePhone),
        showGroomPhone: wedding.showGroomPhone,
        showBridePhone: wedding.showBridePhone,
        family,
      }}
    />
  );
}
