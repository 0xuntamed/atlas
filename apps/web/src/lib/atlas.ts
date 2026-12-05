import {
  RESIDENCE_KINDS,
  type AtlasDTO,
  type AtlasTripDTO,
  type ChapterDTO,
  type ChapterKind,
} from "@atlas/types";

/**
 * The Atlas as drawings: lines and pins on the globe, segments on the
 * timeline, rows in the list. Everything here is derived from the API's
 * chapters and completed trips; nothing is stored.
 */

export type AtlasKind = ChapterKind | "TRIP";

/**
 * Each kind has a colour for the dark chart (lines, pins) and a darker one
 * for parchment (list dots, timeline segments).
 */
export const KIND: Record<
  AtlasKind,
  { label: string; chart: string; paper: string; hint: string }
> = {
  BORN: {
    label: "Born",
    chart: "#d8b25a",
    paper: "#a8853a",
    hint: "Where you were born and grew up",
  },
  HOME: {
    label: "Home",
    chart: "#d8b25a",
    paper: "#a8853a",
    hint: "A place you lived",
  },
  STUDY: {
    label: "Study",
    chart: "#5fb0c4",
    paper: "#3f8ea2",
    hint: "Where you studied",
  },
  WORK: {
    label: "Work",
    chart: "#ff5a8a",
    paper: "#d2406c",
    hint: "Where you worked",
  },
  PEOPLE: {
    label: "People",
    chart: "#f6f3ec",
    paper: "#8a8272",
    hint: "Where someone close to you lives",
  },
  TRIP: {
    label: "Trip",
    chart: "#34d399",
    paper: "#2f9e74",
    hint: "A completed trip",
  },
};

export const CHAPTER_KINDS: ChapterKind[] = ["BORN", "HOME", "STUDY", "WORK", "PEOPLE"];

export const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** A month as one number: year * 12 + (month - 1). */
export const monthIndex = (year: number, month: number | null = 1) =>
  year * 12 + (month ?? 1) - 1;

export const thisMonth = (now = new Date()) =>
  now.getFullYear() * 12 + now.getMonth();

const isResidence = (c: ChapterDTO) => RESIDENCE_KINDS.includes(c.kind);

let regionNames: Intl.DisplayNames | null = null;
/** "PT" → "Portugal", from the browser's own data. */
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

const when = (year: number, month: number | null) =>
  month ? `${MONTHS[month - 1]} ${year}` : String(year);

/** "Mar 1996 – Aug 2014", "2019 – now", "since 2019" (people). */
export function formatSpan(c: ChapterDTO): string {
  const start = when(c.startYear, c.startMonth);
  if (c.endYear == null) return c.kind === "PEOPLE" ? `since ${start}` : `${start} – now`;
  const end = when(c.endYear, c.endMonth);
  return start === end ? start : `${start} – ${end}`;
}

/* ── The globe ── */

export interface AtlasArc {
  id: string;
  kind: AtlasKind;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  /** Month index from which it's drawn. */
  from: number;
}

export interface AtlasPin {
  id: string;
  kind: AtlasKind;
  lat: number;
  lng: number;
  name: string;
  from: number;
  /** Chapter places carry a label; trips are dots with a tooltip. */
  labelled: boolean;
}

const near = (a: { latitude: number; longitude: number }, b: typeof a) =>
  Math.abs(a.latitude - b.latitude) < 0.3 && Math.abs(a.longitude - b.longitude) < 0.3;

/** Where you were living at a given month: the latest residence begun by then. */
function residenceAt(residences: ChapterDTO[], at: number): ChapterDTO | undefined {
  let found: ChapterDTO | undefined;
  for (const r of residences) {
    if (monthIndex(r.startYear, r.startMonth) <= at) found = r;
  }
  return found;
}

/**
 * Lines of a life: each move from the last place you lived to the next; a
 * dashed line from where you lived to each of your people; a thin line from
 * home to every completed trip.
 */
