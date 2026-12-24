import "server-only";

import { IMMUTABLE_CACHE, type StorageAdapter } from "./types";

/**
 * Supabase Storage over its REST API.
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (server only, never sent to the browser),
 * STORAGE_BUCKET (a *public* bucket, so invitation images load without signed URLs).
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required when STORAGE_PROVIDER=supabase`);
  return value;
}

// Only the project address counts: the dashboard also shows a "REST URL" ending in /rest/v1/,
// which is easy to paste here by mistake.
const base = () => `${new URL(required("SUPABASE_URL")).origin}/storage/v1`;
const bucket = () => required("STORAGE_BUCKET");
const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");
const auth = () => ({
  Authorization: `Bearer ${required("SUPABASE_SERVICE_ROLE_KEY")}`,
  apikey: required("SUPABASE_SERVICE_ROLE_KEY"),
});

async function check(res: Response, what: string): Promise<Response> {
  if (!res.ok) throw new Error(`Supabase ${what} failed: ${res.status} ${await res.text()}`);
  return res;
}

export const supabaseStorage: StorageAdapter = {
  name: "supabase",

  async put(key, body, contentType) {
    await check(
      await fetch(`${base()}/object/${bucket()}/${encodeKey(key)}`, {
        method: "POST",
        body: new Uint8Array(body), // copy into a plain ArrayBuffer-backed view for fetch
        headers: {
          ...auth(),
          "Content-Type": contentType,
          "Cache-Control": IMMUTABLE_CACHE,
          "x-upsert": "true",
        },
      }),
      "upload",
    );
  },

  async get(key) {
    const res = await fetch(`${base()}/object/authenticated/${bucket()}/${encodeKey(key)}`, {
      headers: auth(),
    });
    if (res.status === 404 || res.status === 400) return null; // Supabase answers 400 for missing objects
    await check(res, "download");
    return new Uint8Array(await res.arrayBuffer());
  },

  async delete(key) {
    await check(
      await fetch(`${base()}/object/${bucket()}`, {
        method: "DELETE",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [key] }),
      }),
      "delete",
    );
  },

  publicUrl(key) {
    return `${base()}/object/public/${bucket()}/${encodeKey(key)}`;
  },

  async createUploadTarget(key) {
    // Signed upload URL (valid 2 hours on Supabase's side; the key is single-use).
    const res = await check(
      await fetch(`${base()}/object/upload/sign/${bucket()}/${encodeKey(key)}`, {
        method: "POST",
        headers: auth(),
      }),
      "sign upload",
    );
    const { url } = (await res.json()) as { url: string };
    return { url: `${base()}${url}`, method: "PUT", headers: {} };
  },
};
