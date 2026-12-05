import type { Chapter } from "@prisma/client";
import type { ChapterDTO } from "@atlas/types";

export function serializeChapter(c: Chapter): ChapterDTO {
  return {
    id: c.id,
    kind: c.kind,
    place: c.place,
    countryCode: c.countryCode,
    latitude: c.latitude,
    longitude: c.longitude,
    startYear: c.startYear,
    startMonth: c.startMonth,
    endYear: c.endYear,
    endMonth: c.endMonth,
    note: c.note,
  };
}
