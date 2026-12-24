/**
 * Theme tokens (Section 11.3). A theme is plain data: colours, font choices, ornament style and
 * envelope/seal colours. The guest page (Phase 4) turns these into CSS variables, so adding a
 * theme means adding one file in src/themes and registering it in src/themes/index.ts.
 */

/** Fonts the guest page loads with next/font (Phase 4). */
export type ScriptFont = "great-vibes" | "pinyon-script" | "parisienne";
export type SerifFont = "cormorant-garamond" | "playfair-display";
export type SansFont = "lato" | "inter";

/** Decorative SVG set drawn by the guest page. */
export type OrnamentStyle = "filigree" | "botanical" | "liyawela";

export interface ThemeColors {
  /** Page background around the card. */
  backdrop: string;
  /** The letter / card surface. */
  paper: string;
  /** Main text on paper. */
  ink: string;
  /** Secondary text on paper. */
  muted: string;
  /** Accent for lines, ornaments, headings and buttons. */
  accent: string;
  /** Text on accent-coloured buttons. */
  onAccent: string;
  /** Soft tint for section backgrounds and borders. */
  accentSoft: string;
  envelope: string;
  envelopeShade: string;
  /** Inside of the envelope / liner. */
  envelopeLiner: string;
  seal: string;
  sealText: string;
  /** Floating petals or sparkles. */
  petal: string;
}

export interface Theme {
  key: string;
  name: string;
  description: string;
  colors: ThemeColors;
  fonts: { script: ScriptFont; serif: SerifFont; sans: SansFont };
  ornament: OrnamentStyle;
  /** Shape of the floating background particles. */
  particles: "petals" | "sparkles";
}
