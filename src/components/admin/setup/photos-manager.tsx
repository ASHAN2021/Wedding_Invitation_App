"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { PhotoType } from "@/generated/prisma/enums";
import { IMAGE_ACCEPT, MAX_GALLERY_PHOTOS } from "@/lib/media/limits";
import { deletePhoto, reorderPhotos, updatePhotoCaption } from "@/lib/weddings/media-actions";

import { CropDialog } from "./crop-dialog";
import { SectionCard } from "./form-parts";
import { canPreview, type UploadProgress, usePhotoUpload } from "./use-photo-upload";

export interface PhotoItem {
  id: string;
  url: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
  caption: string | null;
}

/** d) Photos (Section 6.3 d): main couple photo (required), optional cover, gallery (≤ 20). */
export function PhotosManager({
  weddingId,
  main,
  cover,
  gallery,
}: {
  weddingId: string;
  main: PhotoItem | null;
  cover: PhotoItem | null;
  gallery: PhotoItem[];
}) {
  const { upload, progress } = usePhotoUpload(weddingId);
  const [deleting, setDeleting] = useState<{ photo: PhotoItem; label: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = progress !== null || pending;

  const confirmDelete = () => {
    if (!deleting) return;
    const { photo } = deleting;
    startTransition(async () => {
      const result = await deletePhoto({ weddingId, photoId: photo.id });
      if (!result.ok) return void toast.error(result.error);
      toast.success("Photo deleted");
      setDeleting(null);
    });
  };

  return (
    <div className="grid gap-6">
      {progress ? <UploadStatus progress={progress} /> : null}

      <div className="grid gap-6 md:grid-cols-2">
        <SingleSlot
          title="Main couple photo"
          description="Required before publishing. Portrait (4:5); you can crop it after choosing."
          type="MAIN"
          photo={main}
          aspect="aspect-[4/5]"
          busy={busy}
          onUpload={upload}
          onDelete={(photo) => setDeleting({ photo, label: "the main couple photo" })}
        />
        <SingleSlot
          title="Cover image (optional)"
          description="A wide image shown behind the opening of the invitation."
          type="COVER"
          photo={cover}
          aspect="aspect-[3/2]"
          busy={busy}
          onUpload={upload}
          onDelete={(photo) => setDeleting({ photo, label: "the cover image" })}
        />
      </div>

      <Gallery
        weddingId={weddingId}
        photos={gallery}
        busy={busy}
        onUpload={upload}
        onDelete={(photo) => setDeleting({ photo, label: "this gallery photo" })}
      />

      <p className="text-sm text-muted-foreground">
        JPG, PNG, WebP or HEIC, up to 10 MB each. Photos are resized and saved as WebP; location
        data stored in photos is removed.
      </p>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.label}?</AlertDialogTitle>
            <AlertDialogDescription>It will be removed from the invitation.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type UploadFn = ReturnType<typeof usePhotoUpload>["upload"];

function UploadStatus({ progress }: { progress: UploadProgress }) {
  return (
    <div role="status" className="grid gap-2 rounded-lg border bg-card p-4">
      <p className="text-sm">{progress.label}</p>
      <Progress value={Math.round(progress.fraction * 100)} aria-label="Upload progress" />
    </div>
  );
}

/** Hidden file input + a button that opens it. */
function PickFile({
  label,
  multiple,
  disabled,
  onFiles,
  variant = "outline",
}: {
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  variant?: "outline" | "default";
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // allow picking the same file again
          if (files.length) onFiles(files);
        }}
      />
      <Button
        type="button"
        variant={variant}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <Upload aria-hidden /> {label}
      </Button>
    </>
  );
}

