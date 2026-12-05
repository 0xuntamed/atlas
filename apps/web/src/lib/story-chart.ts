import countriesGeo from "@/data/countries.geo.json";

/**
 * A trip's route as a flat night chart: the land around it, a graticule, and
 * the route through its places in order. Pure geometry, computed on the
 * server, so the story page and its link-preview image draw the same thing
 * without a globe or any script.
 */

type Position = [number, number]; // [lng, lat]
interface Feature {
  properties: { code: string; name: string };
  geometry:
    | { type: "Polygon"; coordinates: Position[][] }
    | { type: "MultiPolygon"; coordinates: Position[][][] };
}
const FEATURES = (countriesGeo as unknown as { features: Feature[] }).features;

export interface ChartStop {
  x: number;
  y: number;
  name: string;
}

export interface ChartGeometry {
  width: number;
  height: number;
  /** Land outlines; `home` marks the trip's own country. */
  land: { d: string; home: boolean }[];
  graticule: string[];
  route: string | null;
  stops: ChartStop[];
}

const ringsOf = (f: Feature): Position[][] =>
  f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat();

const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30];
const r1 = (n: number) => Math.round(n * 10) / 10;

export function storyChart(
  points: { lat: number; lng: number; name: string }[],
  countryCode: string,
  width: number,
  height: number,
  /** Share of the height kept clear at the bottom (for text laid over it). */
  bottomInset = 0,
): ChartGeometry {
  const home = FEATURES.find((f) => f.properties.code === countryCode);

  // 1. What to frame: the route, else the country, else most of the world.
  let lats: number[];
  let lngs: number[];
  if (points.length > 0) {
    lats = points.map((p) => p.lat);
    lngs = points.map((p) => p.lng);
  } else if (home) {
    const all = ringsOf(home).flat();
    lats = all.map((p) => p[1]);
    lngs = all.map((p) => p[0]);
  } else {
    lats = [-50, 70];
    lngs = [-170, 170];
  }
  const midLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  // Keep longitudes on the frame's side of the antimeridian.
  const unwrap = (lng: number) => lng + 360 * Math.round((midLng - lng) / 360);

  let south = Math.min(...lats);
  let north = Math.max(...lats);
  let west = Math.min(...lngs.map(unwrap));
  let east = Math.max(...lngs.map(unwrap));
  const midLat = (south + north) / 2;
  const kx = Math.max(Math.cos((midLat * Math.PI) / 180), 0.2);

  // 2. A minimum size (a one-city trip still shows its coast), padding, then
  //    stretch to the canvas's shape so land runs to the edges.
  const minSpan = 1.2;
  let spanY = Math.max(north - south, minSpan);
  let spanX = Math.max((east - west) * kx, minSpan);
  spanY *= 1.35;
  spanX *= 1.35;
  const aspect = width / (height * (1 - bottomInset));
  if (spanX / spanY < aspect) spanX = spanY * aspect;
  else spanY = spanX / aspect;
  const cy = (south + north) / 2;
  const cx = ((west + east) / 2) * kx;
  // The frame sits in the top part; the inset extends the map below it.
  north = cy + spanY / 2;
  south = north - spanY / (1 - bottomInset);
  west = (cx - spanX / 2) / kx;
  east = (cx + spanX / 2) / kx;

  const sx = width / spanX;
  const px = (lng: number) => r1((unwrap(lng) * kx - (cx - spanX / 2)) * sx);
  const py = (lat: number) => r1((north - lat) * sx);

  // 3. Land: every country whose outline reaches into the frame.
  const land: ChartGeometry["land"] = [];
  for (const f of FEATURES) {
    for (const ring of ringsOf(f)) {
      let inside = false;
      for (const [lng, lat] of ring) {
        const u = unwrap(lng);
        if (lat >= south - 2 && lat <= north + 2 && u >= west - 2 && u <= east + 2) {
          inside = true;
          break;
        }
      }
      if (!inside) continue;
      const d = ring.map(([lng, lat], i) => `${i ? "L" : "M"}${px(lng)} ${py(lat)}`).join("") + "Z";
      land.push({ d, home: f === home });
    }
  }

  // 4. A graticule at a round step, four to eight lines across.
  const step = NICE.find((s) => spanY / s <= 6) ?? 30;
  const graticule: string[] = [];
  for (let lat = Math.ceil(south / step) * step; lat <= north; lat += step) {
    graticule.push(`M0 ${py(lat)}H${width}`);
  }
  for (let lng = Math.ceil(west / step) * step; lng <= east; lng += step) {
    graticule.push(`M${px(lng)} 0V${height}`);
  }

  const stops = points.map((p) => ({ x: px(p.lng), y: py(p.lat), name: p.name }));
  const route =
    stops.length > 1 ? stops.map((s, i) => `${i ? "L" : "M"}${s.x} ${s.y}`).join("") : null;

  return { width, height, land, graticule, route, stops };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The same chart as standalone SVG markup (for the link-preview image). */
export function storyChartSvg(g: ChartGeometry, scale = 1): string {
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}">`,
    `<rect width="100%" height="100%" fill="#081521"/>`,
    ...g.graticule.map((d) => `<path d="${d}" stroke="#5fb0c4" stroke-opacity="0.14" stroke-width="${scale}"/>`),
    ...g.land.map(
      (l) =>
        `<path d="${l.d}" fill="${l.home ? "#173d50" : "#0f2433"}" stroke="#5fb0c4" stroke-opacity="${l.home ? 0.55 : 0.25}" stroke-width="${scale}" stroke-linejoin="round"/>`,
    ),
  ];
  if (g.route) {
    parts.push(
      `<path d="${g.route}" fill="none" stroke="#ff5a8a" stroke-width="${3 * scale}" stroke-linejoin="round" stroke-linecap="round"/>`,
    );
  }
  g.stops.forEach((s, i) =>
    parts.push(
      `<circle cx="${s.x}" cy="${s.y}" r="${(i ? 4 : 7) * scale}" fill="${i ? "#f6f3ec" : "#d8b25a"}" stroke="#081521" stroke-width="${2 * scale}"><title>${esc(s.name)}</title></circle>`,
    ),
  );
  parts.push("</svg>");
  return parts.join("");
}
