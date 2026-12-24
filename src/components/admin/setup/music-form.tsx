"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pause, Play, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { AUDIO_ACCEPT, checkFileBeforeUpload } from "@/lib/media/limits";
import { cn } from "@/lib/utils";
import { type MusicValues, musicSchema } from "@/lib/validation/setup";
import { removeUploadedMusic, requestUpload, setUploadedMusic } from "@/lib/weddings/media-actions";
import { saveMusic } from "@/lib/weddings/setup-actions";

import { SaveBar, SectionCard, SwitchField } from "./form-parts";
import { putFile } from "./upload";
import { useSectionSave } from "./use-section-save";

interface Track {
  key: string;
  title: string;
  url: string;
  credit: string | null;
}

/** e) Music (Section 6.3 e): built-in track or own MP3, start offset, volume, on/off. */
export function MusicForm({
  weddingId,
  updatedAt,
  updatedLabel,
  tracks,
  uploaded,
  defaults,
}: {
  weddingId: string;
  updatedAt: string;
  updatedLabel: string;
  tracks: Track[];
  uploaded: { url: string; name: string } | null;
  defaults: MusicValues;
}) {
  const form = useForm<MusicValues>({
    resolver: zodResolver(musicSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, conflictDialog } = useSectionSave({
    form,
    action: saveMusic,
    weddingId,
    updatedAt,
  });
  const { errors, isDirty } = form.formState;
  const [enabled, source, trackKey, startSec, volume] = useWatch({
    control: form.control,
    name: ["musicEnabled", "source", "musicTrackKey", "musicStartSec", "musicVolume"],
  });
  const player = usePreviewPlayer(volume, startSec);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [removing, startRemoving] = useTransition();

  const onMp3 = async (file: File) => {
    const problem = checkFileBeforeUpload(file, "music");
    if (problem) return void toast.error(problem);
    player.stop();
    setUploadProgress(0);
    try {
      const grant = await requestUpload({ weddingId, purpose: "music", size: file.size });
      if (!grant.ok) return void toast.error(grant.error);
      await putFile(file, grant.data.target, (f) => setUploadProgress(f * 0.9));
      const result = await setUploadedMusic({
        weddingId,
        key: grant.data.key,
        fileName: file.name,
      });
      if (!result.ok) return void toast.error(result.error);
      // The server now uses the upload; mirror that in the form without marking it unsaved.
      form.resetField("source", { defaultValue: "upload" });
      toast.success("Music uploaded and selected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploadProgress(null);
    }
  };

  const removeUpload = () =>
    startRemoving(async () => {
      player.stop();
      const result = await removeUploadedMusic({ weddingId });
      if (!result.ok) return void toast.error(result.error);
      form.resetField("source", { defaultValue: "library" });
      toast.success("Uploaded music removed");
    });

  const selectedUrl =
    source === "upload" ? uploaded?.url : tracks.find((t) => t.key === trackKey)?.url;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <SectionCard
        title="Background music"
        description="Music starts when the guest taps the seal, and loops."
      >
        <Controller
          control={form.control}
          name="musicEnabled"
          render={({ field }) => (
            <SwitchField
              id="musicEnabled"
              label="Play music on the invitation"
              description="When off, the music button is hidden."
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </SectionCard>

      {/* Dimmed, not disabled: disabled inputs would drop their values from the form. */}
      <div className={cn("grid gap-6", !enabled && "opacity-60")}>
        <SectionCard title="Choose the music">
          <Controller
            control={form.control}
            name="source"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid gap-3 sm:grid-cols-2"
              >
                <Label className="flex items-center gap-2 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary">
                  <RadioGroupItem value="library" /> Built-in track
                </Label>
                <Label className="flex items-center gap-2 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary">
                  <RadioGroupItem value="upload" /> My own MP3
                </Label>
              </RadioGroup>
            )}
          />

          {source === "library" ? (
            <Controller
              control={form.control}
              name="musicTrackKey"
              render={({ field }) => (
                <div className="grid gap-2">
                  {tracks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No tracks in the library yet.</p>
                  ) : (
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      aria-label="Track"
                      className="grid gap-2"
                    >
                      {tracks.map((t) => (
                        <div
                          key={t.key}
                          className="flex items-center gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-primary"
                        >
                          <RadioGroupItem value={t.key} id={`track-${t.key}`} />
                          <Label
                            htmlFor={`track-${t.key}`}
                            className="grid flex-1 gap-0.5 font-normal"
                          >
                            <span className="font-medium">{t.title}</span>
                            {t.credit ? (
                              <span className="text-xs text-muted-foreground">{t.credit}</span>
                            ) : null}
                          </Label>
                          <PreviewButton player={player} url={t.url} title={t.title} />
                        </div>
                      ))}
                    </RadioGroup>
                  )}
                  {errors.musicTrackKey ? (
                    <p role="alert" className="text-sm text-destructive">
                      {errors.musicTrackKey.message}
                    </p>
                  ) : null}
                </div>
              )}
            />
          ) : (
            <div className="grid gap-3">
              {uploaded ? (
                <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {uploaded.name}
                  </span>
                  <PreviewButton player={player} url={uploaded.url} title={uploaded.name} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={removing}
                    onClick={removeUpload}
                  >
                    <Trash2 aria-hidden /> Remove
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No MP3 uploaded yet.</p>
              )}
              <input
                ref={fileInput}
                type="file"
                accept={AUDIO_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void onMp3(file);
                }}
              />
              <div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploadProgress !== null}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload aria-hidden /> {uploaded ? "Upload a different MP3" : "Upload MP3"}
                </Button>
              </div>
              {uploadProgress !== null ? (
                <Progress value={Math.round(uploadProgress * 100)} aria-label="Upload progress" />
              ) : null}
              <p className="text-sm text-muted-foreground">
                MP3, up to 10 MB. Only upload music you have the right to use.
              </p>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Playback">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="musicStartSec"
              label="Start at (seconds)"
              hint="Skip a quiet intro, e.g. 12"
              error={errors.musicStartSec?.message}
            >
              <Input
                {...fieldA11y("musicStartSec", errors.musicStartSec?.message)}
                type="number"
                inputMode="numeric"
                min={0}
                max={600}
                {...form.register("musicStartSec", { valueAsNumber: true })}
              />
            </Field>
            <Controller
              control={form.control}
              name="musicVolume"
              render={({ field }) => (
                <div className="grid gap-3">
                  <Label id="volume-label">Volume: {Math.round(field.value * 100)}%</Label>
                  <Slider
                    aria-labelledby="volume-label"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={[field.value]}
                    onValueChange={([v]) => field.onChange(v ?? field.value)}
                    className="mt-2"
                  />
                </div>
              )}
            />
          </div>
          {selectedUrl ? (
            <div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => player.toggle(selectedUrl, true)}
              >
                {player.playing === selectedUrl ? <Pause aria-hidden /> : <Play aria-hidden />}
                {player.playing === selectedUrl ? "Stop" : "Listen as guests will hear it"}
              </Button>
            </div>
          ) : null}
        </SectionCard>
      </div>

      <SaveBar pending={pending} dirty={isDirty} updatedLabel={updatedLabel} />
      {conflictDialog}
    </form>
  );
}

type Player = ReturnType<typeof usePreviewPlayer>;

function PreviewButton({ player, url, title }: { player: Player; url: string; title: string }) {
  const playing = player.playing === url;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => player.toggle(url, false)}
      aria-label={playing ? `Stop ${title}` : `Play ${title}`}
    >
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
    </Button>
  );
}

/** One shared <audio> for previews. */
function usePreviewPlayer(volume: number, startSec: number) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);
  useEffect(() => () => audio.current?.pause(), []);

  const stop = () => {
    audio.current?.pause();
    setPlaying(null);
  };

  const toggle = (url: string, fromOffset: boolean) => {
    if (playing === url) return stop();
    audio.current?.pause();
    const el = new Audio(url);
    el.volume = volume;
    el.loop = true;
    if (fromOffset && startSec > 0) {
      el.addEventListener("loadedmetadata", () => (el.currentTime = startSec), { once: true });
    }
    el.addEventListener("error", () => {
      toast.error(
        "This music file could not be played. It may be missing (see public/music/README.md).",
      );
      setPlaying(null);
    });
    audio.current = el;
    setPlaying(url);
    el.play().catch(() => setPlaying(null));
  };

  return { playing, toggle, stop };
}
