"use client";

import { useEffect } from "react";

import { InviteStatusPage } from "@/components/invitation/status-page";
import { translate } from "@/lib/i18n";
import { LANGS } from "@/lib/wedding-defaults";

/** Something failed while showing an invitation: a calm message in every language and a retry. */
export default function InviteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <InviteStatusPage
      titleKey="error.title"
      bodyKey="error.body"
      action={
        <button type="button" className="inv-button" onClick={() => retry()}>
          {LANGS.map((lang) => translate(lang, "error.retry")).join(" · ")}
        </button>
      }
    />
  );
}
