import { randomBytes } from "node:crypto";

/**
 * Storage key layout. Uploads first land under tmp/<weddingId>/… (direct from the browser), and
 * are moved to their final key once the server has checked and processed them.
 */

const id = () => randomBytes(12).toString("base64url");

/** Scope for temp uploads: a wedding id, or "library" for the Super Admin music library. */
export type UploadScope = string;

export const tmpUploadKey = (scope: UploadScope) => `tmp/${scope}/${id()}`;
export const photoKey = (weddingId: string) => `weddings/${weddingId}/photos/${id()}.webp`;
export const musicKey = (weddingId: string) => `weddings/${weddingId}/music/${id()}.mp3`;
export const libraryMusicKey = () => `library/music/${id()}.mp3`;

const SAFE_SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

/** True if `key` is a temp upload key issued for this scope (prevents using other people's files). */
export function isTmpKeyFor(key: string, scope: UploadScope): boolean {
  const parts = key.split("/");
  return (
    parts.length === 3 &&
    parts[0] === "tmp" &&
    parts[1] === scope &&
    SAFE_SEGMENT.test(parts[1] ?? "") &&
    SAFE_SEGMENT.test(parts[2] ?? "")
  );
}

/** Keys are relative, slash-separated, made of safe characters, with no "." or ".." parts. */
export function isSafeKey(key: string): boolean {
  if (!key || key.length > 300 || key.startsWith("/")) return false;
  return key
    .split("/")
    .every((part) => /^[A-Za-z0-9_.-]{1,100}$/.test(part) && part !== "." && part !== "..");
}
