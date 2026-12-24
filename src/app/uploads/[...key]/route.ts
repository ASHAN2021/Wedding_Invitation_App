import { open, stat } from "node:fs/promises";

import { getStorage } from "@/lib/storage";
import { localPath } from "@/lib/storage/local";
import { isSafeKey } from "@/lib/storage/keys";
import { IMMUTABLE_CACHE } from "@/lib/storage/types";

/**
 * Serves files of the local storage provider. Only processed files are served (never tmp/
 * uploads), with a fixed Content-Type by extension and `nosniff`, so an upload can never be
 * served as HTML or script. Supports Range requests so audio can seek to the start offset.
 */

const TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  mp3: "audio/mpeg",
};

export async function GET(request: Request, ctx: RouteContext<"/uploads/[...key]">) {
  if (getStorage().name !== "local") return notFound();
  const key = (await ctx.params).key.join("/");
  const type = TYPES[key.split(".").pop()?.toLowerCase() ?? ""];
  if (!type || key.startsWith("tmp/") || !isSafeKey(key)) return notFound();

  let file: string;
  let size: number;
  try {
    file = localPath(key);
    size = (await stat(file)).size;
  } catch {
    return notFound();
  }

  const headers = new Headers({
    "Content-Type": type,
    "Cache-Control": IMMUTABLE_CACHE,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });

  const range = parseRange(request.headers.get("range"), size);
  if (range === "invalid") {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const length = end - start + 1;

  const handle = await open(file, "r");
  try {
    const buffer = new Uint8Array(length);
    await handle.read(buffer, 0, length, start);
    headers.set("Content-Length", String(length));
    if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    return new Response(buffer, { status: range ? 206 : 200, headers });
  } finally {
    await handle.close();
  }
}

/** Parse a single "bytes=start-end" range. Null = whole file. */
function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | null | "invalid" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start: number;
  let end: number;
  if (!match[1]) {
    // suffix range: last N bytes
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (start > end || start >= size) return "invalid";
  return { start, end };
}

const notFound = () => new Response("Not found", { status: 404 });
