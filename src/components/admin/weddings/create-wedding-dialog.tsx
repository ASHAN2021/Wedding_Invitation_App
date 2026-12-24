"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type CreateWeddingInput, createWeddingSchema } from "@/lib/validation/wedding";
import { createWedding } from "@/lib/weddings/actions";

/** "New wedding" button + dialog. Also opens itself for /admin?new=1 (sidebar shortcut). */
export function CreateWeddingDialog() {
  return (
    <Suspense fallback={<TriggerButton />}>
      <CreateWeddingDialogInner />
    </Suspense>
  );
}

function TriggerButton(props: React.ComponentProps<typeof Button>) {
  return (
    <Button {...props}>
      <Plus aria-hidden /> New wedding
    </Button>
  );
}

function CreateWeddingDialogInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(params.get("new") === "1");
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateWeddingInput>({
    resolver: zodResolver(createWeddingSchema),
    defaultValues: { groomName: "", brideName: "", date: "", time: "10:00" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await createWedding(values);
      if (!result.ok) return void toast.error(result.error);
      toast.success("Wedding created. Fill in the details in Wedding Setup.");
      setOpen(false);
      form.reset();
      router.push(`/admin/weddings/${result.data.id}`);
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && params.get("new")) router.replace("/admin");
      }}
    >
      <DialogTrigger asChild>
        <TriggerButton />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New wedding</DialogTitle>
          <DialogDescription>
            The couple&apos;s names and the date are enough to start. Time is Sri Lanka time.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate id="create-wedding">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="groomName" label="Groom's name" error={errors.groomName?.message}>
              <Input
                {...fieldA11y("groomName", errors.groomName?.message)}
                placeholder="Kasun"
                {...form.register("groomName")}
              />
            </Field>
            <Field id="brideName" label="Bride's name" error={errors.brideName?.message}>
              <Input
                {...fieldA11y("brideName", errors.brideName?.message)}
                placeholder="Nethmi"
                {...form.register("brideName")}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="date" label="Wedding date" error={errors.date?.message}>
              <Input
                {...fieldA11y("date", errors.date?.message)}
                type="date"
                {...form.register("date")}
              />
            </Field>
            <Field id="time" label="Start time" error={errors.time?.message}>
              <Input
                {...fieldA11y("time", errors.time?.message)}
                type="time"
                {...form.register("time")}
              />
            </Field>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-wedding" disabled={pending}>
            {pending ? "Creating…" : "Create wedding"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
