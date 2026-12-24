/** Readable RSVP options and answers for admin screens and exports. Client-safe. */
import type { DashQuestion } from "./dashboard";

/** An option `{ key, labels }` as `{ key, label }` in the wedding's default language. */
export interface Option {
  key: string;
  label: string;
}
export interface QuestionInfo extends DashQuestion {
  label: string;
  options: Option[];
}
export interface RsvpLabels {
  meals: Option[];
  questions: QuestionInfo[];
}

/** A stored answer as text: the option label, Yes/No, or the guest's words. */
export function answerText(q: QuestionInfo, value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const text = String(value);
  if (q.type === "SINGLE_CHOICE") return q.options.find((o) => o.key === text)?.label ?? text;
  return text;
}