export function atlasDrawing(atlas: AtlasDTO): { arcs: AtlasArc[]; pins: AtlasPin[] } {
  const chapters = [...atlas.chapters].sort(
    (a, b) => monthIndex(a.startYear, a.startMonth) - monthIndex(b.startYear, b.startMonth),
  );
  const residences = chapters.filter(isResidence);
  const arcs: AtlasArc[] = [];
  const pins: AtlasPin[] = [];

  residences.forEach((r, i) => {
    const prev = residences[i - 1];
    if (prev && !near(prev, r)) {
      arcs.push({
        id: r.id,
        kind: r.kind,
        startLat: prev.latitude,
        startLng: prev.longitude,
        endLat: r.latitude,
        endLng: r.longitude,
        from: monthIndex(r.startYear, r.startMonth),
      });
    }
  });

  for (const p of chapters.filter((c) => c.kind === "PEOPLE")) {
    const at = monthIndex(p.startYear, p.startMonth);
    const home = residenceAt(residences, at) ?? residences[0];
    if (home && !near(home, p)) {
      arcs.push({
        id: p.id,
        kind: "PEOPLE",
        startLat: home.latitude,
        startLng: home.longitude,
        endLat: p.latitude,
        endLng: p.longitude,
        from: at,
      });
    }
  }

  for (const t of atlas.trips) {
    const at = monthIndex(t.year, t.month);
    const home = residenceAt(residences, at);
    if (home && !near(home, t)) {
      arcs.push({
        id: t.id,
        kind: "TRIP",
        startLat: home.latitude,
        startLng: home.longitude,
        endLat: t.latitude,
        endLng: t.longitude,
        from: at,
      });
    }
    pins.push({
      id: t.id,
      kind: "TRIP",
      lat: t.latitude,
      lng: t.longitude,
      name: t.title,
      from: at,
      labelled: false,
    });
  }

  // One labelled pin per place, dated from the first chapter there.
  const placed: ChapterDTO[] = [];
  for (const c of chapters) {
    if (placed.some((p) => near(p, c))) continue;
    placed.push(c);
    pins.push({
      id: c.id,
      kind: c.kind,
      lat: c.latitude,
      lng: c.longitude,
      name: c.place,
      from: monthIndex(c.startYear, c.startMonth),
      labelled: true,
    });
  }

  return { arcs, pins };
}

/* ── The timeline and the list ── */

export interface AtlasEntry {
  key: string;
  kind: AtlasKind;
  from: number;
  /** Last month, inclusive; the same as `from` for a trip. */
  to: number;
  chapter?: ChapterDTO;
  trip?: AtlasTripDTO;
}

/** Chapters and trips in one time-ordered list. */
export function atlasEntries(atlas: AtlasDTO, now = new Date()): AtlasEntry[] {
  const today = thisMonth(now);
  const entries: AtlasEntry[] = [
    ...atlas.chapters.map((c) => ({
      key: c.id,
      kind: c.kind as AtlasKind,
      from: monthIndex(c.startYear, c.startMonth),
      to: c.endYear == null ? today : monthIndex(c.endYear, c.endMonth ?? 12),
      chapter: c,
    })),
    ...atlas.trips.map((t) => {
      const at = monthIndex(t.year, t.month);
      return { key: t.id, kind: "TRIP" as AtlasKind, from: at, to: at, trip: t };
    }),
  ];
  return entries.sort((a, b) => a.from - b.from || a.to - b.to);
}

/** The timeline's first and last year. */
export function yearRange(entries: AtlasEntry[], now = new Date()): [number, number] {
  const last = now.getFullYear();
  if (entries.length === 0) return [last - 10, last];
  const first = Math.floor(Math.min(...entries.map((e) => e.from)) / 12);
  return [Math.min(first, last - 1), last];
}

/** A rough view that frames every point. */
export function lifeView(points: { lat: number; lng: number }[]) {
  if (points.length === 0) return { lat: 25, lng: 10, altitude: 2.4 };
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  const spread = Math.max(
    Math.max(...points.map((p) => p.lat)) - Math.min(...points.map((p) => p.lat)),
    Math.max(...points.map((p) => p.lng)) - Math.min(...points.map((p) => p.lng)),
  );
  return { lat, lng, altitude: Math.min(2.6, Math.max(1.1, spread / 30 + 0.9)) };
}
