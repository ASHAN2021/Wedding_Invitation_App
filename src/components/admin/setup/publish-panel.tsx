"use client";

import { Check, CircleAlert, Copy } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { WeddingStatusBadge } from "@/components/admin/status-badge";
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
import type { WeddingStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { CUSTOM_SLUG } from "@/lib/validation/setup";
import { type ChecklistItem, isReadyToPublish } from "@/lib/weddings/checklist";
import { saveCustomSlug, setWeddingStatus } from "@/lib/weddings/setup-actions";

import { SectionCard } from "./form-parts";

/** j) Publish (Section 6.3 j): checklist, status changes, invitation link and custom slug. */
export function PublishPanel({
  weddingId,
  status,
  checklist,
  canArchive,
  appUrl,
  weddingCode,
  customSlug,
}: {
  weddingId: string;
  status: WeddingStatus;
  checklist: ChecklistItem[];
  canArchive: boolean;
  appUrl: string;
  weddingCode: string;
  customSlug: string;
}) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<WeddingStatus | null>(null);
  const [slug, setSlug] = useState(customSlug);
  const [slugError, setSlugError] = useState<string>();
  const ready = isReadyToPublish(checklist);
  const link = `${appUrl}/i/${customSlug || weddingCode}`;

  const changeStatus = (next: WeddingStatus) =>
    startTransition(async () => {
      const result = await setWeddingStatus({ weddingId, status: next });
      setConfirm(null);
      if (!result.ok) return void toast.error(result.error);
      toast.success(
        next === "PUBLISHED"
          ? "Published. Guests can now open their invitations."
          : next === "ARCHIVED"
            ? "Archived."
            : "Back to draft. Guest links show “not available yet”.",
      );
    });

  const saveSlug = () => {
    const value = slug.trim().toLowerCase();
    if (value && (!CUSTOM_SLUG.test(value) || value.includes("--"))) {
      return setSlugError("3–40 lowercase letters, numbers and dashes, e.g. kasun-nethmi");
    }
    setSlugError(undefined);
    startTransition(async () => {
      const result = await saveCustomSlug({ weddingId, customSlug: value });
      if (!result.ok) {
        setSlugError(result.fieldErrors?.customSlug?.[0] ? result.error : undefined);
        return void toast.error(result.error);
      }
      toast.success(value ? "Link name saved" : "Link name removed");
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it manually.");
    }
  };

  const CONFIRM_TEXT: Record<WeddingStatus, { title: string; body: string; action: string }> = {
    PUBLISHED: {
      title: "Publish the invitation?",
      body: "Guests with a link can open the invitation and reply.",
      action: "Publish",
    },
    DRAFT: {
      title: "Take the invitation offline?",
      body: "Guest links will show “This invitation is not available yet” until you publish again. Replies are kept.",
      action: "Unpublish",
    },
    ARCHIVED: {
      title: "Archive this wedding?",
      body: "Do this after the wedding. Invitations still open, but replies are closed and a thank-you note is shown.",
      action: "Archive",
    },
  };

  return (
    <div className="grid gap-6">
      <SectionCard
        title="Status"
        description={
          <span className="flex flex-wrap items-center gap-2">
            Currently <WeddingStatusBadge status={status} />
          </span>
        }
      >
        <ul className="grid gap-2" aria-label="Before publishing">
          {checklist.map((item) => (
            <li key={item.key} className="flex items-center gap-2 text-sm">
              {item.done ? (
                <Check className="size-4 text-emerald-600" aria-hidden />
              ) : (
                <CircleAlert className="size-4 text-amber-600" aria-hidden />
              )}
              <span className={cn(!item.done && "font-medium")}>
                {item.label}
                <span className="sr-only">{item.done ? ": done" : ": missing"}</span>
              </span>
              {!item.done ? (
                <Link
                  href={`/admin/weddings/${weddingId}/setup/${item.tab}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Add
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {status !== "PUBLISHED" ? (
            <Button disabled={!ready || pending} onClick={() => setConfirm("PUBLISHED")}>
              {status === "ARCHIVED" ? "Publish again" : "Publish"}
            </Button>
          ) : (
            <Button variant="outline" disabled={pending} onClick={() => setConfirm("DRAFT")}>
              Unpublish
            </Button>
          )}
          {status !== "ARCHIVED" && canArchive ? (
            <Button variant="ghost" disabled={pending} onClick={() => setConfirm("ARCHIVED")}>
              Archive
            </Button>
          ) : null}
        </div>
        {!ready && status !== "PUBLISHED" ? (
          <p className="text-sm text-muted-foreground">Complete the checklist to publish.</p>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Invitation link"
        description="The general link. Each guest gets their own personal link from the Guests page."
      >
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 text-sm break-all">
            {link}
          </code>
          <Button variant="outline" onClick={copy}>
            <Copy aria-hidden /> Copy
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field
            id="customSlug"
            label="Custom link name (optional)"
            hint={`Instead of “${weddingCode}”. The code keeps working too.`}
            error={slugError}
            className="min-w-56 flex-1"
          >
            <Input
              {...fieldA11y("customSlug", slugError)}
              value={slug}
              placeholder="kasun-nethmi"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setSlug(e.target.value)}
            />
          </Field>
          <Button
            variant="outline"
            disabled={pending || slug === customSlug}
            onClick={saveSlug}
            className={slugError ? "" : "mb-7"}
          >
            Save link name
          </Button>
        </div>
      </SectionCard>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          {confirm ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{CONFIRM_TEXT[confirm].title}</AlertDialogTitle>
                <AlertDialogDescription>{CONFIRM_TEXT[confirm].body}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={pending}
                  onClick={(e) => {
                    e.preventDefault();
                    changeStatus(confirm);
                  }}
                >
                  {CONFIRM_TEXT[confirm].action}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
