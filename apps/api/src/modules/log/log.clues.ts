import type { LogClueDTO, LogClueKind } from "@atlas/types";
import worldCountries from "world-countries";
import { TtlCache } from "../../providers/cache";
import { geocodingProvider } from "../../providers/geocoding/geocoding.provider";
import { weatherService } from "../weather/weather.service";

/**
 * The six clues, vague to exact. Every clue except the first is built from the
 * offline `world-countries` dataset. The first is live weather from Open-Meteo,
 * and falls back to an offline clue when the weather can't be reached, so the
 * puzzle never fails because an upstream did.
 */

type Raw = (typeof worldCountries)[number];

export const COUNTRY_BY_CODE = new Map<string, Raw>(
  worldCountries.map((c) => [c.cca2.toUpperCase(), c]),
);

const LABEL: Record<LogClueKind, string> = {
  sky: "Sky",
  shape: "Shape",
  region: "Region",
  voices: "Voices",
  coin: "Coin",
  capital: "Capital",
};
const ORDER: LogClueKind[] = [
  "sky",
  "shape",
  "region",
  "voices",
  "coin",
  "capital",
];

/** Round to two significant figures: 1,285,216 → "about 1.3 million km²". */
export function formatArea(km2: number): string {
  if (km2 <= 0) return "a tiny area";
  const step = 10 ** Math.max(0, Math.floor(Math.log10(km2)) - 1);
  const rounded = Math.round(km2 / step) * step;
  if (rounded >= 1_000_000) {
    const millions = (rounded / 1_000_000).toLocaleString("en-US", {
      maximumFractionDigits: 1,
    });
    return `about ${millions} million km²`;
  }
  return `about ${rounded.toLocaleString("en-US")} km²`;
}

function shapeClue(c: Raw): string {
  const n = c.borders?.length ?? 0;
  const area = c.area ? formatArea(c.area) : null;
  const parts =
    n === 0
      ? ["No land borders", "surrounded by sea"]
      : [
          `${n} land ${n === 1 ? "neighbour" : "neighbours"}`,
          c.landlocked ? "landlocked" : "has a coastline",
        ];
  if (area) parts.push(area);
  return parts.join(" · ");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Currency names, with the country's name and demonym blanked out. */
export function coinClue(c: Raw): string {
  const terms = new Set<string>([c.name.common]);
  const eng = c.demonyms?.eng;
  if (eng) {
    terms.add(eng.m);
    terms.add(eng.f);
  }
  // Longest first, so "Peruvian" is blanked before "Peru" can split it.
  const ordered = [...terms].sort((a, b) => b.length - a.length);
  const names = Object.values(c.currencies ?? {}).map((cur) => {
    let name = cur.name;
    for (const term of ordered) {
      if (!term) continue;
      // Blank the whole word around the match: "Afghan afghani" → "___ ___",
      // never a giveaway fragment like "___i".
      name = name.replace(
        new RegExp(`[^\\s,]*${escapeRe(term)}[^\\s,]*`, "gi"),
        "___",
      );
    }
    // Catch near-names the dataset doesn't list: "Philippine peso",
    // "Saudi riyal". Any word starting with the name's first five letters.
    const first = c.name.common.split(" ")[0]!.toLowerCase();
    if (first.length >= 5) {
      const stem = first.slice(0, 5);
      name = name
        .split(" ")
        .map((w) => (w.toLowerCase().startsWith(stem) ? "___" : w))
        .join(" ");
    }
    return name;
  });
  return names.join(", ");
}

function hemisphereClue(c: Raw): string {
  const lat = c.latlng?.[0] ?? 0;
  if (Math.abs(lat) < 1) return "Sits on the equator";
  const north = lat > 0;
  return `${north ? "Northern" : "Southern"} Hemisphere, about ${Math.round(
    Math.abs(lat),
  )}° ${north ? "north" : "south"} of the equator`;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

// Capitals don't move: cache their coordinates for a long time.
const capitalCache = new TtlCache<{ lat: number; lon: number } | null>(
  30 * 24 * 60 * 60 * 1000,
);
// One sky reading per puzzle for a few hours, so the clue is stable while
// people play. A fallback is cached briefly so a slow upstream isn't retried
// on every request.
const skyCache = new TtlCache<string>(3 * 60 * 60 * 1000);
const skyFallbackCache = new TtlCache<string>(10 * 60 * 1000);

async function capitalCoords(c: Raw): Promise<{ lat: number; lon: number } | null> {
  const key = c.cca2;
  const cached = capitalCache.get(key);
  if (cached !== undefined) return cached;
  const capital = c.capital?.[0];
  if (!capital) return null;
  const hit = await geocodingProvider.first(capital, c.cca2);
  const coords = hit ? { lat: hit.latitude, lon: hit.longitude } : null;
  capitalCache.set(key, coords);
  return coords;
}

async function skyClue(c: Raw, no: number): Promise<string> {
  const key = `${no}:${c.cca2}`;
  const cached = skyCache.get(key) ?? skyFallbackCache.get(key);
  if (cached) return cached;
  try {
    let where = "in the capital";
    let coords = await withTimeout(capitalCoords(c), 3500).catch(() => null);
    if (!coords && c.latlng) {
      coords = { lat: c.latlng[0], lon: c.latlng[1] };
      where = "near the middle of the country";
    }
    if (!coords) throw new Error("no coordinates");
    const w = await withTimeout(
      weatherService.current(coords.lat, coords.lon),
      3500,
    );
    if (w.temperatureC === null) throw new Error("no reading");
    const text = `Right now ${where}: ${Math.round(w.temperatureC)}°C, ${w.description.toLowerCase()}`;
    skyCache.set(key, text);
    return text;
  } catch {
    const text = hemisphereClue(c);
    skyFallbackCache.set(key, text);
    return text;
  }
}

function offlineClue(kind: LogClueKind, c: Raw): string {
  switch (kind) {
    case "shape":
      return shapeClue(c);
    case "region":
      return c.subregion ?? c.region ?? "Unknown";
    case "voices":
      return Object.values(c.languages ?? {}).join(", ");
    case "coin":
      return coinClue(c);
    case "capital":
      return (c.capital ?? []).join(", ");
    case "sky":
      return hemisphereClue(c);
  }
}

/** The first `count` clues for a country. */
export async function cluesFor(
  code: string,
  no: number,
  count: number,
): Promise<LogClueDTO[]> {
  const c = COUNTRY_BY_CODE.get(code);
  if (!c) throw new Error(`Unknown pool country ${code}`);
  return Promise.all(
    ORDER.slice(0, count).map(async (kind, i) => ({
      n: i + 1,
      kind,
      label: LABEL[kind],
      text: kind === "sky" ? await skyClue(c, no) : offlineClue(kind, c),
    })),
  );
}
