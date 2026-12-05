"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import countriesGeo from "@/data/countries.geo.json";

type Ring = [number, number][];
interface CountryFeature {
  type: "Feature";
  properties: { code: string; name: string };
  geometry:
    | { type: "Polygon"; coordinates: Ring[] }
    | { type: "MultiPolygon"; coordinates: Ring[][] };
}
const FEATURES = (countriesGeo as unknown as { features: CountryFeature[] })
  .features;

/** Rough centre of a country: the mean of its largest ring's vertices. */
function centreOf(f: CountryFeature): { lat: number; lng: number } {
  const rings =
    f.geometry.type === "Polygon"
      ? [f.geometry.coordinates[0]!]
      : f.geometry.coordinates.map((p) => p[0]!);
  const ring = rings.reduce((a, b) => (b.length > a.length ? b : a));
  const sum = ring.reduce((acc, [lng, lat]) => [acc[0] + lng, acc[1] + lat], [0, 0]);
  return { lng: sum[0] / ring.length, lat: sum[1] / ring.length };
}
const CENTRES = new Map(FEATURES.map((f) => [f.properties.code, centreOf(f)]));

const COLOR = {
  neutral: "#2f2e2b",
  hover: "#4a463f",
  miss: "#ff5a8a",
  pick: "#d8b25a",
  solved: "#34d399",
  revealed: "#f6f3ec",
};

export interface LogGlobeProps {
  misses: string[];
  /** The country currently picked or highlighted, before it's plotted. */
  pick: string | null;
  answer: { code: string; solved: boolean; lat: number; lng: number } | null;
  onPick: (code: string) => void;
}

/**
 * The Log's globe: click a country to pick it. Misses glow signal pink, the
 * current pick is brass and raised, and when the puzzle ends the answer lights
 * up (green if you found it). The globe turns to whatever is picked.
 */
export default function LogGlobe({ misses, pick, answer, onPick }: LogGlobeProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const missSet = useMemo(() => new Set(misses), [misses]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const g = globeRef.current;
    if (!g || size.width === 0) return;
    g.pointOfView({ lat: 15, lng: 10, altitude: 2.3 }, 0);
    g.controls().enableZoom = true;
  }, [size.width]);

  // Turn to the pick, or to the answer once the puzzle is over.
  const focus = answer?.code ?? pick;
  useEffect(() => {
    const g = globeRef.current;
    if (!g || !focus) return;
    const c =
      answer && answer.code === focus
        ? { lat: answer.lat, lng: answer.lng }
        : CENTRES.get(focus);
    if (c) g.pointOfView({ ...c, altitude: 1.9 }, reduced ? 0 : 900);
  }, [focus, answer, reduced]);

  const capColor = (feat: object) => {
    const code = (feat as CountryFeature).properties.code;
    if (answer?.code === code) return answer.solved ? COLOR.solved : COLOR.revealed;
    if (missSet.has(code)) return COLOR.miss;
    if (pick === code) return COLOR.pick;
    if (hovered === code) return COLOR.hover;
    return COLOR.neutral;
  };

  const altitude = (feat: object) => {
    const code = (feat as CountryFeature).properties.code;
    if (answer?.code === code || pick === code) return 0.06;
    if (hovered === code) return 0.03;
    return 0.012;
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      {size.width > 0 && (
        <Globe
          ref={globeRef}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          showGlobe
          showAtmosphere
          atmosphereColor="#8ab4c8"
          atmosphereAltitude={0.16}
          globeImageUrl={null as unknown as undefined}
          polygonsData={FEATURES}
          polygonAltitude={altitude}
          polygonCapColor={capColor}
          polygonSideColor={() => "rgba(0,0,0,0.15)"}
          polygonStrokeColor={() => "#111"}
          polygonLabel={(f) =>
            `<div style="font:600 12px sans-serif;color:#111;background:#f6f3ec;padding:3px 8px;border-radius:6px">${(f as CountryFeature).properties.name}</div>`
          }
          onPolygonHover={(f) =>
            setHovered(f ? (f as CountryFeature).properties.code : null)
          }
          onPolygonClick={(f) => {
            if (answer) return;
            onPick((f as CountryFeature).properties.code);
          }}
          polygonsTransitionDuration={reduced ? 0 : 200}
        />
      )}
    </div>
  );
}
