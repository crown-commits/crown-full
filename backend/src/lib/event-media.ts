import type { EventImage, EventTheme } from "./types";

export const eventThemes: { id: EventTheme; label: string }[] = [
  { id: "gold", label: "Champagne gold" },
  { id: "rose", label: "Rose pink" },
  { id: "jade", label: "Jade green" },
];

export const eventCovers: EventImage[] = [
  { src: "/images/events/celebration-hero.webp", alt: "Golden fireworks over a lawn lit with festoon lights", width: 1672, height: 941 },
  { src: "/images/events/new-year-eve.jpg", alt: "A golden firework in a dark sky", width: 1800, height: 2700 },
  { src: "/images/events/sufi-night.jpg", alt: "A stage lit in warm light above a crowd", width: 2400, height: 1590 },
  { src: "/images/events/food-festival.jpg", alt: "Paratha, curry and spices", width: 2200, height: 1467 },
  { src: "/images/events/lohri.jpg", alt: "Guests around a fire at dusk", width: 2400, height: 1350 },
];

export const eventMediaPrefix = "/event-media/";
export const eventMediaKey = /^r2-[a-f0-9-]{36}\.(jpg|png|webp|avif|gif|mp4|webm)$/;

export function isEventUpload(src: string) {
  return src.startsWith(eventMediaPrefix);
}

export function istWallTime(iso: string) {
  if (!iso) return "";
  return new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16);
}

