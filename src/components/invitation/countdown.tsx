"use client";

import { type ReactNode, useSyncExternalStore } from "react";

import { countdownState } from "@/lib/invitation/countdown";

function subscribe(onTick: () => void) {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
}
const nowSeconds = () => Math.floor(Date.now() / 1000);
// On the server (and while hydrating) there is no "now": show placeholders, never a mismatch.
const noTime = () => null;

/** Days / hours / minutes / seconds to the start; then "Today is the day!" or "Just married". */
export function Countdown({
  startAt,
  timezone,
  labels,
  today,
  married,
}: {
  startAt: string;
  timezone: string;
  labels: { days: ReactNode; hours: ReactNode; minutes: ReactNode; seconds: ReactNode };
  today: ReactNode;
  married: ReactNode;
}) {
  const now = useSyncExternalStore(subscribe, nowSeconds, noTime);
  const state =
    now === null ? null : countdownState(new Date(startAt), new Date(now * 1000), timezone);

  if (state?.kind === "today") return <p className="inv-countdown-done">{today}</p>;
  if (state?.kind === "after") return <p className="inv-countdown-done">{married}</p>;

  const units = [
    { key: "d", value: state?.days, label: labels.days },
    { key: "h", value: state?.hours, label: labels.hours },
    { key: "m", value: state?.minutes, label: labels.minutes },
    { key: "s", value: state?.seconds, label: labels.seconds },
  ];
  return (
    <div className="inv-countdown" role="timer" aria-live="off">
      {units.map((u) => (
        <div key={u.key} className="inv-countdown-unit">
          <span className="inv-countdown-value" aria-hidden={u.value === undefined}>
            {/* A new key per value replays the fade-in when the number changes. */}
            <span key={u.value ?? "x"} className="inv-digit">
              {u.value === undefined ? "–" : String(u.value).padStart(2, "0")}
            </span>
          </span>
          <span className="inv-countdown-label">{u.label}</span>
        </div>
      ))}
    </div>
  );
}
