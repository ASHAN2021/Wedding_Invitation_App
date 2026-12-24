"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import { translate } from "@/lib/i18n";
import type { InvitePhoto } from "@/lib/invitation/types";
import type { LocalizedText } from "@/lib/wedding-defaults";

import { useLang, useText } from "./lang";

const SWIPE_PX = 50;

/**
 * Full-screen photo viewer. A native modal <dialog> gives focus trapping and Esc for free;
 * swipe, arrow keys and buttons move between photos.
 */
export function Lightbox({
  photos,
  index,
  altBase,
  labels,
  onIndex,
  onClose,
}: {
  photos: InvitePhoto[];
  index: number;
  altBase: string;
  labels: { close: LocalizedText; previous: LocalizedText; next: LocalizedText };
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const startX = useRef<number | null>(null);
  const opener = useRef<Element | null>(null);
  const total = photos.length;
  const photo = photos[index];
  const go = (delta: number) => onIndex((index + delta + total) % total);

  const closeText = useText(labels.close);
  const prevText = useText(labels.previous);
  const nextText = useText(labels.next);

  useEffect(() => {
    const dialog = dialogRef.current;
    opener.current ??= document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    // No dialog.close() here: its "close" event would call onClose (and in development
    // StrictMode re-runs this effect). Unmounting removes the dialog anyway.
    return () => {
      if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    };
  }, []);

  if (!photo) return null;

  return (
    <dialog
      ref={dialogRef}
      className="inv-lightbox"
      aria-label={translate(lang, "lightbox.counter", { n: index + 1, total })}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      onPointerDown={(e) => {
        startX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > SWIPE_PX && total > 1) go(dx < 0 ? 1 : -1);
      }}
    >
      <figure>
        <Image
          key={photo.url}
          src={photo.url}
          alt={photo.caption || `${altBase} ${index + 1}`}
          width={photo.width}
          height={photo.height}
          sizes="100vw"
          placeholder={photo.blurDataUrl ? "blur" : "empty"}
          blurDataURL={photo.blurDataUrl ?? undefined}
          draggable={false}
        />
        <figcaption>
          {photo.caption ? <span>{photo.caption}</span> : null}
          <span className="inv-lightbox-count">
            {translate(lang, "lightbox.counter", { n: index + 1, total })}
          </span>
        </figcaption>
      </figure>
      <button type="button" className="inv-lightbox-close" onClick={onClose} aria-label={closeText}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      {total > 1 ? (
        <>
          <button
            type="button"
            className="inv-lightbox-nav is-prev"
            onClick={() => go(-1)}
            aria-label={prevText}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="inv-lightbox-nav is-next"
            onClick={() => go(1)}
            aria-label={nextText}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        </>
      ) : null}
    </dialog>
  );
}
