/**
 * Upload rules shared by the browser (early feedback) and the server (the real check).
 * Section 6.3 d/e: JPG, PNG, WebP, HEIC photos and MP3 music, max 10 MB each, gallery ≤ 20.
 */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_GALLERY_PHOTOS = 20;

export const IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;
export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"] as const;
export const AUDIO_MIME_TYPES = ["audio/mpeg", "audio/mp3"] as const;

/** `accept` attribute for file inputs. */
export const IMAGE_ACCEPT = [...IMAGE_MIME_TYPES, ...IMAGE_EXTENSIONS].join(",");
export const AUDIO_ACCEPT = [...AUDIO_MIME_TYPES, ".mp3"].join(",");

export type UploadPurpose = "photo" | "music";

export const UPLOAD_LIMITS: Record<UploadPurpose, number> = {
  photo: MAX_IMAGE_BYTES,
  music: MAX_AUDIO_BYTES,
};

const ext = (name: string) => name.slice(name.lastIndexOf(".")).toLowerCase();

/** Quick check in the browser before uploading. The server sniffs the bytes again. */
export function checkFileBeforeUpload(
  file: { name: string; type: string; size: number },
  purpose: UploadPurpose,
): string | null {
  if (file.size === 0) return "That file is empty.";
  if (file.size > UPLOAD_LIMITS[purpose]) {
    return `“${file.name}” is larger than ${UPLOAD_LIMITS[purpose] / 1024 / 1024} MB.`;
  }
  if (purpose === "photo") {
    const okType =
      (IMAGE_MIME_TYPES as readonly string[]).includes(file.type) ||
      (IMAGE_EXTENSIONS as readonly string[]).includes(ext(file.name));
    return okType ? null : `“${file.name}” is not a JPG, PNG, WebP or HEIC photo.`;
  }
  const okAudio =
    (AUDIO_MIME_TYPES as readonly string[]).includes(file.type) || ext(file.name) === ".mp3";
  return okAudio ? null : `“${file.name}” is not an MP3 file.`;
}

/** Crop rectangle as fractions (0–1) of the image as displayed (EXIF orientation applied). */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Main couple photo is portrait 4:5 (Section 6.3 d). */
export const MAIN_PHOTO_ASPECT = 4 / 5;
