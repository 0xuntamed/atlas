import { fetchJson } from "../http";

/**
 * Open-Meteo geocoding adapter (https://open-meteo.com/en/docs/geocoding-api).
 * Keyless. Resolves a place name, optionally within one country, to a
 * coordinate.
 */

const BASE = "https://geocoding-api.open-meteo.com/v1/search";

interface RawSearch {
  results?: {
    name: string;
    latitude: number;
    longitude: number;
    country_code?: string;
  }[];
}

export interface GeocodedPlace {
  name: string;
  latitude: number;
  longitude: number;
}

export const geocodingProvider = {
  name: "open-meteo-geocoding",

  async first(
    name: string,
    countryCode?: string,
    timeoutMs = 3000,
  ): Promise<GeocodedPlace | null> {
    const url =
      `${BASE}?name=${encodeURIComponent(name)}&count=1&language=en&format=json` +
      (countryCode ? `&countryCode=${encodeURIComponent(countryCode)}` : "");
    const raw = await fetchJson<RawSearch>(url, { timeoutMs });
    const hit = raw?.results?.[0];
    return hit
      ? { name: hit.name, latitude: hit.latitude, longitude: hit.longitude }
      : null;
  },
};
