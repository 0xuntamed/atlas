import { cache } from "react";
import type { StoryDTO } from "@atlas/types";

/**
 * Server-side reading of public stories. Never cached: a story its owner takes
 * down has to vanish on the next request.
 */

const API =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** The story at a link, or null when there isn't one (or it was taken down). */
export const getStory = cache(async (slug: string): Promise<StoryDTO | null> => {
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  const res = await fetch(`${API}/api/stories/${slug}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`The story service answered ${res.status}`);
  return ((await res.json()) as { data: StoryDTO }).data;
});

const monthYear = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** The facts a story's header, preview and metadata all share. */
export function storyFacts(story: StoryDTO) {
  const places = story.days.flatMap((d) => d.places);
  const located = places
    .filter((p) => p.latitude != null && p.longitude != null)
    .map((p) => ({ lat: p.latitude!, lng: p.longitude!, name: p.name }));
  const when = story.startDate ?? story.endDate;
  const days =
    story.days.length ||
    (story.startDate && story.endDate
      ? Math.round((Date.parse(story.endDate) - Date.parse(story.startDate)) / 86_400_000) + 1
      : 0);
  const line = [
    when && monthYear(when),
    days > 0 && `${days} ${days === 1 ? "day" : "days"}`,
    places.length > 0 && `${places.length} ${places.length === 1 ? "place" : "places"}`,
    story.distanceKm > 0 && `${story.distanceKm.toLocaleString("en-GB")} km`,
  ]
    .filter(Boolean)
    .join(" · ");
  return { places, located, days, line, stampDate: monthYear(story.endDate ?? when ?? story.publishedAt) };
}
