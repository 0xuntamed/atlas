import { z } from "zod";

/**
 * Stories: a completed trip shared as a public, read-only page. The public
 * copy is trimmed on the server: no ids, no owner details, no notes, and never
 * any spending. The owner's name appears only as the byline they choose.
 */

const bylineSchema = z
  .string()
  .trim()
  .max(60, "Keep the name under 60 characters")
  .transform((s) => s || null)
  .nullable();

export const publishStorySchema = z.object({ byline: bylineSchema.optional() });
export const updateStorySchema = z.object({ byline: bylineSchema });
export type PublishStoryInput = z.input<typeof publishStorySchema>;

export interface StoryPlaceDTO {
  name: string;
  latitude: number | null;
  longitude: number | null;
}

export interface StoryDayDTO {
  title: string | null;
  date: string | null;
  places: StoryPlaceDTO[];
}

export interface StoryDTO {
  slug: string;
  title: string;
  countryCode: string;
  countryName: string;
  startDate: string | null;
  endDate: string | null;
  publishedAt: string;
  byline: string | null;
  days: StoryDayDTO[];
  /** Route length through the located places, in order, km (rounded). */
  distanceKm: number;
}
