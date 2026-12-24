import "server-only";

import { localStorage } from "./local";
import { s3Storage } from "./s3";
import { supabaseStorage } from "./supabase";
import type { StorageAdapter } from "./types";

export type { StorageAdapter, UploadTarget } from "./types";

/** The configured storage provider (STORAGE_PROVIDER = local | s3 | supabase; default local). */
export function getStorage(): StorageAdapter {
  const provider = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  switch (provider) {
    case "local":
      return localStorage;
    case "s3":
      return s3Storage;
    case "supabase":
      return supabaseStorage;
    default:
      throw new Error(`Unknown STORAGE_PROVIDER "${provider}" (use local, s3 or supabase)`);
  }
}

/** Delete a stored file, logging (not throwing) on failure: a stray file is better than a failed action. */
export async function deleteStoredFile(key: string | null | undefined): Promise<void> {
  if (!key) return;
  try {
    await getStorage().delete(key);
  } catch (error) {
    console.error(`Failed to delete stored file ${key}`, error);
  }
}
