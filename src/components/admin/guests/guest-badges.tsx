import { Badge } from "@/components/ui/badge";
import type { InviteStatus, RsvpStatus } from "@/generated/prisma/enums";
import { INVITE_STATUS_LABEL, RSVP_STATUS_LABEL } from "@/lib/guests/labels";
import { cn } from "@/lib/utils";

// Section 11.2: consistent status colours.
const RSVP_STYLE: Record<RsvpStatus, string> = {
  ATTENDING: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200",
  NOT_ATTENDING: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200",
  MAYBE: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
  NO_REPLY: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200",
};
const INVITE_STYLE: Record<InviteStatus, string> = {
  NOT_SENT: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200",
  SENT: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200",
  OPENED: "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200",
};

export function RsvpBadge({ status }: { status: RsvpStatus }) {
  return (
    <Badge variant="secondary" className={cn("border-0", RSVP_STYLE[status])}>
      {RSVP_STATUS_LABEL[status]}
    </Badge>
  );
}

export function InviteBadge({ status }: { status: InviteStatus }) {
  return (
    <Badge variant="secondary" className={cn("border-0", INVITE_STYLE[status])}>
      {INVITE_STATUS_LABEL[status]}
    </Badge>
  );
}
