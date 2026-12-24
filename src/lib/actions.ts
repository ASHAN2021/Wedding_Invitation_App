import "server-only";

import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";

import { ActionError, type ActionResult, fail } from "@/lib/result";

/**
 * Wraps a server action body: converts ActionError to `{ ok: false }`, hides unexpected errors
 * behind a generic message (logged on the server), and lets Next.js redirects through.
 */
export async function runAction<T>(body: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error); // let redirect()/notFound() through
    if (error instanceof ActionError) return fail(error.message);
    console.error("Server action failed", error);
    return fail("Something went wrong. Please try again.");
  }
}

/** Parse input with a Zod schema, or throw a field-error result. */
export function parseInput<S extends z.ZodType>(
  schema: S,
  input: unknown,
): { ok: true; data: z.infer<S> } | { ok: false; result: ActionResult<never> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  const first = parsed.error.issues[0]?.message ?? "Invalid input";
  return { ok: false, result: fail(first, fieldErrors) };
}
