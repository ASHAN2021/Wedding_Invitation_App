import { describe, expect, it } from "vitest";

import { checkFileBeforeUpload, MAX_IMAGE_BYTES } from "@/lib/media/limits";
import { sniffImage, sniffMp3 } from "@/lib/media/sniff";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );
const pad = (b: Uint8Array) => {
  const out = new Uint8Array(Math.max(16, b.length));
  out.set(b);
  return out;
};

describe("sniffImage", () => {
  it("detects JPEG, PNG, WebP and HEIC by their bytes", () => {
    expect(sniffImage(pad(bytes([0xff, 0xd8, 0xff, 0xe0])))).toBe("jpeg");
    expect(sniffImage(pad(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a])))).toBe("png");
    expect(sniffImage(pad(bytes("RIFF", [0, 0, 0, 0], "WEBP")))).toBe("webp");
    expect(sniffImage(pad(bytes([0, 0, 0, 0x18], "ftypheic")))).toBe("heic");
    expect(sniffImage(pad(bytes([0, 0, 0, 0x18], "ftypmif1")))).toBe("heic");
  });

  it("rejects other files, whatever they are called", () => {
    expect(sniffImage(pad(bytes("<html><script>")))).toBeNull();
    expect(sniffImage(pad(bytes("%PDF-1.7")))).toBeNull();
    expect(sniffImage(pad(bytes([0, 0, 0, 0x18], "ftypmp42")))).toBeNull(); // MP4 video
    expect(sniffImage(bytes([0xff, 0xd8]))).toBeNull(); // too short
  });
});

describe("sniffMp3", () => {
  it("accepts ID3-tagged and raw MPEG layer III frames", () => {
    expect(sniffMp3(bytes("ID3", [4, 0, 0]))).toBe(true);
    expect(sniffMp3(bytes([0xff, 0xfb, 0x90, 0x00]))).toBe(true);
  });
  it("rejects other audio and files", () => {
    expect(sniffMp3(bytes("RIFF", [0, 0, 0, 0], "WAVE"))).toBe(false);
    expect(sniffMp3(bytes("OggS"))).toBe(false);
    expect(sniffMp3(bytes([0xff, 0xf1, 0x50, 0x80]))).toBe(false); // AAC (ADTS), layer bits 00
  });
});

describe("checkFileBeforeUpload", () => {
  it("checks type and size", () => {
    expect(
      checkFileBeforeUpload({ name: "a.jpg", type: "image/jpeg", size: 100 }, "photo"),
    ).toBeNull();
    expect(checkFileBeforeUpload({ name: "IMG_1.HEIC", type: "", size: 100 }, "photo")).toBeNull();
    expect(checkFileBeforeUpload({ name: "a.gif", type: "image/gif", size: 100 }, "photo")).toMatch(
      /not a JPG/,
    );
    expect(
      checkFileBeforeUpload(
        { name: "a.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES + 1 },
        "photo",
      ),
    ).toMatch(/larger than 10 MB/);
    expect(
      checkFileBeforeUpload({ name: "song.mp3", type: "audio/mpeg", size: 100 }, "music"),
    ).toBeNull();
    expect(
      checkFileBeforeUpload({ name: "song.wav", type: "audio/wav", size: 100 }, "music"),
    ).toMatch(/not an MP3/);
    expect(checkFileBeforeUpload({ name: "a.jpg", type: "image/jpeg", size: 0 }, "photo")).toMatch(
      /empty/,
    );
  });
});
