import type { Theme } from "./types";

/**
 * Traditional: deep maroon and gold. Ornaments are inspired by the flowing "liyawela" vine
 * found in Sri Lankan art, drawn from scratch as simple SVG curves.
 */
export const royalMaroon: Theme = {
  key: "royal-maroon",
  name: "Royal Maroon",
  description: "Deep maroon and gold with traditional Sri Lankan vine motifs.",
  colors: {
    backdrop: "#3a0f16",
    paper: "#fff8ee",
    ink: "#3a1418",
    muted: "#6e4a45",
    accent: "#7a1f2b",
    onAccent: "#fff4dd",
    accentSoft: "#f5e2c8",
    envelope: "#6d1a26",
    envelopeShade: "#541320",
    envelopeLiner: "#c9a14a",
    seal: "#c9a14a",
    sealText: "#4a1018",
    petal: "#d9b25c",
  },
  fonts: { script: "pinyon-script", serif: "cormorant-garamond", sans: "lato" },
  ornament: "liyawela",
  particles: "petals",
};
