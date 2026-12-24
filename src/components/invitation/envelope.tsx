"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import type { LocalizedText } from "@/lib/wedding-defaults";

import { useText } from "./lang";
import { useMusic } from "./music";

type Phase = "loading" | "closed" | "opening" | "open";

/** Total length of the opening animation (seal → flap → letter → reveal). */
const OPEN_MS = 2300;
const OPEN_MS_REDUCED = 450;
/** The loader waits for fonts at most this long. */
const FONT_WAIT_MS = 2500;

const openedKey = (weddingId: string) => `inv-opened:${weddingId}`;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Reveal `[data-reveal]` blocks as they scroll into view (once each). */
function startReveal(root: HTMLElement): () => void {
  root.classList.add("inv-reveal-on");
  const targets = root.querySelectorAll<HTMLElement>("[data-reveal]");
  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-in"));
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  targets.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}

/**
 * Loader → closed envelope with a wax seal → opening animation → invitation (Section 7.1).
 * The invitation is server-rendered underneath and made inert until the envelope opens.
 */
export function EnvelopeGate({
  weddingId,
  initials,
  toLabel,
  guestName,
  hint,
  openLabel,
  skipLabel,
  loadingLabel,
  startOpen = false,
  children,
}: {
  weddingId: string;
  initials: string;
  toLabel: ReactNode;
  guestName: ReactNode;
  hint: ReactNode;
  openLabel: LocalizedText;
  skipLabel: ReactNode;
  loadingLabel: ReactNode;
  /** Skip the envelope entirely (the admin live preview). */
  startOpen?: boolean;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "loading");
  const [returning, setReturning] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const { start: startMusic } = useMusic();
  const openText = useText(openLabel);

  // Loader: wait for the fonts (capped), so the envelope never shows in a fallback font.
  useEffect(() => {
    let cancelled = false;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage after hydration
      setReturning(localStorage.getItem(openedKey(weddingId)) === "1");
    } catch {
      // Storage blocked: treat as a first visit.
    }
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const cap = new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS));
    void Promise.race([fontsReady, cap]).then(() => {
      if (!cancelled) setPhase((p) => (p === "loading" ? "closed" : p));
    });
    return () => {
      cancelled = true;
    };
  }, [weddingId]);

  // Lock page scroll while the envelope covers it.
  useEffect(() => {
    const root = document.documentElement;
    if (phase === "open") {
      root.classList.remove("inv-locked");
      return;
    }
    root.classList.add("inv-locked");
    return () => root.classList.remove("inv-locked");
  }, [phase]);

  useEffect(() => {
    if (phase !== "open" || !contentRef.current) return;
    const stop = startReveal(contentRef.current);
    window.dispatchEvent(new Event("inv:opened"));
    contentRef.current
      .querySelector<HTMLElement>("[data-first-focus]")
      ?.focus({ preventScroll: true });
    return stop;
  }, [phase]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const open = useCallback(
    (animate: boolean) => {
      if (phase !== "closed") return;
      startMusic(); // inside the tap: browsers allow sound only after a user gesture
      try {
        localStorage.setItem(openedKey(weddingId), "1");
      } catch {
        // Not remembered; the next visit shows the envelope without "Skip".
      }
      window.scrollTo(0, 0);
      if (!animate) {
        setPhase("open");
        return;
      }
      setPhase("opening");
      timer.current = window.setTimeout(
        () => setPhase("open"),
        prefersReducedMotion() ? OPEN_MS_REDUCED : OPEN_MS,
      );
    },
    [phase, startMusic, weddingId],
  );

  return (
    <>
      {phase === "open" ? null : (
        <div className="inv-gate" data-phase={phase}>
          <div className="inv-loader" aria-hidden={phase !== "loading"}>
            <svg viewBox="0 0 48 48" width="56" height="56" className="inv-loader-heart">
              <path
                d="M24 40s-14-8.6-14-19a8 8 0 0 1 14-5.3A8 8 0 0 1 38 21c0 10.4-14 19-14 19Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
            <p role="status">{loadingLabel}</p>
          </div>

          <div className="inv-env-stage" aria-hidden={phase === "loading"}>
            <div className="inv-env">
              <div className="inv-env-back" />
              <div className="inv-env-letter">
                <span className="inv-env-monogram">{initials}</span>
              </div>
              <svg className="inv-env-pocket" viewBox="0 0 300 200" preserveAspectRatio="none">
                <path d="M0 0 L150 108 L0 200 Z" className="inv-env-side" />
                <path d="M300 0 L150 108 L300 200 Z" className="inv-env-side" />
                <path d="M0 200 L150 92 L300 200 Z" className="inv-env-bottom" />
              </svg>
              <div className="inv-env-flap" />
              <p className="inv-env-to">
                <span className="inv-env-to-label">{toLabel}</span>
                <span className="inv-env-to-name">{guestName}</span>
              </p>
              <button
                type="button"
                className="inv-seal"
                disabled={phase !== "closed"}
                onClick={() => open(true)}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path
                    className="inv-seal-wax"
                    d="M50 3c6 0 8 5 13 6s10-3 14 1 1 10 4 14 9 5 9 11-6 8-6 14 5 9 2 14-10 3-13 7-3 10-9 12-9-4-14-4-9 5-14 3-4-9-8-12-10-1-12-6 4-9 2-14-8-7-7-13 7-7 7-12-5-10-1-14 10 0 14-3S44 3 50 3Z"
                  />
                  <circle cx="50" cy="50" r="31" className="inv-seal-ring" />
                </svg>
                {/* The name comes from the hidden text, so it is not mixed with the initials. */}
                <span className="inv-seal-initials" aria-hidden="true">
                  {initials}
                </span>
                <span className="sr-only">{openText}</span>
              </button>
            </div>
            <p className="inv-env-hint">{hint}</p>
            {returning && phase === "closed" ? (
              <button type="button" className="inv-env-skip" onClick={() => open(false)}>
                {skipLabel}
              </button>
            ) : null}
          </div>
        </div>
      )}
      <div ref={contentRef} inert={phase !== "open"} className="inv-content" data-phase={phase}>
        {children}
      </div>
    </>
  );
}
