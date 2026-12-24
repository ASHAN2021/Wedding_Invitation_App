import type { EventIcon } from "@/lib/events";

/** Line drawings for timeline events on the guest page (original artwork). */
const PATHS: Record<EventIcon, string> = {
  rings:
    "M9.5 9.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM14.5 4.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2.5l1 1.5h-2z",
  poruwa:
    "M4 20h16M6 20v-6h12v6M5 14l7-4 7 4M8 10V7M16 10V7M12 10V4M10.5 5.5 12 4l1.5 1.5M6.5 7h3M14.5 7h3",
  registration: "M6 3h9l3 3v15H6zM15 3v3h3M9 11h6M9 14h6M9 17h3M14 19l4-4",
  reception: "M8 3h8l-1 7a3 3 0 0 1-6 0zM12 13v6M9 21h6M9.4 6.5h5.2",
  dinner: "M5 3v7a2 2 0 0 0 4 0V3M7 10v11M16 21V3c2.5 1.5 3.5 4 3.5 8H16",
  music: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-2.5-2.5H9ZM19 16a2.5 2.5 0 1 1-2.5-2.5H19Z",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 10.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  car: "M3 16v-3l2-5h14l2 5v3H3zM5 13h14M7 16v2M17 16v2M7.5 13.5h.01M16.5 13.5h.01",
};

export function EventGlyph({ icon }: { icon: EventIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[icon]} />
    </svg>
  );
}
