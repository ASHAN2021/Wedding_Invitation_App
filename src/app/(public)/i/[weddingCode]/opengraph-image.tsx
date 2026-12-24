import { readFile } from "node:fs/promises";
import { join, normalize, sep } from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { LOCALE, translate } from "@/lib/i18n";
import { getInviteWedding } from "@/lib/invitation/data";
import type { InvitePhoto } from "@/lib/invitation/types";
import { getStorage } from "@/lib/storage";
import { formatInZone } from "@/lib/time";
import { coupleName } from "@/lib/wedding-format";
import { getTheme, resolveThemeColors } from "@/themes";
import type { ScriptFont } from "@/themes/types";

/**
 * Link preview for WhatsApp and social apps (Section 5): the couple photo beside their names and
 * the date, in the wedding's theme colours. Fonts are read from @fontsource packages.
 */
export const alt = "Wedding invitation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PHOTO_WIDTH = 480;
const fontFile = (pkg: string, file: string) =>
  readFile(join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));

const SCRIPT_FILES: Record<ScriptFont, [string, string]> = {
  "great-vibes": ["great-vibes", "great-vibes-latin-400-normal.woff"],
  "pinyon-script": ["pinyon-script", "pinyon-script-latin-400-normal.woff"],
  parisienne: ["parisienne", "parisienne-latin-400-normal.woff"],
};

async function loadFonts(script: ScriptFont) {
  const [scriptData, serif, sinhala, tamil] = await Promise.all([
    fontFile(...SCRIPT_FILES[script]),
    fontFile("cormorant-garamond", "cormorant-garamond-latin-500-normal.woff"),
    fontFile("noto-serif-sinhala", "noto-serif-sinhala-sinhala-400-normal.woff"),
    fontFile("noto-serif-tamil", "noto-serif-tamil-tamil-400-normal.woff"),
  ]);
  return [
    { name: "Script", data: scriptData, weight: 400 as const, style: "normal" as const },
    { name: "Serif", data: serif, weight: 500 as const, style: "normal" as const },
    { name: "Sinhala", data: sinhala, weight: 400 as const, style: "normal" as const },
    { name: "Tamil", data: tamil, weight: 400 as const, style: "normal" as const },
  ];
}

/** Raw bytes of a stored, bundled (/public) or remote photo. */
async function photoBytes(photo: InvitePhoto): Promise<Uint8Array | null> {
  try {
    if (photo.storageKey) return await getStorage().get(photo.storageKey);
    if (photo.url.startsWith("/")) {
      const publicDir = join(process.cwd(), "public");
      const file = normalize(join(publicDir, photo.url));
      if (!file.startsWith(publicDir + sep)) return null;
      return await readFile(file);
    }
    if (/^https:\/\//.test(photo.url)) {
      const res = await fetch(photo.url, { signal: AbortSignal.timeout(5000) });
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    }
  } catch {
    // A missing photo only means a text-only preview.
  }
  return null;
}

/** Satori cannot read WebP, so hand it a cropped JPEG as a data URL. */
async function photoDataUrl(photo: InvitePhoto | null): Promise<string | null> {
  if (!photo) return null;
  const bytes = await photoBytes(photo);
  if (!bytes) return null;
  try {
    const jpeg = await sharp(bytes)
      .resize(PHOTO_WIDTH, size.height, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ weddingCode: string }> }) {
  const { weddingCode } = await params;
  const found = await getInviteWedding(weddingCode);
  const wedding = found && found.status !== "DRAFT" ? found : null;
  const theme = getTheme(wedding?.themeKey);
  const colors = resolveThemeColors(theme, wedding?.accentColor);
  const fonts = await loadFonts(theme.fonts.script);

  if (!wedding) {
    return new ImageResponse(
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          background: colors.paper,
          color: colors.accent,
          fontFamily: "Script",
          fontSize: 110,
        }}
      >
        Wedding invitation
      </div>,
      { ...size, fonts },
    );
  }

  const lang = wedding.defaultLang;
  const photo = await photoDataUrl(wedding.mainPhoto ?? wedding.coverPhoto);
  const date = formatInZone(
    wedding.startAt,
    wedding.timezone,
    { weekday: "long", day: "numeric", month: "long", year: "numeric" },
    LOCALE[lang],
  );
  const textWidth = size.width - (photo ? PHOTO_WIDTH : 0);
  const serifStack = "Serif, Sinhala, Tamil";

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: colors.paper }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img>
        <img src={photo} width={PHOTO_WIDTH} height={size.height} alt="" />
      ) : null}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: textWidth - 56,
          height: size.height - 56,
          margin: 28,
          padding: "24px 40px",
          border: `1.5px solid ${colors.accent}`,
          borderRadius: 6,
          color: colors.ink,
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 160,
            height: 2,
            background: colors.accent,
            marginBottom: 28,
          }}
        />
        <div
          style={{
            display: "flex",
            fontFamily: `Script, ${serifStack}`,
            fontSize: coupleName(wedding).length > 18 ? 84 : 104,
            lineHeight: 1.1,
            color: colors.accent,
          }}
        >
          {coupleName(wedding)}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontFamily: serifStack, fontSize: 36 }}>
          {translate(lang, "couple.gettingMarried")}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 30,
            fontFamily: serifStack,
            fontSize: 34,
            color: colors.muted,
          }}
        >
          {date}
        </div>
        {wedding.venueName ? (
          <div
            style={{
              display: "flex",
              marginTop: 6,
              fontFamily: serifStack,
              fontSize: 30,
              color: colors.muted,
            }}
          >
            {wedding.venueName}
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            width: 160,
            height: 2,
            background: colors.accent,
            marginTop: 32,
          }}
        />
      </div>
    </div>,
    { ...size, fonts },
  );
}
