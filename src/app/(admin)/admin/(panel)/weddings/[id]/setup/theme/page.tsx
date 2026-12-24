import type { Metadata } from "next";

import { ThemeForm } from "@/components/admin/setup/theme-form";
import { requireWeddingPage } from "@/lib/auth/session";
import { DEFAULT_SECTIONS, SECTION_KEYS, type SectionsEnabled } from "@/lib/wedding-defaults";
import { lastSavedLabel } from "@/lib/weddings/setup-queries";
import { getTheme } from "@/themes";

export const metadata: Metadata = { title: "Theme & sections · Setup" };

export default async function Page({ params }: PageProps<"/admin/weddings/[id]/setup/theme">) {
  const { id } = await params;
  const { wedding } = await requireWeddingPage(id, "edit");
  const updatedLabel = await lastSavedLabel(wedding);

  // Stored JSON may miss keys added later; fill them from the defaults.
  const stored = (wedding.sectionsEnabled ?? {}) as Partial<SectionsEnabled>;
  const sections = Object.fromEntries(
    SECTION_KEYS.map((k) => [k, typeof stored[k] === "boolean" ? stored[k] : DEFAULT_SECTIONS[k]]),
  ) as SectionsEnabled;

  return (
    <ThemeForm
      weddingId={id}
      updatedAt={wedding.updatedAt.toISOString()}
      updatedLabel={updatedLabel}
      initials={wedding.sealInitials}
      names={`${wedding.groomShortName} & ${wedding.brideShortName}`}
      defaults={{
        themeKey: getTheme(wedding.themeKey).key,
        accentColor: wedding.accentColor ?? "",
        sections,
      }}
    />
  );
}
