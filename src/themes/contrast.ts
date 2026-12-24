import { contrastRatio } from "./index";

/**
 * The first colour that reads well on `background` (WCAG ratio ≥ `min`), else the best of them.
 * Lets one theme file work for both light and dark envelopes and backdrops.
 */
export function readableOn(background: string, candidates: string[], min = 4.5): string {
  const ok = candidates.find((c) => contrastRatio(background, c) >= min);
  if (ok) return ok;
  return candidates.reduce((best, c) =>
    contrastRatio(background, c) > contrastRatio(background, best) ? c : best,
  );
}
