"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { useRouter } from "next/navigation";
import countriesGeo from "@/data/countries.geo.json";
import { STATE_COLOR } from "@/lib/globe-colors";
import type { StateMap } from "@/lib/geo";
import { KIND, type AtlasArc, type AtlasPin } from "@/lib/atlas";

interface CountryFeature {
  type: "Feature";
  properties: { code: string; name: string };
  geometry: unknown;
}
const FEATURES = (countriesGeo as { features: CountryFeature[] }).features;

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const tip = (text: string) =>
  `<div style="font:600 12px sans-serif;color:#111;background:#f6f3ec;padding:3px 8px;border-radius:6px">${text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")}</div>`;

/**
 * A place name beside its pin, at a fixed screen size so it reads at any zoom.
 * Labels on the far side of the globe fade out.
 */
function placeLabel(name: string): HTMLElement {
  const el = document.createElement("div");
  el.textContent = name;
  el.style.cssText = [
    "transform:translate(8px,-50%)",
    "pointer-events:none",
    "white-space:nowrap",
    "font:500 10px/1 var(--font-mono),ui-monospace,monospace",
    "letter-spacing:0.08em",
    "text-transform:uppercase",
    "color:#f6f3ec",
    "text-shadow:0 0 3px #081521,0 0 3px #081521,0 0 6px #081521",
    "transition:opacity 200ms",
  ].join(";");
  return el;
}

/**
 * The map of a life. Countries keep their visited/planned/wishlist colour,
 * quietly, underneath; the chapters are drawn over them as lines and named
 * pins. New lines draw themselves in as the timeline reaches them.
 */
export default function AtlasGlobe({
  states,
  arcs,
  pins,
  view,
  animate,
}: {
  states: StateMap;
  arcs: AtlasArc[];
  pins: AtlasPin[];
  /** Where to look. The globe turns to it whenever it changes. */
  view: { lat: number; lng: number; altitude: number };
  animate: boolean;
}) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { lat, lng, altitude } = view;
  useEffect(() => {
    const g = globeRef.current;
    if (!g || size.width === 0) return;
    g.pointOfView({ lat, lng, altitude }, animate ? 900 : 0);
    const controls = g.controls();
    controls.autoRotate = false;
    controls.enableZoom = true;
  }, [size.width, lat, lng, altitude, animate]);

  const capColor = useMemo(
    () => (feat: object) => {
      const state = states[(feat as CountryFeature).properties.code] ?? "neutral";
      return state === "neutral" ? STATE_COLOR.neutral : rgba(STATE_COLOR[state], 0.4);
    },
    [states],
  );

  const labelled = useMemo(() => pins.filter((p) => p.labelled), [pins]);
  const ms = animate ? 1100 : 0;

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
          polygonAltitude={0.006}
          polygonCapColor={capColor}
          polygonSideColor={() => "rgba(0,0,0,0.12)"}
          polygonStrokeColor={() => "#0b0b0b"}
          polygonLabel={(f) => tip((f as CountryFeature).properties.name)}
          onPolygonClick={(f) =>
            router.push(`/countries/${(f as CountryFeature).properties.code}`)
          }
          arcsData={arcs}
          arcStartLat="startLat"
          arcStartLng="startLng"
          arcEndLat="endLat"
          arcEndLng="endLng"
          arcColor={(a: object) => KIND[(a as AtlasArc).kind].chart}
          arcStroke={(a: object) => {
            const k = (a as AtlasArc).kind;
            return k === "TRIP" ? 0.22 : k === "PEOPLE" ? 0.35 : 0.6;
          }}
          arcDashLength={(a) => ((a as AtlasArc).kind === "PEOPLE" ? 0.04 : 1)}
          arcDashGap={(a) => ((a as AtlasArc).kind === "PEOPLE" ? 0.03 : 0)}
          arcDashAnimateTime={0}
          arcAltitudeAutoScale={0.35}
          arcsTransitionDuration={ms}
          pointsData={pins}
          pointLat="lat"
          pointLng="lng"
          pointColor={(p) => KIND[(p as AtlasPin).kind].chart}
          pointAltitude={0.012}
          pointRadius={(p) => ((p as AtlasPin).labelled ? 0.45 : 0.3)}
          pointLabel={(p) => tip((p as AtlasPin).name)}
          pointsTransitionDuration={ms}
          htmlElementsData={labelled}
          htmlLat="lat"
          htmlLng="lng"
          htmlAltitude={0.014}
          htmlElement={(p) => placeLabel((p as AtlasPin).name)}
          htmlElementVisibilityModifier={(el, visible) => {
            el.style.opacity = visible ? "1" : "0";
          }}
          htmlTransitionDuration={ms}
        />
      )}
    </div>
  );
}
