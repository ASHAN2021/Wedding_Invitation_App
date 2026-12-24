"use client";

import type { UploadTarget } from "@/lib/storage/types";

/**
 * PUT a file straight to the storage URL from `requestUpload`, with progress (fetch has no
 * upload progress, so this uses XMLHttpRequest).
 */
export function putFile(
  file: Blob,
  target: UploadTarget,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(target.method, target.url);
    for (const [name, value] of Object.entries(target.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(xhr.status === 413 ? "That file is too large." : "Upload failed. Try again."),
          );
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(file);
  });
}
