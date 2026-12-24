import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { ImageError, processImage } from "@/lib/media/images";

/** A 1600×1000 JPEG with EXIF (GPS + camera) and "rotate 90°" orientation, like a phone photo. */
async function phoneJpeg(): Promise<Uint8Array> {
  const buf = await sharp({
    create: { width: 1600, height: 1000, channels: 3, background: { r: 200, g: 120, b: 90 } },
  })
    .jpeg()
    .withExif({
      IFD0: { Make: "TestPhone" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "6/1 55/1 0/1" },
    })
    .withMetadata({ orientation: 6 })
    .toBuffer();
  return new Uint8Array(buf);
}

// sharp encodes real images here; allow for slow first loads on a busy machine.
describe("processImage", { timeout: 20_000 }, () => {
  it("auto-rotates, crops the main photo to 4:5 and strips all metadata", async () => {
    const input = await phoneJpeg();
    const inMeta = await sharp(input).metadata();
    expect(inMeta.exif).toBeDefined();
    expect(inMeta.orientation).toBe(6);

    const out = await processImage(input, "MAIN", { x: 0, y: 0.1, width: 1, height: 0.8 });
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
    // After rotation the photo is 1000×1600; the crop is 1000×1280 (4:5) and is not enlarged.
    expect(out.width).toBe(1000);
    expect(out.height).toBe(1250);
  });

  it("makes an uncropped small landscape main photo exactly 4:5", async () => {
    const small = new Uint8Array(
      await sharp({ create: { width: 900, height: 600, channels: 3, background: "#abc" } })
        .jpeg()
        .toBuffer(),
    );
    const out = await processImage(small, "MAIN");
    expect(out.width).toBe(480);
    expect(out.height).toBe(600);
    expect(out.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
  });

  it("keeps gallery photos' aspect ratio within 1600 px", async () => {
    const big = new Uint8Array(
      await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#888" } })
        .png()
        .toBuffer(),
    );
    const out = await processImage(big, "GALLERY");
    expect(out.width).toBe(1600);
    expect(out.height).toBe(1200);
  });

  it("refuses files that are not images", async () => {
    await expect(
      processImage(new TextEncoder().encode("<html>not an image</html>"), "GALLERY"),
    ).rejects.toBeInstanceOf(ImageError);
  });
});
