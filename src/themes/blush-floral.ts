import type { Theme } from "./types";

/** Romantic: soft pink, watercolour-style flowers and drifting petals. */
export const blushFloral: Theme = {
  key: "blush-floral",
  name: "Blush Floral",
  description: "Soft pink tones with watercolour-style flowers and drifting petals.",
  colors: {
    backdrop: "#f6e4e4",
    paper: "#fffafa",
    ink: "#4a3034",
    muted: "#7a5a5f",
    accent: "#b0566a",
    onAccent: "#fffafa",
    accentSoft: "#f8dfe3",
    envelope: "#f2d4d8",
    envelopeShade: "#e3b8bf",
    envelopeLiner: "#e9a3b0",
    seal: "#b0566a",
    sealText: "#fff3f5",
    petal: "#eaa4b3",
  },
  fonts: { script: "parisienne", serif: "playfair-display", sans: "lato" },
  ornament: "botanical",
  particles: "petals",
};
