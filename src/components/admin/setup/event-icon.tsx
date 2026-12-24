import {
  Camera,
  Car,
  Flower2,
  Gem,
  GlassWater,
  type LucideIcon,
  Music,
  PenLine,
  UtensilsCrossed,
} from "lucide-react";

import type { EventIcon } from "@/lib/events";

/** Admin-side icons for timeline events (the guest page has its own drawings). */
export const EVENT_ICON_COMPONENT: Record<EventIcon, LucideIcon> = {
  rings: Gem,
  poruwa: Flower2,
  registration: PenLine,
  reception: GlassWater,
  dinner: UtensilsCrossed,
  music: Music,
  camera: Camera,
  car: Car,
};
