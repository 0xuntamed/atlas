import { randomBytes } from "node:crypto";
import {
  ErrorCode,
  type StoryDTO,
  type TripStoryStateDTO,
} from "@atlas/types";
import { prisma } from "../../db/prisma";
import { AppError, notFound } from "../../lib/errors";
import { haversineKm } from "../../lib/geo-distance";
import { countryProvider } from "../../providers/countries/country.provider";
import { tripRepository } from "../trips/trip.repository";

const tripNotFound = () => notFound(ErrorCode.TRIP_NOT_FOUND, "Trip could not be found");
const storyNotFound = () => notFound(ErrorCode.STORY_NOT_FOUND, "There's no story at this link");

/** "Ten days around Iceland" → "ten-days-around-iceland". */
function slugify(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "");
  return base || "trip";
}

/** Eight base-36 characters: unguessable enough that links can't be walked. */
function suffix(): string {
  const n = randomBytes(6).readUIntBE(0, 6);
  return n.toString(36).padStart(8, "0").slice(-8);
}

const stateOf = (t: {
  storySlug: string | null;
  storyPublishedAt: Date | null;
  storyByline: string | null;
}): TripStoryStateDTO | null =>
  t.storySlug && t.storyPublishedAt
    ? { slug: t.storySlug, publishedAt: t.storyPublishedAt.toISOString(), byline: t.storyByline }
    : null;

export const storyService = {
  /**
   * Shares a completed trip. Publishing an already-shared trip keeps its link
   * (and updates the byline if one is given).
   */
  async publish(userId: string, tripId: string, byline?: string | null) {
    const trip = await tripRepository.findOwned(userId, tripId);
    if (!trip) throw tripNotFound();
    if (trip.status !== "COMPLETED") {
      throw new AppError(
        409,
        ErrorCode.TRIP_NOT_COMPLETED,
        "Only a completed trip can be shared as a story",
      );
    }

    const live = stateOf(trip);
    if (live) {
      if (byline === undefined) return live;
      const updated = await tripRepository.update(tripId, { storyByline: byline });
      return stateOf(updated)!;
    }

    const updated = await tripRepository.update(tripId, {
      storySlug: `${slugify(trip.title)}-${suffix()}`,
      storyPublishedAt: new Date(),
      storyByline: byline ?? null,
    });
    return stateOf(updated)!;
  },

  async setByline(userId: string, tripId: string, byline: string | null) {
    const trip = await tripRepository.findOwned(userId, tripId);
    if (!trip) throw tripNotFound();
    if (!stateOf(trip)) throw storyNotFound();
    const updated = await tripRepository.update(tripId, { storyByline: byline });
    return stateOf(updated)!;
  },

  /** Takes the story down; its link stops working and is never reused. */
  async unpublish(userId: string, tripId: string) {
    const trip = await tripRepository.findOwned(userId, tripId);
    if (!trip) throw tripNotFound();
    await tripRepository.update(tripId, {
      storySlug: null,
      storyPublishedAt: null,
      storyByline: null,
    });
  },

  /**
   * The public copy. Built field by field so nothing private (ids, owner,
   * notes, spending) can slip in by accident.
   */
  async read(slug: string): Promise<StoryDTO> {
    const trip = await prisma.trip.findFirst({
      where: { storySlug: slug, storyPublishedAt: { not: null }, status: "COMPLETED" },
      include: {
        days: {
          orderBy: { position: "asc" },
          include: { places: { orderBy: { position: "asc" } } },
        },
      },
    });
    if (!trip) throw storyNotFound();

    const located = trip.days
      .flatMap((d) => d.places)
      .filter((p) => p.latitude != null && p.longitude != null);
    let distanceKm = 0;
    for (let i = 1; i < located.length; i++) {
      const a = located[i - 1]!;
      const b = located[i]!;
      distanceKm += haversineKm(a.latitude!, a.longitude!, b.latitude!, b.longitude!);
    }

    return {
      slug,
      title: trip.title,
      countryCode: trip.countryCode,
      countryName: (await countryProvider.getByCode(trip.countryCode))?.name ?? trip.countryCode,
      startDate: trip.startDate?.toISOString() ?? null,
      endDate: trip.endDate?.toISOString() ?? null,
      publishedAt: trip.storyPublishedAt!.toISOString(),
      byline: trip.storyByline,
      days: trip.days.map((d) => ({
        title: d.title,
        date: d.date?.toISOString() ?? null,
        places: d.places.map((p) => ({
          name: p.name,
          latitude: p.latitude,
          longitude: p.longitude,
        })),
      })),
      distanceKm: Math.round(distanceKm),
    };
  },
};
