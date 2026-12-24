/**
 * Theme registry. To add a theme: create src/themes/<key>.ts and add it to THEMES below.
 * Client-safe.
 */
import { blushFloral } from "./blush-floral";
import { ivoryGold } from "./ivory-gold";
import { royalMaroon } from "./royal-maroon";
import type { Theme } from "./types";

export type { Theme, ThemeColors } from "./types";

export const THEMES = [ivoryGold, blushFloral, royalMaroon] as const satisfies readonly Theme[];

export const THEME_KEYS = THEMES.map((t) => t.key) as [string, ...string[]];

export const DEFAULT_THEME_KEY = ivoryGold.key;

export function getTheme(key: string | null | undefined): Theme {
  return THEMES.find((t) => t.key === key) ?? ivoryGold;
}

/** Valid `#rrggbb` accent colour or null. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Theme colours with the optional custom accent applied (seal follows the accent too). */
export function resolveThemeColors(theme: Theme, accentColor?: string | null) {
  if (!accentColor || !HEX_COLOR.test(accentColor)) return theme.colors;
  return { ...theme.colors, accent: accentColor, seal: accentColor };
}

/** WCAG contrast ratio between two `#rrggbb` colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
