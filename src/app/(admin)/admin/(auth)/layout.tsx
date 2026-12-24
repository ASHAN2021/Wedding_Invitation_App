import { Heart } from "lucide-react";

/** Centered card layout for sign-in pages (no sidebar, no session needed). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-6">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Heart className="size-4" aria-hidden />
        </span>
        Wedding Invitations
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
