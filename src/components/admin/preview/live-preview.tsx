"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";

import { PhoneFrame } from "./phone-frame";

/**
 * Live preview beside the setup forms (Section 6.3, desktop only). After each save the setup
 * layout re-renders with a new `version`, which remounts the frame so it shows the change.
 */
export function LivePreview({ weddingId, version }: { weddingId: string; version: string }) {
  return (
    <div className="grid justify-items-center gap-2">
      <PhoneFrame
        key={version}
        src={`/admin/preview/${weddingId}?g=sample&open=1`}
        title="Live preview"
        scale={0.8}
      />
      <Link
        href={`/admin/weddings/${weddingId}/preview`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        <ExternalLink className="size-3.5" aria-hidden="true" />
        Full preview
      </Link>
    </div>
  );
}
