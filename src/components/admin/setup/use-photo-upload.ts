"use client";

import { useState } from "react";

import type { PhotoType } from "@/generated/prisma/enums";
import { type CropArea, checkFileBeforeUpload } from "@/lib/media/limits";
import { addPhoto, requestUpload } from "@/lib/weddings/media-actions";

import { putFile } from "./upload";

export interface UploadProgress {
  label: string;
  fraction: number;
}

/** Upload one photo: browser check → signed URL → direct PUT → server processing. */
export function usePhotoUpload(weddingId: string) {
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  async function upload(
    file: File,
    type: PhotoType,
    crop: CropArea | null,
    label = `Uploading ${file.name}`,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const problem = checkFileBeforeUpload(file, "photo");
    if (problem) return { ok: false, error: problem };
    try {
      setProgress({ label, fraction: 0 });
      const grant = await requestUpload({ weddingId, purpose: "photo", size: file.size });
      if (!grant.ok) return { ok: false, error: grant.error };
      await putFile(file, grant.data.target, (fraction) =>
        setProgress({ label, fraction: fraction * 0.85 }),
      );
      setProgress({ label: "Optimising photo…", fraction: 0.9 });
      const result = await addPhoto({ weddingId, key: grant.data.key, type, crop });
      return result.ok ? { ok: true } : { ok: false, error: result.error };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Upload failed." };
    } finally {
      setProgress(null);
    }
  }

  return { upload, progress, setProgress };
}

/** Can this browser display the file? (HEIC only works in Safari.) */
export function canPreview(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}
