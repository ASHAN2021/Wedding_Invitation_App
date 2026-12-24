/**
 * Typed result for every server action / API response (Section 10):
 * `{ ok: true, data } | { ok: false, error }`. The UI shows `error` in a toast.
 */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function ok(): ActionResult<undefined>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(error: string, fieldErrors?: Record<string, string[]>): ActionResult<never> {
  return fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };
}

/** Thrown inside actions when access is denied; converted to a failed result by `runAction`. */
export class ActionError extends Error {}
