"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { type CropArea, MAIN_PHOTO_ASPECT } from "@/lib/media/limits";

/**
 * Crop the main couple photo to portrait 4:5 (Section 6.3 d). Only the crop rectangle is sent
 * (as fractions of the photo); the server does the actual cropping on the original file.
 */
export function CropDialog({
  imageUrl,
  onCancel,
  onConfirm,
}: {
  imageUrl: string;
  onCancel: () => void;
  onConfirm: (crop: CropArea) => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Crop the couple photo</DialogTitle>
          <DialogDescription>Drag to position, and zoom to frame the two of you.</DialogDescription>
        </DialogHeader>
        <div className="relative h-[min(60vh,26rem)] w-full overflow-hidden rounded-md bg-muted">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            aspect={MAIN_PHOTO_ASPECT}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(percent) => setArea(percent)}
            objectFit="contain"
          />
        </div>
        <div className="grid gap-2">
          <Label id="zoom-label">Zoom</Label>
          <Slider
            aria-labelledby="zoom-label"
            min={1}
            max={3}
            step={0.01}
            value={[zoom]}
            onValueChange={([v]) => setZoom(v ?? 1)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            disabled={!area}
            onClick={() =>
              area &&
              onConfirm({
                x: clamp01(area.x / 100),
                y: clamp01(area.y / 100),
                width: clamp01(area.width / 100),
                height: clamp01(area.height / 100),
              })
            }
          >
            Use this crop
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
