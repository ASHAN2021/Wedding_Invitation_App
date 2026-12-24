"use client";

import { ExternalLink, RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { PhoneFrame } from "./phone-frame";

const SAMPLE = "sample";
const GENERIC = "generic";

/** Preview page (Section 6.7): pick who is looking, see it in a phone, or open it full screen. */
export function InvitePreview({
  weddingId,
  guests,
  sampleName,
}: {
  weddingId: string;
  guests: { guestCode: string; displayName: string }[];
  sampleName: string;
}) {
  const [who, setWho] = useState(SAMPLE);
  const [reloads, setReloads] = useState(0);
  const query = who === GENERIC ? "" : `?g=${encodeURIComponent(who)}`;
  const src = `/admin/preview/${weddingId}${query}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
      <div className="grid max-w-sm content-start gap-4 lg:order-2 lg:w-72">
        <div className="grid gap-2">
          <Label htmlFor="preview-guest">Preview as</Label>
          <Select value={who} onValueChange={setWho}>
            <SelectTrigger id="preview-guest" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SAMPLE}>Sample guest ({sampleName})</SelectItem>
              <SelectItem value={GENERIC}>Generic link (no guest)</SelectItem>
              {guests.length > 0 ? (
                <>
                  <SelectSeparator />
                  <SelectGroup>
                    <SelectLabel>Guests</SelectLabel>
                    {guests.map((g) => (
                      <SelectItem key={g.guestCode} value={g.guestCode}>
                        {g.displayName}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </>
              ) : null}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setReloads((n) => n + 1)}>
            <RotateCcw aria-hidden="true" />
            Reload
          </Button>
          <Button variant="outline" asChild>
            <a href={src} target="_blank" rel="noopener">
              <ExternalLink aria-hidden="true" />
              Open full screen
            </a>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Preview mode records no opens and accepts no replies. Tap the seal to start the music.
        </p>
      </div>
      <div className="flex justify-center lg:order-1">
        <PhoneFrame key={`${src}#${reloads}`} src={src} title="Invitation preview" />
      </div>
    </div>
  );
}
