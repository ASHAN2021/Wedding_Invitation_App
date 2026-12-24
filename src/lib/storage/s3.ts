import "server-only";

import { AwsClient } from "aws4fetch";

import { IMMUTABLE_CACHE, type StorageAdapter } from "./types";

/**
 * S3-compatible storage: AWS S3, Cloudflare R2, Supabase Storage's S3 endpoint, MinIO…
 * Uses path-style URLs: <STORAGE_ENDPOINT>/<STORAGE_BUCKET>/<key>.
 *
 * Env: STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY,
 * STORAGE_REGION (default "auto", fine for R2), STORAGE_PUBLIC_URL (public base URL for the
 * bucket, e.g. an R2 custom domain). The bucket needs CORS allowing PUT from the app's origin.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required when STORAGE_PROVIDER=s3`);
  return value;
}

let client: AwsClient | null = null;
function aws(): AwsClient {
  client ??= new AwsClient({
    accessKeyId: required("STORAGE_ACCESS_KEY"),
    secretAccessKey: required("STORAGE_SECRET_KEY"),
    service: "s3",
    region: process.env.STORAGE_REGION || "auto",
  });
  return client;
}

const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");
const objectUrl = (key: string) =>
  `${required("STORAGE_ENDPOINT").replace(/\/$/, "")}/${required("STORAGE_BUCKET")}/${encodeKey(key)}`;

async function check(res: Response, what: string): Promise<Response> {
  if (!res.ok) throw new Error(`S3 ${what} failed: ${res.status} ${await res.text()}`);
  return res;
}

export const s3Storage: StorageAdapter = {
  name: "s3",

  async put(key, body, contentType) {
    await check(
      await aws().fetch(objectUrl(key), {
        method: "PUT",
        body: new Uint8Array(body), // copy into a plain ArrayBuffer-backed view for fetch
        headers: { "Content-Type": contentType, "Cache-Control": IMMUTABLE_CACHE },
      }),
      "upload",
    );
  },

  async get(key) {
    const res = await aws().fetch(objectUrl(key));
    if (res.status === 404) return null;
    await check(res, "download");
    return new Uint8Array(await res.arrayBuffer());
  },

  async delete(key) {
    const res = await aws().fetch(objectUrl(key), { method: "DELETE" });
    if (res.status !== 404) await check(res, "delete");
  },

  publicUrl(key) {
    return `${required("STORAGE_PUBLIC_URL").replace(/\/$/, "")}/${encodeKey(key)}`;
  },

  async createUploadTarget(key) {
    // Presigned PUT, valid 10 minutes. S3 cannot enforce a size on a presigned PUT; the server
    // checks the size when it processes the upload and deletes oversized files.
    const signed = await aws().sign(`${objectUrl(key)}?X-Amz-Expires=600`, {
      method: "PUT",
      aws: { signQuery: true },
    });
    return { url: signed.url, method: "PUT", headers: {} };
  },
};
