"use client";

import {
  createContext,
  type CSSProperties,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

import type { Lang } from "@/generated/prisma/enums";
import { HTML_LANG, LANG_NAME, LANG_NATIVE, pick } from "@/lib/i18n";
import type { LocalizedText } from "@/lib/wedding-defaults";

const LangContext = createContext<Lang>("EN");

/** Current guest-page language (for attributes such as aria-label, which cannot hold spans). */
export const useLang = () => useContext(LangContext);

/** Pick the current language's string from a LocalizedText. */
export function useText(value: LocalizedText): string {
  return pick(value, useLang());
}

const storageKey = (weddingId: string) => `inv-lang:${weddingId}`;

/**
 * Root of the invitation: holds the language, sets `data-lang` (CSS shows only that language)
 * and remembers the guest's choice for this wedding.
 */
export function InviteRoot({
  weddingId,
  initialLang,
  langs,
  className,
  style,
  children,
}: {
  weddingId: string;
  initialLang: Lang;
  langs: Lang[];
  className: string;
  style: CSSProperties;
  children: ReactNode;
}) {
  const [lang, setLang] = useState(initialLang);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey(weddingId));
    } catch {
      // Storage can be blocked (private mode); the default language is fine.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a saved choice after hydration
    if (saved && langs.includes(saved as Lang)) setLang(saved as Lang);
  }, [weddingId, langs]);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<Lang>).detail;
      if (!langs.includes(next)) return;
      setLang(next);
      try {
        localStorage.setItem(storageKey(weddingId), next);
      } catch {
        // Not saved; the switch still works for this visit.
      }
    };
    window.addEventListener("inv:lang", onChange);
    return () => window.removeEventListener("inv:lang", onChange);
  }, [weddingId, langs]);

  return (
    <LangContext value={lang}>
      <div className={className} style={style} data-lang={lang} lang={HTML_LANG[lang]}>
        {children}
      </div>
    </LangContext>
  );
}

/** EN / සිං / த switch, shown only when the wedding offers more than one language. */
export function LangSwitch({ langs, label }: { langs: Lang[]; label: LocalizedText }) {
  const current = useLang();
  const labelText = useText(label);
  if (langs.length < 2) return null;
  return (
    <div className="inv-lang" role="group" aria-label={labelText}>
      {langs.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={HTML_LANG[lang]}
          aria-pressed={lang === current}
          title={LANG_NAME[lang]}
          onClick={() => window.dispatchEvent(new CustomEvent("inv:lang", { detail: lang }))}
        >
          <span aria-hidden="true">{LANG_NATIVE[lang]}</span>
          <span className="sr-only">{LANG_NAME[lang]}</span>
        </button>
      ))}
    </div>
  );
}
