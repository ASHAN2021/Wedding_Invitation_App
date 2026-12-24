/**
 * Storage service contract (Section 4.1): one interface, several providers, chosen by
 * STORAGE_PROVIDER. Keys look like "weddings/<weddingId>/photos/<random>.webp".
 */

/** Where the browser sends the raw file (direct upload, so big files never pass a function). */
export interface UploadTarget {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
}

export interface StorageAdapter {
  readonly name: "local" | "s3" | "supabase";
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  /** The object's bytes, or null if it does not exist. */
  get(key: string): Promise<Uint8Array | null>;
  /** Deleting a missing key is not an error. */
  delete(key: string): Promise<void>;
  /** URL the browser can load the object from. */
  publicUrl(key: string): string;
  /** A short-lived URL the browser can PUT the file to. */
  createUploadTarget(key: string, opts: { maxBytes: number }): Promise<UploadTarget>;
}

/** Long cache: every stored key is unique, so a file never changes under the same key. */
export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
