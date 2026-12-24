"use client";

import "leaflet/dist/leaflet.css";

import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { LatLng } from "@/lib/maps";

/** Colombo, as a sensible starting view in Sri Lanka. */
const DEFAULT_CENTER: LatLng = { lat: 6.9271, lng: 79.8612 };

/**
 * "Pick on a map" (Section 6.3 b): OpenStreetMap tiles via Leaflet (admin only, loaded on
 * demand). Tap or click to drop the pin; the pin can be moved by tapping elsewhere.
 */
export function MapPickerDialog({
  open,
  onOpenChange,
  initial,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: LatLng | null;
  onPick: (coords: LatLng) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  // Captured once: the parent re-renders while the dialog is open.
  const [initialPoint] = useState(initial);
  const [picked, setPicked] = useState<LatLng | null>(initial);

  useEffect(() => {
    if (!open) return;
    let map: LeafletMap | null = null;
    let marker: CircleMarker | null = null;
    let cancelled = false;

    // The dialog animates in; wait a frame so the container has its final size.
    const frame = requestAnimationFrame(async () => {
      const L = await import("leaflet");
      if (cancelled || !container.current) return;
      const start = initialPoint ?? DEFAULT_CENTER;
      map = L.map(container.current).setView([start.lat, start.lng], initialPoint ? 16 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);
      // A circle marker needs no image files (Leaflet's default pin images break with bundlers).
      const place = (p: LatLng) => {
        if (!map) return;
        if (marker) marker.setLatLng([p.lat, p.lng]);
        else
          marker = L.circleMarker([p.lat, p.lng], {
            radius: 10,
            color: "#b91c1c",
            fillColor: "#ef4444",
            fillOpacity: 0.8,
          }).addTo(map);
      };
      if (initialPoint) place(initialPoint);
      map.on("click", (e) => {
        const p = { lat: e.latlng.lat, lng: e.latlng.lng };
        place(p);
        setPicked(p);
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      map?.remove();
    };
  }, [open, initialPoint]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pick the venue on the map</DialogTitle>
          <DialogDescription>Zoom in and tap the venue&apos;s entrance.</DialogDescription>
        </DialogHeader>
        <div
          ref={container}
          className="h-[min(60vh,28rem)] w-full overflow-hidden rounded-md border"
          role="application"
          aria-label="Map. Click or tap to choose the location."
        />
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {picked
            ? `Selected: ${picked.lat.toFixed(6)}, ${picked.lng.toFixed(6)}`
            : "Nothing selected yet."}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!picked}
            onClick={() => {
              if (picked) onPick(picked);
              onOpenChange(false);
            }}
          >
            Use this location
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
