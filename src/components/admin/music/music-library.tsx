"use client";

import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { SwitchField } from "@/components/admin/setup/form-parts";
import { putFile } from "@/components/admin/setup/upload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { AUDIO_ACCEPT, checkFileBeforeUpload } from "@/lib/media/limits";
import {
  addLibraryTrack,
  deleteLibraryTrack,
  requestLibraryUpload,
  updateLibraryTrack,
} from "@/lib/music/actions";

interface Track {
  id: string;
  key: string;
  title: string;
  url: string;
  credit: string;
  isActive: boolean;
  uploaded: boolean;
  usedBy: number;
}

export function MusicLibrary({ tracks }: { tracks: Track[] }) {
  const [editing, setEditing] = useState<Track | "new" | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = (t: Track) => {
    audio.current?.pause();
    if (playing === t.id) return setPlaying(null);
    const el = new Audio(t.url);
    el.addEventListener("error", () => {
      toast.error(
        "This file could not be played. Built-in files go in public/music (see its README).",
      );
      setPlaying(null);
    });
    audio.current = el;
    setPlaying(t.id);
    el.play().catch(() => setPlaying(null));
  };

  const remove = (t: Track) =>
    startTransition(async () => {
      const result = await deleteLibraryTrack({ id: t.id });
      if (!result.ok) return void toast.error(result.error);
      toast.success("Track deleted");
    });

  return (
    <div className="grid gap-4">
      <div>
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Add track
        </Button>
      </div>
      <ul className="grid gap-2">
        {tracks.map((t) => (
          <li key={t.id}>
            <Card className="py-3">
              <CardContent className="flex flex-wrap items-center gap-3 px-4">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => toggle(t)}
                  aria-label={playing === t.id ? `Stop ${t.title}` : `Play ${t.title}`}
                >
                  {playing === t.id ? <Pause aria-hidden /> : <Play aria-hidden />}
                </Button>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {t.title}
                    {!t.isActive ? <Badge variant="outline">Hidden</Badge> : null}
                    {t.uploaded ? (
                      <Badge variant="secondary">Uploaded</Badge>
                    ) : (
                      <Badge variant="secondary">Built-in file</Badge>
                    )}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {t.usedBy
                      ? `Used by ${t.usedBy} wedding${t.usedBy === 1 ? "" : "s"}`
                      : "Not used"}
                    {t.credit ? ` · ${t.credit}` : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(t)}
                  aria-label={`Edit ${t.title}`}
                >
                  <Pencil aria-hidden />
                </Button>
                {t.uploaded && t.usedBy === 0 ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={pending}
                    onClick={() => remove(t)}
                    aria-label={`Delete ${t.title}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      {editing ? (
        <TrackDialog track={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function TrackDialog({ track, onClose }: { track: Track | null; onClose: () => void }) {
  const [title, setTitle] = useState(track?.title ?? "");
  const [credit, setCredit] = useState(track?.credit ?? "");
  const [isActive, setIsActive] = useState(track?.isActive ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = () => {
    if (!title.trim()) return setError("Give the track a title");
    if (!track && !file) return setError("Choose an MP3 file");
    setError(undefined);
    startTransition(async () => {
      if (track) {
        const result = await updateLibraryTrack({ id: track.id, title, credit, isActive });
        if (!result.ok) return void toast.error(result.error);
        toast.success("Track updated");
        return onClose();
      }
      if (!file) return;
      const problem = checkFileBeforeUpload(file, "music");
      if (problem) return void toast.error(problem);
      try {
        const grant = await requestLibraryUpload(file.size);
        if (!grant.ok) return void toast.error(grant.error);
        setProgress(0);
        await putFile(file, grant.data.target, setProgress);
        const result = await addLibraryTrack({ key: grant.data.key, title, credit });
        if (!result.ok) return void toast.error(result.error);
        toast.success("Track added");
        onClose();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setProgress(null);
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{track ? "Edit track" : "Add track"}</DialogTitle>
          <DialogDescription>MP3, up to 10 MB. Note the licence in the credit.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field id="track-title" label="Title" error={error && !title.trim() ? error : undefined}>
            <Input
              {...fieldA11y("track-title")}
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field
            id="track-credit"
            label="Credit / licence (optional)"
            hint="e.g. “Composer name, CC BY 4.0”"
          >
            <Textarea
              id="track-credit"
              rows={2}
              maxLength={300}
              value={credit}
              onChange={(e) => setCredit(e.target.value)}
            />
          </Field>
          {track ? (
            <SwitchField
              id="track-active"
              label="Show to couples"
              description="Hidden tracks stay on weddings that already use them."
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          ) : (
            <Field
              id="track-file"
              label="MP3 file"
              error={error && title.trim() ? error : undefined}
            >
              <Input
                {...fieldA11y("track-file")}
                type="file"
                accept={AUDIO_ACCEPT}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </Field>
          )}
          {progress !== null ? (
            <Progress value={Math.round(progress * 100)} aria-label="Upload progress" />
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending ? "Saving…" : track ? "Save" : "Add track"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
