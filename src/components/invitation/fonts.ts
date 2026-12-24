/**
 * Guest-page fonts (Section 11.1). Every family is declared, but a browser only downloads the
 * files a page actually uses, so each theme costs just its own fonts. Sinhala and Tamil Noto
 * fonts sit behind the Latin ones in every stack so local-script names and texts render properly.
 */
import {
  Cormorant_Garamond,
  Great_Vibes,
  Lato,
  Noto_Sans_Sinhala,
  Noto_Sans_Tamil,
  Noto_Serif_Sinhala,
  Noto_Serif_Tamil,
  Parisienne,
  Pinyon_Script,
  Playfair_Display,
} from "next/font/google";

import type { SansFont, ScriptFont, SerifFont } from "@/themes/types";

const greatVibes = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--f-great-vibes",
  preload: false,
});
const pinyon = Pinyon_Script({
  weight: "400",
  subsets: ["latin"],
  variable: "--f-pinyon",
  preload: false,
});
const parisienne = Parisienne({
  weight: "400",
  subsets: ["latin"],
  variable: "--f-parisienne",
  preload: false,
});
const cormorant = Cormorant_Garamond({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--f-cormorant",
  preload: false,
});
const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--f-playfair",
  preload: false,
});
const lato = Lato({
  weight: ["300", "400", "700"],
  subsets: ["latin"],
  variable: "--f-lato",
  preload: false,
});
const serifSinhala = Noto_Serif_Sinhala({
  subsets: ["sinhala"],
  variable: "--f-serif-si",
  preload: false,
});
const sansSinhala = Noto_Sans_Sinhala({
  subsets: ["sinhala"],
  variable: "--f-sans-si",
  preload: false,
});
const serifTamil = Noto_Serif_Tamil({
  subsets: ["tamil"],
  variable: "--f-serif-ta",
  preload: false,
});
const sansTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  variable: "--f-sans-ta",
  preload: false,
});

/** Class names that define every font variable; put on the invitation root. */
export const fontVariables = [
  greatVibes,
  pinyon,
  parisienne,
  cormorant,
  playfair,
  lato,
  serifSinhala,
  sansSinhala,
  serifTamil,
  sansTamil,
]
  .map((f) => f.variable)
  .join(" ");

const SCRIPT_VAR: Record<ScriptFont, string> = {
  "great-vibes": "var(--f-great-vibes)",
  "pinyon-script": "var(--f-pinyon)",
  parisienne: "var(--f-parisienne)",
};
const SERIF_VAR: Record<SerifFont, string> = {
  "cormorant-garamond": "var(--f-cormorant)",
  "playfair-display": "var(--f-playfair)",
};
// Inter comes from the root layout (--font-sans).
const SANS_VAR: Record<SansFont, string> = { lato: "var(--f-lato)", inter: "var(--font-sans)" };

/** CSS variables with the full font stacks for a theme. */
export function fontStacks(fonts: { script: ScriptFont; serif: SerifFont; sans: SansFont }) {
  return {
    "--inv-script": `${SCRIPT_VAR[fonts.script]}, var(--f-serif-si), var(--f-serif-ta), cursive`,
    "--inv-serif": `${SERIF_VAR[fonts.serif]}, var(--f-serif-si), var(--f-serif-ta), Georgia, serif`,
    "--inv-sans": `${SANS_VAR[fonts.sans]}, var(--f-sans-si), var(--f-sans-ta), system-ui, sans-serif`,
  };
}
