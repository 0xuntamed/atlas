import {
  ErrorCode,
  spanError,
  type AtlasDTO,
  type AtlasTripDTO,
  type CityHitDTO,
  type CreateChapterInput,
  type UpdateChapterInput,
} from "@atlas/types";
import { prisma } from "../../db/prisma";
import { AppError, notFound } from "../../lib/errors";
import { TtlCache } from "../../providers/cache";
import { countryProvider } from "../../providers/countries/country.provider";
import { geocodingProvider } from "../../providers/geocoding/geocoding.provider";
import { chapterRepository } from "./chapter.repository";
import { serializeChapter } from "./chapter.serializer";

const chapterNotFound = () =>
  notFound(ErrorCode.CHAPTER_NOT_FOUND, "Chapter could not be found");

// Place names don't move; a day is plenty.
const cityCache = new TtlCache<CityHitDTO[]>(24 * 60 * 60 * 1000);

/** Where a completed trip sits on the Atlas: its places' middle, else the country's. */
async function tripAnchor(trip: {
  countryCode: string;
  days: { places: { latitude: number | null; longitude: number | null }[] }[];
}): Promise<{ latitude: number; longitude: number } | null> {
  const located = trip.days
    .flatMap((d) => d.places)
    .filter((p) => p.latitude != null && p.longitude != null);
  if (located.length > 0) {
    return {
      latitude: located.reduce((s, p) => s + p.latitude!, 0) / located.length,
      longitude: located.reduce((s, p) => s + p.longitude!, 0) / located.length,
    };
  }
  const country = await countryProvider.getByCode(trip.countryCode);
  return country?.latitude != null && country?.longitude != null
    ? { latitude: country.latitude, longitude: country.longitude }
    : null;
}

export const atlasService = {
  /** Everything the Atlas draws: the chapters plus every completed trip. */
  async view(userId: string): Promise<AtlasDTO> {
    const [chapters, trips] = await Promise.all([
      chapterRepository.listByUser(userId),
      prisma.trip.findMany({
        where: { userId, status: "COMPLETED" },
        include: {
          days: { include: { places: { select: { latitude: true, longitude: true } } } },
        },
      }),
    ]);

    const drawn: AtlasTripDTO[] = [];
    for (const t of trips) {
      const anchor = await tripAnchor(t);
      if (!anchor) continue;
      const when = t.startDate ?? t.endDate ?? t.updatedAt;
      drawn.push({
        id: t.id,
        title: t.title,
        countryCode: t.countryCode,
        year: when.getUTCFullYear(),
        month: when.getUTCMonth() + 1,
        ...anchor,
      });
    }
    drawn.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));

    return { chapters: chapters.map(serializeChapter), trips: drawn };
  },

  async create(userId: string, input: CreateChapterInput) {
    return chapterRepository.create({
      userId,
      kind: input.kind,
      place: input.place,
      countryCode: input.countryCode,
      latitude: input.latitude,
      longitude: input.longitude,
      startYear: input.startYear,
      startMonth: input.startMonth ?? null,
      endYear: input.endYear ?? null,
      endMonth: input.endYear == null ? null : (input.endMonth ?? null),
      note: input.note || null,
    });
  },

  async update(userId: string, chapterId: string, input: UpdateChapterInput) {
    const existing = await chapterRepository.findOwned(userId, chapterId);
    if (!existing) throw chapterNotFound();

    const patch = { ...input };
    // Clearing the end year clears its month too ("still here").
    if (patch.endYear === null) patch.endMonth = null;
    if (patch.note === "") patch.note = null;

    const err = spanError({ ...existing, ...patch });
    if (err) throw new AppError(400, ErrorCode.VALIDATION_ERROR, err);
    return chapterRepository.update(chapterId, patch);
  },

  async remove(userId: string, chapterId: string) {
    const existing = await chapterRepository.findOwned(userId, chapterId);
    if (!existing) throw chapterNotFound();
    await chapterRepository.delete(chapterId);
  },

  /** Keyless town and city search (Open-Meteo geocoding). */
  async searchCities(q: string): Promise<CityHitDTO[]> {
    const key = q.toLowerCase();
    const hit = cityCache.get(key);
    if (hit) return hit;
    const found = await geocodingProvider.search(q);
    cityCache.set(key, found);
    return found;
  },
};
