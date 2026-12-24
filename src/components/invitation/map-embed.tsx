"use client";

import { useEffect, useRef, useState } from "react";

import type { LocalizedText } from "@/lib/wedding-defaults";

import { useText } from "./lang";

/** Google Map iframe, added only when the section comes near the viewport (Section 13). */
export function MapEmbed({ src, title }: { src: string; title: LocalizedText }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const titleText = useText(title);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- old browsers: load right away
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="inv-map">
      {visible ? (
        <iframe
          src={src}
          title={titleText}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : null}
    </div>
  );
}
