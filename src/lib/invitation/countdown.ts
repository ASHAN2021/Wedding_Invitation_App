import { utcToZonedParts } from "@/lib/time";

export type CountdownState =
  | { kind: "before"; days: number; hours: number; minutes: number; seconds: number }
  /** From the start time until midnight of the wedding day (in the wedding's zone). */
  | { kind: "today" }
  | { kind: "after" };

/** Pure countdown maths (Section 7.1 item 6). */
export function countdownState(start: Date, now: Date, timeZone: string): CountdownState {
  const diff = Math.floor((start.getTime() - now.getTime()) / 1000);
  if (diff > 0) {
    return {
      kind: "before",
      days: Math.floor(diff / 86_400),
      hours: Math.floor((diff % 86_400) / 3600),
      minutes: Math.floor((diff % 3600) / 60),
      seconds: diff % 60,
    };
  }
  const sameDay = utcToZonedParts(now, timeZone).date === utcToZonedParts(start, timeZone).date;
  return sameDay ? { kind: "today" } : { kind: "after" };
}
