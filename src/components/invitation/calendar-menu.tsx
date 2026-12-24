"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { pick } from "@/lib/i18n";
import type { LocalizedText } from "@/lib/wedding-defaults";

import { useLang } from "./lang";

export interface CalendarLink {
  key: string;
  /** Per language, so the calendar entry follows the language the guest is reading. */
  href: LocalizedText;
  label: ReactNode;
  /** Opens in a new tab (Google); .ics links download instead. */
  external?: boolean;
}

/** "Add to calendar" button with a small menu: Google, Apple (.ics), Outlook (.ics). */
export function CalendarMenu({ label, links }: { label: ReactNode; links: CalendarLink[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const lang = useLang();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="inv-cal">
      <button
        type="button"
        className="inv-button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="inv-button-icon">
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4" />
        </svg>
        {label}
      </button>
      <ul id={menuId} className="inv-cal-menu" hidden={!open}>
        {links.map((link) => (
          <li key={link.key}>
            <a
              href={pick(link.href, lang)}
              {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
