import { z } from "zod";
import { countryCodeSchema, latitudeSchema, longitudeSchema } from "./common";

/**
 * Your Atlas — a map of a life. A chapter is a stretch of time tied to a place:
 * where you were born, made a home, studied, worked, or where your people live.
 * Dates are a month and a year (the month is optional); a chapter with no end
 * is still going.
 */

export const chapterKinds = ["BORN", "HOME", "STUDY", "WORK", "PEOPLE"] as const;
export type ChapterKind = (typeof chapterKinds)[number];
export const chapterKindSchema = z.enum(chapterKinds);

/** Kinds that mean you lived there (People is where someone else lives). */
export const RESIDENCE_KINDS: readonly ChapterKind[] = ["BORN", "HOME", "STUDY", "WORK"];

const yearSchema = z.number().int().min(1900, "Year must be 1900 or later").max(2100);
const monthSchema = z.number().int().min(1).max(12);

interface Span {
  startYear: number;
  startMonth?: number | null;
  endYear?: number | null;
  endMonth?: number | null;
}

/** First and last month of a span as a month index (year * 12 + month - 1). */
export function spanMonths(s: Span, now: Date = new Date()): [number, number] {
  const start = s.startYear * 12 + (s.startMonth ?? 1) - 1;
  const end =
    s.endYear == null
      ? now.getUTCFullYear() * 12 + now.getUTCMonth()
      : s.endYear * 12 + (s.endMonth ?? 12) - 1;
  return [start, end];
}

/** Why a span is invalid, or null when it's fine. */
export function spanError(s: Span): string | null {
  if (s.endMonth != null && s.endYear == null) return "An end month needs an end year";
  if (s.endYear == null) return null;
  const start = s.startYear * 12 + (s.startMonth ?? 1) - 1;
  const end = s.endYear * 12 + (s.endMonth ?? 12) - 1;
  return end < start ? "A chapter can't end before it starts" : null;
}

const chapterFields = {
  kind: chapterKindSchema,
  /** The town or city, as the search returned it. */
  place: z.string().trim().min(1, "Choose a place").max(120),
  countryCode: countryCodeSchema,
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  startYear: yearSchema,
  startMonth: monthSchema.nullable().optional(),
  endYear: yearSchema.nullable().optional(),
  endMonth: monthSchema.nullable().optional(),
  /** For People, who lives there ("My sister"); otherwise a line to remember. */
  note: z.string().trim().max(280).nullable().optional(),
};

export const createChapterSchema = z
  .object(chapterFields)
  .superRefine((v, ctx) => {
    const err = spanError(v);
    if (err) ctx.addIssue({ code: "custom", message: err, path: ["endYear"] });
  });

/** Partial; the service checks the merged span against the stored chapter. */
export const updateChapterSchema = z.object(chapterFields).partial();

export type CreateChapterInput = z.infer<typeof createChapterSchema>;
export type UpdateChapterInput = z.infer<typeof updateChapterSchema>;

export interface ChapterDTO {
  id: string;
  kind: ChapterKind;
  place: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  startYear: number;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  note: string | null;
}

/** A completed trip as the Atlas draws it: one destination, one date. */
export interface AtlasTripDTO {
  id: string;
  title: string;
  countryCode: string;
  year: number;
  month: number;
  /** The middle of its located places, or the country's centre. */
  latitude: number;
  longitude: number;
}

export interface AtlasDTO {
  chapters: ChapterDTO[];
  trips: AtlasTripDTO[];
}

/** One result from the keyless city search. */
export interface CityHitDTO {
  name: string;
  /** State, province or region, when there is one. */
  region: string | null;
  countryCode: string;
  country: string;
  latitude: number;
  longitude: number;
}
