import type { Theme } from "./types";

/** Classic: cream paper, gold-foil lines, fine filigree corners. */
export const ivoryGold: Theme = {
  key: "ivory-gold",
  name: "Ivory & Gold",
  description: "Classic cream paper with gold foil accents and fine filigree.",
  colors: {
    backdrop: "#efe7da",
    paper: "#fffaf1",
    ink: "#3b3127",
    muted: "#6f6253",
    accent: "#8a6a1f",
    onAccent: "#fffaf1",
    accentSoft: "#f3e7c9",
    envelope: "#ece0c8",
    envelopeShade: "#d9c8a6",
    envelopeLiner: "#c9a44c",
    seal: "#a8862f",
    sealText: "#fff6df",
    petal: "#d8b860",
  },
  fonts: { script: "great-vibes", serif: "cormorant-garamond", sans: "lato" },
  ornament: "filigree",
  particles: "sparkles",
};
