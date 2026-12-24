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
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDownUp, CalendarClock, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/admin/empty-state";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Lang } from "@/generated/prisma/enums";
import { LANGS } from "@/lib/wedding-defaults";
import type { EventValues } from "@/lib/validation/setup";
import { deleteEvent, reorderEvents } from "@/lib/weddings/timeline-actions";

import { EVENT_ICON_COMPONENT } from "./event-icon";
import { EventDialog } from "./event-dialog";
import { SectionCard } from "./form-parts";

export interface EventRow {
  id: string;
  startAt: string;
  when: string;
  values: EventValues;
}

const titleOf = (v: EventValues, lang: Lang) =>
  v.titles[lang] || LANGS.map((l) => v.titles[l]).find(Boolean) || "Untitled";

/** c) Event timeline (Section 6.3 c): ordered list, drag (or keyboard) to reorder. */
export function TimelineEditor({
  weddingId,
  events,
  langs,
  defaultLang,
  weddingDate,
  venueName,
}: {
  weddingId: string;
  events: EventRow[];
  langs: Lang[];
  defaultLang: Lang;
  weddingDate: string;
  venueName: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(events);
  const [editing, setEditing] = useState<EventRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<EventRow | null>(null);
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const saveOrder = (next: EventRow[]) => {
    const previous = items;
    setItems(next);
    startTransition(async () => {
      const result = await reorderEvents({ weddingId, ids: next.map((e) => e.id) });
      if (!result.ok) {
        setItems(previous);
        toast.error(result.error);
        router.refresh();
      }
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((e) => e.id === active.id);
    const to = items.findIndex((e) => e.id === over.id);
    saveOrder(arrayMove(items, from, to));
  };

  const sortedByTime = [...items].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const isSorted = sortedByTime.every((e, i) => e.id === items[i]?.id);

  const confirmDelete = () => {
    if (!deleting) return;
    const target = deleting;
    startTransition(async () => {
      const result = await deleteEvent({ weddingId, eventId: target.id });
      if (!result.ok) return void toast.error(result.error);
      toast.success("Event deleted");
      setDeleting(null);
    });
  };

  return (
    <SectionCard
      title="Event timeline"
      description="Each part of the day, in the order guests should see it. Mark the Poruwa ceremony to give it its own highlighted section."
      action={
        <div className="flex flex-wrap gap-2">
          {items.length > 1 && !isSorted ? (
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => saveOrder(sortedByTime)}
            >
              <ArrowDownUp aria-hidden /> Sort by time
            </Button>
          ) : null}
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus aria-hidden /> Add event
          </Button>
        </div>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No events yet"
          description="Add the ceremonies of the day, e.g. Poruwa ceremony, registration, reception and dinner."
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> Add the first event
            </Button>
          }
        />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            <ol className="grid gap-2" aria-label="Events in order">
              {items.map((event) => (
                <SortableEvent
                  key={event.id}
                  event={event}
                  title={titleOf(event.values, defaultLang)}
                  onEdit={() => setEditing(event)}
                  onDelete={() => setDeleting(event)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      {items.length > 1 ? (
        <p className="text-sm text-muted-foreground">
          Drag the handle to reorder. With a keyboard: focus the handle, press Space, use the arrow
          keys, then Space again.
        </p>
      ) : null}

      {editing ? (
        <EventDialog
          weddingId={weddingId}
          langs={langs}
          defaultLang={defaultLang}
          venueName={venueName}
          event={editing === "new" ? null : editing}
          defaultDate={weddingDate}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting ? titleOf(deleting.values, defaultLang) : ""}” will be removed from the
              invitation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault(); // keep the dialog open until the delete finishes
                confirmDelete();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionCard>
  );
}

function SortableEvent({
  event,
  title,
  onEdit,
  onDelete,
}: {
  event: EventRow;
  title: string;
  onEdit: () => void;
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
  } = useSortable({ id: event.id });
  const Icon = EVENT_ICON_COMPONENT[event.values.icon];
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-lg border bg-card p-3 ${isDragging ? "z-10 shadow-lg" : ""}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${title}`}
        className="touch-none rounded p-1 text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{title}</span>
          {event.values.isPoruwa ? <Badge variant="secondary">Poruwa</Badge> : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {event.when}
          {event.values.place ? ` · ${event.values.place}` : ""}
        </p>
      </div>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`Edit ${title}`}>
        <Pencil aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDelete} aria-label={`Delete ${title}`}>
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}
