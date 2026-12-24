import type { CSSProperties } from "react";

/**
 * Gently falling petals or twinkling sparkles (Section 7.3): a few CSS-animated elements using
 * only transform and opacity. Fixed positions (no randomness) keep server and client in sync.
 * Hidden when the visitor prefers reduced motion.
 */
const SPOTS = [
  [6, 0, 15, 10],
  [18, 6, 19, 8],
  [29, 2, 17, 12],
  [41, 9, 21, 9],
  [53, 4, 16, 11],
  [64, 11, 20, 8],
  [75, 1, 18, 12],
  [86, 7, 22, 10],
  [94, 3, 17, 9],
  [12, 13, 23, 11],
  [47, 15, 19, 10],
  [81, 14, 21, 8],
] as const;

export function Particles({ kind }: { kind: "petals" | "sparkles" }) {
  return (
    <div className={`inv-particles is-${kind}`} aria-hidden="true">
      {SPOTS.map(([left, delay, duration, size], i) => (
        <span
          key={i}
          style={
            {
              "--x": `${left}%`,
              "--delay": `${-delay}s`,
              "--dur": `${duration}s`,
              "--size": `${size}px`,
              "--sway": `${i % 2 ? 24 : -24}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