function SingleSlot({
  title,
  description,
  type,
  photo,
  aspect,
  busy,
  onUpload,
  onDelete,
}: {
  title: string;
  description: string;
  type: Extract<PhotoType, "MAIN" | "COVER">;
  photo: PhotoItem | null;
  aspect: string;
  busy: boolean;
  onUpload: UploadFn;
  onDelete: (photo: PhotoItem) => void;
}) {
  const [cropping, setCropping] = useState<{ file: File; url: string } | null>(null);

  const finish = async (file: File, crop: Parameters<UploadFn>[2]) => {
    const result = await onUpload(file, type, crop);
    if (result.ok) toast.success(`${title.replace(" (optional)", "")} saved`);
    else toast.error(result.error);
  };

  const onFiles = async ([file]: File[]) => {
    if (!file) return;
    if (type !== "MAIN") return finish(file, null);
    const url = URL.createObjectURL(file);
    if (await canPreview(url)) return setCropping({ file, url });
    URL.revokeObjectURL(url);
    toast.message(
      "This browser cannot show HEIC photos, so the photo will be centred automatically.",
    );
    await finish(file, null);
  };

  const closeCrop = () => {
    if (cropping) URL.revokeObjectURL(cropping.url);
    setCropping(null);
  };

  return (
    <SectionCard title={title} description={description}>
      <div
        className={`relative w-full max-w-xs overflow-hidden rounded-lg border bg-muted ${aspect}`}
      >
        {photo ? (
          <Image
            src={photo.url}
            alt={title}
            fill
            sizes="320px"
            className="object-cover"
            placeholder={photo.blurDataUrl ? "blur" : "empty"}
            blurDataURL={photo.blurDataUrl ?? undefined}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
            <ImagePlus className="size-8" aria-hidden />
            No photo yet
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <PickFile
          label={photo ? "Replace" : "Upload photo"}
          variant={photo ? "outline" : "default"}
          disabled={busy}
          onFiles={onFiles}
        />
        {photo ? (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => onDelete(photo)}>
            <Trash2 aria-hidden /> Remove
          </Button>
        ) : null}
      </div>
      {cropping ? (
        <CropDialog
          imageUrl={cropping.url}
          onCancel={closeCrop}
          onConfirm={(crop) => {
            const { file } = cropping;
            closeCrop();
            void finish(file, crop);
          }}
        />
      ) : null}
    </SectionCard>
  );
}

function Gallery({
  weddingId,
  photos,
  busy,
  onUpload,
  onDelete,
}: {
  weddingId: string;
  photos: PhotoItem[];
  busy: boolean;
  onUpload: UploadFn;
  onDelete: (photo: PhotoItem) => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState(photos);
  // Take the server's list whenever it changes (after each upload, delete or reorder).
  const [serverPhotos, setServerPhotos] = useState(photos);
  if (photos !== serverPhotos) {
    setServerPhotos(photos);
    setItems(photos);
  }
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const room = MAX_GALLERY_PHOTOS - items.length;

  const onFiles = async (files: File[]) => {
    const chosen = files.slice(0, room);
    if (files.length > room) {
      toast.message(`The gallery holds ${MAX_GALLERY_PHOTOS} photos; uploading the first ${room}.`);
    }
    let added = 0;
    for (const [i, file] of chosen.entries()) {
      const result = await onUpload(
        file,
        "GALLERY",
        null,
        `Uploading ${i + 1} of ${chosen.length}: ${file.name}`,
      );
      if (result.ok) added++;
      else toast.error(result.error);
    }
    if (added) toast.success(`${added} photo${added === 1 ? "" : "s"} added`);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const previous = items;
    const next = arrayMove(
      items,
      items.findIndex((p) => p.id === active.id),
      items.findIndex((p) => p.id === over.id),
    );
    setItems(next);
    startTransition(async () => {
      const result = await reorderPhotos({ weddingId, ids: next.map((p) => p.id) });
      if (!result.ok) {
        setItems(previous);
        toast.error(result.error);
        router.refresh();
      }
    });
  };

  return (
    <SectionCard
      title={`Gallery (${items.length} / ${MAX_GALLERY_PHOTOS})`}
      description="Optional. Drag to reorder; captions are optional."
      action={
        <PickFile
          label="Add photos"
          multiple
          disabled={busy || room <= 0}
          onFiles={onFiles}
          variant="default"
        />
      }
    >
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No gallery photos. The gallery section is hidden until you add some.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((p) => p.id)} strategy={rectSortingStrategy}>
            <ul
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
              aria-label="Gallery photos in order"
            >
              {items.map((photo, index) => (
                <GalleryTile
                  key={photo.id}
                  weddingId={weddingId}
                  photo={photo}
                  index={index}
                  onDelete={() => onDelete(photo)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </SectionCard>
  );
}

function GalleryTile({
  weddingId,
  photo,
  index,
  onDelete,
}: {
  weddingId: string;
  photo: PhotoItem;
  index: number;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: photo.id });
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [saved, setSaved] = useState(photo.caption ?? "");
  const [, startTransition] = useTransition();

  const saveCaption = () => {
    if (caption.trim() === saved) return;
    startTransition(async () => {
      const result = await updatePhotoCaption({ weddingId, photoId: photo.id, caption });
      if (!result.ok) return void toast.error(result.error);
      setSaved(caption.trim());
      toast.success("Caption saved");
    });
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid gap-2 rounded-lg border bg-card p-2 ${isDragging ? "z-10 shadow-lg" : ""}`}
    >
      <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
        <Image
          src={photo.url}
          alt={photo.caption || `Gallery photo ${index + 1}`}
          fill
          sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
          className="object-cover"
          placeholder={photo.blurDataUrl ? "blur" : "empty"}
          blurDataURL={photo.blurDataUrl ?? undefined}
        />
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move photo ${index + 1}`}
          className="absolute top-1 left-1 touch-none rounded bg-background/80 p-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="absolute top-1 right-1 size-7"
          onClick={onDelete}
          aria-label={`Delete photo ${index + 1}`}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
      <Input
        value={caption}
        maxLength={140}
        placeholder="Caption (optional)"
        aria-label={`Caption for photo ${index + 1}`}
        onChange={(e) => setCaption(e.target.value)}
        onBlur={saveCaption}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            saveCaption();
          }
        }}
      />
    </li>
  );
}
