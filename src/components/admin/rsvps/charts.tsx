"use client";

import { useEffect, useRef, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/*
 * Small hand-built charts for the RSVP dashboard: no chart library, so the admin bundle stays
 * light. Every chart names its values in text too (legend with numbers, row labels, or a table),
 * so colour never carries meaning alone. Colours come from the --viz-* variables in globals.css.
 */

const pct = (value: number, total: number) =>
  total > 0 ? `${Math.round((value / total) * 100)}%` : "0%";

// ---------------------------------------------------------------------------------------------
// Donut

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  /** A CSS colour, e.g. "var(--viz-attending)". */
  color: string;
}

const R = 64;
const STROKE = 22;
const C = 2 * Math.PI * R;
/** Surface gap between neighbouring segments, in px along the ring. */
const GAP = 2;

export function Donut({ slices, unit }: { slices: DonutSlice[]; unit: [string, string] }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const shown = slices.filter((s) => s.value > 0);
  const focus = slices.find((s) => s.key === active) ?? null;

  let offset = 0;
  const arcs = shown.map((s) => {
    const length = (s.value / total) * C;
    const gap = shown.length > 1 ? Math.min(GAP, length / 2) : 0;
    const arc = { ...s, dash: Math.max(length - gap, 0.5), offset };
    offset += length;
    return arc;
  });

  const describe = slices.map((s) => `${s.label} ${s.value}`).join(", ");
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative size-44 shrink-0">
        <svg
          viewBox="0 0 160 160"
          className="size-full -rotate-90"
          role="img"
          aria-label={`${total} ${total === 1 ? unit[0] : unit[1]}: ${describe}`}
        >
          {total === 0 ? (
            <circle
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke="var(--viz-grid)"
              strokeWidth={STROKE}
            />
          ) : (
            arcs.map((a) => (
              <circle
                key={a.key}
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke={a.color}
                strokeWidth={active === a.key ? STROKE + 4 : STROKE}
                strokeDasharray={`${a.dash} ${C - a.dash}`}
                strokeDashoffset={-a.offset}
                opacity={active && active !== a.key ? 0.45 : 1}
                className="transition-[opacity,stroke-width] duration-150 motion-reduce:transition-none"
                onPointerEnter={() => setActive(a.key)}
                onPointerLeave={() => setActive(null)}
              />
            ))
          )}
        </svg>
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          aria-hidden
        >
          <span className="text-3xl font-semibold tabular-nums">{focus ? focus.value : total}</span>
          <span className="max-w-24 text-xs leading-tight text-muted-foreground">
            {focus
              ? `${focus.label} · ${pct(focus.value, total)}`
              : total === 1
                ? unit[0]
                : unit[1]}
          </span>
        </div>
      </div>
      <ul className="grid w-full gap-1 text-sm sm:w-auto sm:min-w-52">
        {slices.map((s) => (
          <li
            key={s.key}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1",
              active === s.key && "bg-muted",
            )}
            onPointerEnter={() => setActive(s.key)}
            onPointerLeave={() => setActive(null)}
          >
            <span
              className="size-3 shrink-0 rounded-sm"
              style={{ background: s.color }}
              aria-hidden
            />
            <span className="flex-1">{s.label}</span>
            <span className="font-medium tabular-nums">{s.value}</span>
            <span className="w-10 text-right text-muted-foreground tabular-nums">
              {pct(s.value, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Horizontal bars (one series)

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** Shown beside the value, e.g. "+2 maybe". */
  note?: string;
  /** Hover / focus details. */
  detail: string;
}

export function BarList({
  rows,
  label,
  limit,
}: {
  rows: BarRow[];
  /** What the values are, for screen readers ("people attending"). */
  label: string;
  /** Show this many rows first, with a button for the rest. */
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const visible = limit && !all ? rows.slice(0, limit) : rows;
  return (
    <div className="grid gap-1.5">
      <ul className="grid gap-1.5" aria-label={label}>
        {visible.map((r) => (
          <li key={r.key}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  tabIndex={0}
                  className="grid grid-cols-[minmax(5rem,9rem)_1fr_5.5rem] items-center gap-3 rounded-md px-1 py-1 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="truncate" title={r.label}>
                    {r.label}
                  </span>
                  <span className="h-3 rounded-sm bg-[var(--viz-grid)]/50" aria-hidden>
                    <span
                      className="block h-full rounded-r-[4px] bg-[var(--viz-series)]"
                      style={{
                        width: r.value > 0 ? `max(${(r.value / max) * 100}%, 2px)` : 0,
                      }}
                    />
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="font-medium">{r.value}</span>
                    {r.note ? (
                      <span className="ml-1 text-xs text-muted-foreground">{r.note}</span>
                    ) : null}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="top">{r.detail}</TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
      {limit && rows.length > limit ? (
        <button
          type="button"
          className="justify-self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setAll((v) => !v)}
        >
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Replies over time (cumulative line)

export interface TimePoint {
  date: string; // YYYY-MM-DD
  replies: number;
  total: number;
}

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const LONG_DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const asDate = (d: string) => new Date(`${d}T00:00:00Z`);

function niceMax(value: number): number {
  if (value <= 4) return Math.max(value, 1);
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= value) return m * step;
  return value;
}

const PAD = { top: 12, right: 12, bottom: 24, left: 34 };
const HEIGHT = 200;

export function RepliesChart({ points }: { points: TimePoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  // Measured from the box; the SVG is drawn once the width is known (no overflow on first paint).
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(Math.round(w));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = points.length;
  const yMax = niceMax(points[n - 1]?.total ?? 0);
  const plotW = Math.max(width - PAD.left - PAD.right, 10);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.total)}`).join(" ");
  const ticks = [0, yMax / 2, yMax].filter((t, i, a) => Number.isInteger(t) && a.indexOf(t) === i);

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || n === 0) return;
    const rel = (clientX - rect.left - PAD.left) / plotW;
    setHover(Math.min(n - 1, Math.max(0, Math.round(rel * (n - 1)))));
  };
  const point = hover !== null ? points[hover] : undefined;
  const last = points[n - 1];

  return (
    <div className="grid gap-2">
      <div
        ref={box}
        className="relative w-full min-w-0 touch-pan-y"
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          width="100%"
          height={HEIGHT}
          viewBox={width > 0 ? `0 0 ${width} ${HEIGHT}` : undefined}
          role="img"
          aria-label={
            last
              ? `Replies over time: ${last.total} in total by ${LONG_DAY.format(asDate(last.date))}.`
              : "No replies yet."
          }
          className="block overflow-visible"
        >
          {width === 0 ? null : (
            <>
              {ticks.map((t) => (
                <g key={t}>
                  <line
                    x1={PAD.left}
                    x2={PAD.left + plotW}
                    y1={y(t)}
                    y2={y(t)}
                    stroke="var(--viz-grid)"
                    strokeWidth={1}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y(t)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="fill-muted-foreground text-[11px] tabular-nums"
                  >
                    {t}
                  </text>
                </g>
              ))}
              {n > 0 ? (
                <>
                  <text
                    x={x(0)}
                    y={HEIGHT - 6}
                    textAnchor={n > 1 ? "start" : "middle"}
                    className="fill-muted-foreground text-[11px]"
                  >
                    {DAY.format(asDate(points[0]?.date ?? ""))}
                  </text>
                  {n > 1 && last ? (
                    <text
                      x={x(n - 1)}
                      y={HEIGHT - 6}
                      textAnchor="end"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {DAY.format(asDate(last.date))}
                    </text>
                  ) : null}
                  <path
                    d={path}
                    fill="none"
                    stroke="var(--viz-series)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {n === 1 && last ? (
                    <circle cx={x(0)} cy={y(last.total)} r={4} fill="var(--viz-series)" />
                  ) : null}
                  {point && hover !== null ? (
                    <g>
                      <line
                        x1={x(hover)}
                        x2={x(hover)}
                        y1={PAD.top}
                        y2={PAD.top + plotH}
                        stroke="currentColor"
                        strokeOpacity={0.25}
                      />
                      <circle
                        cx={x(hover)}
                        cy={y(point.total)}
                        r={4}
                        fill="var(--viz-series)"
                        stroke="var(--card)"
                        strokeWidth={2}
                      />
                    </g>
                  ) : null}
                </>
              ) : null}
            </>
          )}
        </svg>
        {point && hover !== null ? (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md"
            style={{
              left: Math.min(Math.max(x(hover) - 80, 0), Math.max(width - 170, 0)),
            }}
          >
            <p className="font-medium">{LONG_DAY.format(asDate(point.date))}</p>
            <p>
              {point.replies} {point.replies === 1 ? "reply" : "replies"} · {point.total} in total
            </p>
          </div>
        ) : null}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-md border">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-muted">
              <tr>
                <th scope="col" className="px-3 py-1.5 font-medium">
                  Day
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  Replies
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {points
                .filter((p) => p.replies > 0)
                .map((p) => (
                  <tr key={p.date} className="border-t">
                    <td className="px-3 py-1.5">{LONG_DAY.format(asDate(p.date))}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.replies}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.total}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
