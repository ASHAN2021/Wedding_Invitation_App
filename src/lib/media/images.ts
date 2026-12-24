import "server-only";

import sharp from "sharp";

import type { PhotoType } from "@/generated/prisma/enums";

import { type CropArea, MAIN_PHOTO_ASPECT } from "./limits";
import { type ImageKind, sniffImage } from "./sniff";

/**
 * Turn an uploaded photo into one optimised WebP (Section 4.1 / 13):
 * - auto-rotate from EXIF, then drop all metadata (EXIF location included, Section 12);
 * - crop the main photo to portrait 4:5 (the admin's crop, or a smart centre crop);
 * - cap the size per photo type; next/image makes the responsive sizes from this master;
 * - a tiny blurred placeholder for loading.
 */

const MAX_SIZE: Record<PhotoType, { width: number; height: number }> = {
  MAIN: { width: 1200, height: 1500 },
  COVER: { width: 1920, height: 1920 },
  GALLERY: { width: 1600, height: 1600 },
};
const QUALITY = 82;
/** Refuse decompression bombs: ~50 megapixels is far above any phone photo. */
const MAX_INPUT_PIXELS = 50_000_000;

export class ImageError extends Error {}

export interface ProcessedImage {
  data: Uint8Array;
  width: number;
  height: number;
  blurDataUrl: string;
}

async function decodeHeic(input: Uint8Array): Promise<Buffer> {
  // Prebuilt sharp cannot read HEVC-encoded HEIC (patents), so use a WASM decoder for these.
  const { default: convert } = await import("heic-convert");
  const jpeg = await convert({ buffer: input, format: "JPEG", quality: 0.92 });
  return Buffer.from(jpeg instanceof ArrayBuffer ? new Uint8Array(jpeg) : jpeg);
}

async function toSharp(input: Uint8Array, kind: ImageKind) {
  const options = { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" as const };
  if (kind !== "heic") return sharp(input, options);
  try {
    const probe = sharp(input, options);
    await probe.metadata();
    return probe;
  } catch {
    return sharp(await decodeHeic(input), options);
  }
}

export async function processImage(
  input: Uint8Array,
  type: PhotoType,
  crop?: CropArea | null,
): Promise<ProcessedImage> {
  const kind = sniffImage(input);
  if (!kind) throw new ImageError("This file is not a JPG, PNG, WebP or HEIC photo.");

  let image;
  try {
    // .rotate() with no angle applies the EXIF orientation; metadata is not copied to the output.
    const oriented = await (
      await toSharp(input, kind)
    )
      .rotate()
      .toBuffer({ resolveWithObject: true });
    image = { buffer: oriented.data, width: oriented.info.width, height: oriented.info.height };
  } catch {
    throw new ImageError("This photo could not be read. Try saving it as JPG and uploading again.");
  }

  let pipeline = sharp(image.buffer, { limitInputPixels: MAX_INPUT_PIXELS });
  let source = { width: image.width, height: image.height };
  if (crop) {
    const left = clamp(Math.round(crop.x * image.width), 0, image.width - 1);
    const top = clamp(Math.round(crop.y * image.height), 0, image.height - 1);
    const width = clamp(Math.round(crop.width * image.width), 1, image.width - left);
    const height = clamp(Math.round(crop.height * image.height), 1, image.height - top);
    pipeline = pipeline.extract({ left, top, width, height });
    source = { width, height };
  }

  const max = MAX_SIZE[type];
  if (type === "MAIN") {
    // Exactly 4:5, as large as the source allows (never enlarged), at most 1200×1500.
    const width = Math.max(
      1,
      Math.min(max.width, source.width, Math.floor(source.height * MAIN_PHOTO_ASPECT)),
    );
    pipeline = pipeline.resize({
      width,
      height: Math.round(width / MAIN_PHOTO_ASPECT),
      fit: "cover",
      // Without an admin crop, keep the most interesting part (usually the faces).
      position: crop ? "centre" : sharp.strategy.attention,
    });
  } else {
    pipeline = pipeline.resize({ ...max, fit: "inside", withoutEnlargement: true });
  }

  const out = await pipeline.webp({ quality: QUALITY }).toBuffer({ resolveWithObject: true });
  const blur = await sharp(out.data)
    .resize(16, 16, { fit: "inside" })
    .webp({ quality: 40 })
    .toBuffer();

  return {
    data: new Uint8Array(out.data),
    width: out.info.width,
    height: out.info.height,
    blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}
