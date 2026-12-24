import type { NextRequest } from "next/server";

import { getStorage } from "@/lib/storage";
import { verifyUploadToken } from "@/lib/storage/local";

/**
 * Receives direct uploads for the local storage provider (the S3/Supabase providers give the
 * browser their own signed URL instead). The signed token, issued by a server action after the
 * permission check, fixes the key and the maximum size.
 */
export async function PUT(request: NextRequest) {
  if (getStorage().name !== "local") return new Response("Not found", { status: 404 });

  const token = request.nextUrl.searchParams.get("token") ?? "";
  const grant = verifyUploadToken(token);
  if (!grant) return Response.json({ error: "Upload link expired. Try again." }, { status: 403 });

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > grant.m) return tooLarge();
  if (!request.body) return Response.json({ error: "Empty upload" }, { status: 400 });

  // Read with a hard cap, in case Content-Length was missing or wrong.
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > grant.m) {
      await reader.cancel();
      return tooLarge();
    }
    chunks.push(value);
  }
  if (size === 0) return Response.json({ error: "Empty upload" }, { status: 400 });

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  await getStorage().put(grant.k, body, "application/octet-stream");
  return new Response(null, { status: 204 });
}

const tooLarge = () => Response.json({ error: "File is too large" }, { status: 413 });
