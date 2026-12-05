import { RESIDENCE_KINDS, spanMonths, type ChapterKind } from "@atlas/types";

interface LifeChapter {
  kind: ChapterKind;
  countryCode: string;
  startYear: number;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
}

/**
 * The two life figures on the Profile. "Called home" counts every country
 * lived in. "Abroad" is time lived outside the country of the earliest Born
 * chapter; overlapping chapters (studying while living somewhere) count once,
 * and nothing after this month counts.
 */
export function lifeStats(
  chapters: LifeChapter[],
  now: Date = new Date(),
): { countriesCalledHome: number; yearsAbroad: number | null } {
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
  // Places lived in, so far: a move that hasn't happened yet doesn't count.
  const lived = chapters.filter(
    (c) => RESIDENCE_KINDS.includes(c.kind) && spanMonths(c, now)[0] <= thisMonth,
  );
  const countriesCalledHome = new Set(lived.map((c) => c.countryCode)).size;

  const born = chapters
    .filter((c) => c.kind === "BORN")
    .sort((a, b) => spanMonths(a, now)[0] - spanMonths(b, now)[0])[0];
  if (!born) return { countriesCalledHome, yearsAbroad: null };

  const spans = lived
    .filter((c) => c.countryCode !== born.countryCode)
    .map((c) => spanMonths(c, now))
    .map(([s, e]) => [s, Math.min(e, thisMonth)] as const)
    .filter(([s, e]) => s <= e)
    .sort((a, b) => a[0] - b[0]);

  let months = 0;
  let cur: [number, number] | null = null;
  for (const [s, e] of spans) {
    if (cur && s <= cur[1] + 1) {
      cur[1] = Math.max(cur[1], e);
    } else {
      if (cur) months += cur[1] - cur[0] + 1;
      cur = [s, e];
    }
  }
  if (cur) months += cur[1] - cur[0] + 1;

  return { countriesCalledHome, yearsAbroad: Math.round((months / 12) * 10) / 10 };
}
