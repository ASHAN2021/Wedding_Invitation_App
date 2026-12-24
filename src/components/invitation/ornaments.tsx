/**
 * Original decorative SVGs (Section 11.1), one set per ornament style. Drawn with
 * `currentColor`, so they follow the theme accent. Purely decorative: hidden from screen readers.
 */
import type { OrnamentStyle } from "@/themes/types";

const svgProps = {
  "aria-hidden": true,
  focusable: false,
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Small ornament under section headings. */
export function Divider({ style, className }: { style: OrnamentStyle; className?: string }) {
  return (
    <svg viewBox="0 0 200 24" className={className ?? "inv-divider"} {...svgProps} strokeWidth={1}>
      {style === "filigree" ? (
        <>
          <path d="M8 12h62M130 12h62" />
          <path d="M70 12c6-7 14-7 16 0-4 5-10 4-10-1M130 12c-6-7-14-7-16 0 4 5 10 4 10-1" />
          <path d="M100 4l7 8-7 8-7-8z" />
          <circle cx="100" cy="12" r="1.6" fill="currentColor" />
          <circle cx="86" cy="12" r="1" fill="currentColor" />
          <circle cx="114" cy="12" r="1" fill="currentColor" />
        </>
      ) : style === "botanical" ? (
        <>
          <path d="M14 13c28-3 52-3 76-1M186 13c-28-3-52-3-76-1" />
          <path d="M40 12c4-6 11-8 16-6-4 5-10 7-16 6ZM58 12c4 5 10 7 15 5-4-5-10-6-15-5Z" />
          <path d="M160 12c-4-6-11-8-16-6 4 5 10 7 16 6ZM142 12c-4 5-10 7-15 5 4-5 10-6 15-5Z" />
          <circle cx="100" cy="12" r="3" />
          <path d="M100 4.5c2 2.4 2 4.5 0 4.5s-2-2.1 0-4.5ZM100 19.5c2-2.4 2-4.5 0-4.5s-2 2.1 0 4.5ZM92.5 12c2.4-2 4.5-2 4.5 0s-2.1 2-4.5 0ZM107.5 12c-2.4-2-4.5-2-4.5 0s2.1 2 4.5 0Z" />
        </>
      ) : (
        <>
          <path d="M10 12h40M150 12h40" />
          <path d="M50 12c0-6 8-8 12-4s0 9-4 8-3-5 0-5M150 12c0-6-8-8-12-4s0 9 4 8 3-5 0-5" />
          <path d="M62 12c6 0 8 6 14 6s8-6 12-6M138 12c-6 0-8 6-14 6s-8-6-12-6" />
          <path d="M100 3c4 4 4 6 0 9-4-3-4-5 0-9ZM100 21c4-4 4-6 0-9-4 3-4 5 0 9Z" />
          <circle cx="100" cy="12" r="1.5" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** Top-left corner flourish; CSS mirrors it for the other corners. */
export function Corner({ style, className }: { style: OrnamentStyle; className: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} {...svgProps} strokeWidth={1.1}>
      {style === "filigree" ? (
        <>
          <path d="M6 114V30C6 16 16 6 30 6h84" />
          <path d="M14 106V36c0-12 10-22 22-22h70" opacity=".55" />
          <path d="M30 6c0 14-10 24-24 24" />
          <path d="M36 14c4 10 0 20-10 22-7 1-10-6-5-9s9 2 6 6" />
          <path d="M58 10c-3 6-10 8-14 4M10 58c6-3 8-10 4-14" />
          <circle cx="22" cy="22" r="2.2" fill="currentColor" />
        </>
      ) : style === "botanical" ? (
        <>
          <path d="M8 112C12 64 40 28 112 10" />
          <path d="M30 70c-12-4-18-14-16-24 10 4 16 12 16 24ZM44 50c-2-12 4-22 14-26 2 10-4 20-14 26ZM62 34c4-11 14-16 24-15-3 10-12 15-24 15ZM22 92c-10 0-16-6-16-14 8 0 14 6 16 14Z" />
          <circle cx="86" cy="18" r="4" />
          <path d="M86 10v-3M94 18h3M86 26v3M78 18h-3" />
          <circle cx="12" cy="104" r="2.5" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M8 112V40c0-18 14-32 32-32h72" />
          <path d="M40 8c-10 0-16 8-14 16s12 10 16 4-2-12-7-9-1 8 3 6" />
          <path d="M8 40c0 10 8 16 16 14s10-12 4-16-12 2-9 7 8 1 6-3" />
          <path d="M60 8c4 6 12 8 18 4M8 60c6 4 8 12 4 18" />
          <path d="M84 8c0 6 6 10 12 8M8 84c6 0 10 6 8 12" />
        </>
      )}
    </svg>
  );
}
