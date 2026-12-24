"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { Field, fieldA11y } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset } from "@/lib/auth/actions";
import { type ForgotPasswordInput, forgotPasswordSchema } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await requestPasswordReset(values);
      if (!result.ok) return setMessage({ kind: "error", text: result.error });
      setMessage(
        result.data.emailEnabled
          ? { kind: "ok", text: "If an account exists for this email, a reset link is on its way." }
          : {
              kind: "error",
              text: "Email sending is not set up on this site. Please ask your Super Admin to reset your password.",
            },
      );
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input
          {...fieldA11y("email", errors.email?.message)}
          type="email"
          autoComplete="email"
          {...form.register("email")}
        />
      </Field>
      {message ? (
        <p
          role="status"
          className={
            message.kind === "ok"
              ? "rounded-md bg-green-50 p-3 text-sm text-green-800"
              : "rounded-md bg-amber-50 p-3 text-sm text-amber-900"
          }
        >
          {message.text}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <Link
        href="/admin/login"
        className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Back to sign in
      </Link>
    </form>
  );
}
