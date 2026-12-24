/** Event timeline icons (Section 6.3 c). The guest page draws matching SVGs in Phase 4. */
export const EVENT_ICONS = [
  "rings",
  "poruwa",
  "registration",
  "reception",
  "dinner",
  "music",
  "camera",
  "car",
] as const;

export type EventIcon = (typeof EVENT_ICONS)[number];

export const EVENT_ICON_LABEL: Record<EventIcon, string> = {
  rings: "Rings",
  poruwa: "Poruwa",
  registration: "Registration",
  reception: "Reception",
  dinner: "Dinner",
  music: "Music",
  camera: "Photos",
  car: "Homecoming / car",
};
