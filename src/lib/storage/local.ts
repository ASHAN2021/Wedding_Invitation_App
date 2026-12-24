import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { isSafeKey } from "./keys";
import type { StorageAdapter, UploadTarget } from "./types";

/**
 * Local disk storage for development and single-server installs. Files live in
 * LOCAL_UPLOAD_DIR (default ./.uploads), are served by /uploads/[...key], and the browser
 * uploads to /api/upload/local with a short-lived signed token.
 */

const UPLOAD_TTL_MS = 10 * 60 * 1000;

export function localRoot(): string {
  // The folder is only known at runtime; keep it out of build-time file tracing.
  return path.resolve(/* turbopackIgnore: true */ process.env.LOCAL_UPLOAD_DIR || ".uploads");
}

/** Absolute path for a key, refusing anything that could escape the upload folder. */
export function localPath(key: string): string {
  if (!isSafeKey(key)) throw new Error(`Unsafe storage key: ${key}`);
  const root = localRoot();
  const full = path.resolve(root, ...key.split("/"));
  if (!full.startsWith(root + path.sep)) throw new Error(`Unsafe storage key: ${key}`);
  return full;
}

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is required to sign upload tokens");
  return value;
}

interface UploadTokenPayload {
  /** storage key */
  k: string;
  /** max bytes */
  m: number;
  /** expiry, ms since epoch */
  e: number;
}

const sign = (data: string) =>
  createHmac("sha256", `${secret()}:local-upload`).update(data).digest("base64url");

export function createUploadToken(key: string, maxBytes: number, now = Date.now()): string {
  const payload: UploadTokenPayload = { k: key, m: maxBytes, e: now + UPLOAD_TTL_MS };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function verifyUploadToken(token: string, now = Date.now()): UploadTokenPayload | null {
  const [data, mac] = token.split(".");
  if (!data || !mac) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as UploadTokenPayload;
    if (typeof payload.k !== "string" || !isSafeKey(payload.k)) return null;
    if (typeof payload.e !== "number" || payload.e < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export const localStorage: StorageAdapter = {
  name: "local",

  async put(key, body) {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  },

  async get(key) {
    try {
      return new Uint8Array(await readFile(localPath(key)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },

  async delete(key) {
    await rm(localPath(key), { force: true });
  },

  publicUrl(key) {
    return `/uploads/${key}`;
  },

  async createUploadTarget(key, { maxBytes }): Promise<UploadTarget> {
    const token = createUploadToken(key, maxBytes);
    return {
      url: `/api/upload/local?token=${encodeURIComponent(token)}`,
      method: "PUT",
      headers: {},
    };
  },
};
