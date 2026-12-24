"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";

import { translate } from "@/lib/i18n";
import type { InvitePhoto } from "@/lib/invitation/types";
import type { LocalizedText } from "@/lib/wedding-defaults";

import { useLang } from "./lang";

// The lightbox is code-split: it loads only when a guest taps a photo.
const Lightbox = dynamic(() => import("./lightbox").then((m) => m.Lightbox), { ssr: false });

/** Photo grid (Section 7.1 item 9); tapping a photo opens the full-screen lightbox. */
export function Gallery({
  photos,
  altBase,
  labels,
}: {
  photos: InvitePhoto[];
  /** Used when a photo has no caption, e.g. "Kasun & Nethmi". */
  altBase: string;
  labels: { close: LocalizedText; previous: LocalizedText; next: LocalizedText };
}) {
  const lang = useLang();
  const [open, setOpen] = useState<number | null>(null);
  const total = photos.length;

  return (
    <>
      <ul className="inv-gallery">
        {photos.map((photo, i) => (
          <li
            key={photo.url}
            data-reveal
            style={{ "--i": i % 4 } as React.CSSProperties}
            className={photo.width > photo.height * 1.2 && i % 5 === 0 ? "is-wide" : undefined}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={translate(lang, "gallery.open", { n: i + 1, total })}
            >
              <Image
                src={photo.url}
                alt={photo.caption || `${altBase} ${i + 1}`}
                width={photo.width}
                height={photo.height}
                sizes="(max-width: 480px) 50vw, 240px"
                placeholder={photo.blurDataUrl ? "blur" : "empty"}
                blurDataURL={photo.blurDataUrl ?? undefined}
              />
            </button>
          </li>
        ))}
      </ul>
      {open === null ? null : (
        <Lightbox
          photos={photos}
          index={open}
          altBase={altBase}
          labels={labels}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
