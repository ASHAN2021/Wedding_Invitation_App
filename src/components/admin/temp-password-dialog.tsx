"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Shows a generated password exactly once, with a copy button. */
export function TempPasswordDialog({
  password,
  email,
  onClose,
}: {
  password: string | null;
  email?: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={password !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Temporary password</DialogTitle>
          <DialogDescription>
            Send this to {email ?? "the user"} privately. It is shown only once. They can change it
            after signing in (account menu → Change password).
          </DialogDescription>
        </DialogHeader>
        <code
          className="rounded-md bg-muted p-3 text-center font-mono text-lg tracking-wide select-all"
          data-testid="temp-password"
        >
          {password}
        </code>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(password ?? "");
              toast.success("Copied");
            }}
          >
            <Copy aria-hidden /> Copy
          </Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
