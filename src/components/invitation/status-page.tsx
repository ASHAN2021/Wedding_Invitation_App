import "./invitation.css";

import type { CSSProperties, ReactNode } from "react";

import type { Lang } from "@/generated/prisma/enums";
import { HTML_LANG, type MessageKey, translate } from "@/lib/i18n";
import { LANGS } from "@/lib/wedding-defaults";
import { getTheme, resolveThemeColors } from "@/themes";

import { fontStacks, fontVariables } from "./fonts";
import { Divider } from "./ornaments";

/**
 * Plain invitation-style page for "not found" and "not available yet". Shown in every language,
 * since the wedding (and so its languages) may be unknown.
 */
export function InviteStatusPage({
  titleKey,
  bodyKey,
  langs = [...LANGS],
  themeKey,
  action,
}: {
  titleKey: MessageKey;
  bodyKey: MessageKey;
  langs?: Lang[];
  themeKey?: string;
  /** Shown under the text, e.g. a "Try again" button. */
  action?: ReactNode;
}) {
  const theme = getTheme(themeKey);
  const colors = resolveThemeColors(theme);
  const style = {
    "--inv-backdrop": colors.backdrop,
    "--inv-paper": colors.paper,
    "--inv-ink": colors.ink,
    "--inv-muted": colors.muted,
    "--inv-accent": colors.accent,
    ...fontStacks(theme.fonts),
  } as CSSProperties;
  return (
    <div className={`inv inv-status ${fontVariables}`} style={style}>
      <main className="inv-status-card">
        <Divider style={theme.ornament} className="inv-divider is-wide" />
        {langs.map((lang, i) => (
          <section
            key={lang}
            lang={HTML_LANG[lang]}
            className={i === 0 ? undefined : "is-secondary"}
          >
            {i === 0 ? <h1>{translate(lang, titleKey)}</h1> : <h2>{translate(lang, titleKey)}</h2>}
            <p>{translate(lang, bodyKey)}</p>
          </section>
        ))}
        {action ? <div className="inv-status-action">{action}</div> : null}
      </main>
    </div>
  );
}
