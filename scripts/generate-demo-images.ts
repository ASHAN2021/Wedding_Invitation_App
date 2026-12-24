/**
 * Generates original placeholder photos for the seeded demo wedding into public/demo/.
 * Run with: npm run demo:images   (the output is committed, so this is only needed to regenerate)
 *
 * The images are simple abstract gradients drawn as SVG and converted to WebP with sharp.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const OUT_DIR = path.join(process.cwd(), "public", "demo");

interface Spec {
  file: string;
  width: number;
  height: number;
  from: string;
  to: string;
  label: string;
}

const SPECS: Spec[] = [
  {
    file: "couple.webp",
    width: 1200,
    height: 1500,
    from: "#f6e7d8",
    to: "#c9a26b",
    label: "Couple photo",
  },
  { file: "cover.webp", width: 1600, height: 1000, from: "#fbf3ea", to: "#e2c79f", label: "Cover" },
  {
    file: "gallery-1.webp",
    width: 1200,
    height: 1500,
    from: "#f3d9dc",
    to: "#b97a86",
    label: "Gallery 1",
  },
  {
    file: "gallery-2.webp",
    width: 1500,
    height: 1000,
    from: "#e9eadf",
    to: "#8f9b7a",
    label: "Gallery 2",
  },
  {
    file: "gallery-3.webp",
    width: 1200,
    height: 1500,
    from: "#efe3f1",
    to: "#9b7aa8",
    label: "Gallery 3",
  },
  {
    file: "gallery-4.webp",
    width: 1500,
    height: 1000,
    from: "#fbeede",
    to: "#d39a5c",
    label: "Gallery 4",
  },
  {
    file: "gallery-5.webp",
    width: 1200,
    height: 1200,
    from: "#e3edf2",
    to: "#6f93a8",
    label: "Gallery 5",
  },
  {
    file: "gallery-6.webp",
    width: 1200,
    height: 1500,
    from: "#f5e1d6",
    to: "#a8574a",
    label: "Gallery 6",
  },
];

function svgFor(s: Spec): string {
  const r = Math.min(s.width, s.height);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${s.height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${s.from}"/><stop offset="1" stop-color="${s.to}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="${s.width * 0.3}" cy="${s.height * 0.35}" r="${r * 0.28}" fill="#ffffff" opacity="0.18"/>
  <circle cx="${s.width * 0.72}" cy="${s.height * 0.62}" r="${r * 0.22}" fill="#ffffff" opacity="0.14"/>
  <path d="M${s.width / 2} ${s.height * 0.58} c-${r * 0.12} -${r * 0.1} -${r * 0.12} -${r * 0.22} 0 -${r * 0.16} c${r * 0.12} -${r * 0.06} ${r * 0.12} ${r * 0.06} 0 ${r * 0.16} z"
        fill="#ffffff" opacity="0.55"/>
  <text x="50%" y="${s.height * 0.8}" text-anchor="middle" font-family="Georgia, serif"
        font-size="${r * 0.06}" fill="#ffffff" opacity="0.85">${s.label}</text>
</svg>`;
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  for (const spec of SPECS) {
    await sharp(Buffer.from(svgFor(spec)))
      .webp({ quality: 80 })
      .toFile(path.join(OUT_DIR, spec.file));
    console.log(`wrote public/demo/${spec.file}`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
