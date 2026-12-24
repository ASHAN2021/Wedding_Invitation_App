/**
 * Detect file types from their first bytes ("MIME sniffing", Section 12), never trusting the
 * file name or the browser's Content-Type. Pure, so it is unit-tested.
 */

export type ImageKind = "jpeg" | "png" | "webp" | "heic";

const ascii = (buf: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...buf.subarray(start, end));

export function sniffImage(buf: Uint8Array): ImageKind | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (
    buf[0] === 0x89 &&
    ascii(buf, 1, 4) === "PNG" &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  if (ascii(buf, 0, 4) === "RIFF" && ascii(buf, 8, 12) === "WEBP") return "webp";
  // ISO-BMFF: size(4) "ftyp" brand(4). HEIC/HEIF photos from phones use these brands.
  if (ascii(buf, 4, 8) === "ftyp") {
    const brand = ascii(buf, 8, 12);
    if (["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return "heic";
    }
  }
  return null;
}

/** MP3: an ID3v2 tag, or an MPEG audio frame sync (11 set bits) with layer III. */
export function sniffMp3(buf: Uint8Array): boolean {
  if (buf.length < 4) return false;
  if (ascii(buf, 0, 3) === "ID3") return true;
  const b0 = buf[0] ?? 0;
  const b1 = buf[1] ?? 0;
  const frameSync = b0 === 0xff && (b1 & 0xe0) === 0xe0;
  const layerIII = (b1 & 0x06) === 0x02;
  return frameSync && layerIII;
}
