"use client";

import { useEffect, useId, useRef, useState } from "react";
import { KIND, type AtlasEntry } from "@/lib/atlas";
import { Button } from "@/components/ui/primitives";

/**
 * The years of a life as a track: a band for each chapter, a tick for each
 * trip. Dragging the handle (or playing) sets the year the globe shows.
 */
export function Timeline({
  entries,
  range,
  year,
  onYear,
}: {
  entries: AtlasEntry[];
  range: [number, number];
  year: number;
  onYear: (y: number) => void;
}) {
  const id = useId();
  const [first, last] = range;
  const span = (last - first + 1) * 12;
  const pct = (m: number) => ((m - first * 12) / span) * 100;
  const cutoff = year * 12 + 11;

  // Play steps a year at a time; landing on the last year stops it.
  const [playing, setPlaying] = useState(false);
  const yearRef = useRef(year);
  yearRef.current = year;
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const next = yearRef.current + 1;
      onYear(Math.min(next, last));
      if (next >= last) setPlaying(false);
    }, 650);
    return () => clearInterval(t);
  }, [playing, last, onYear]);

  const play = () => {
    if (playing) return setPlaying(false);
    if (year >= last) onYear(first);
    setPlaying(true);
  };

  const ticks = [
    ...new Set([0, 1, 2, 3].map((i) => Math.round(first + ((last - first) * i) / 3))),
  ];

  return (
    <section aria-label="Timeline" className="space-y-1">
      <div className="flex items-end justify-between gap-4">
        <label
          htmlFor={id}
          className="font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70"
        >
          Drag the years
        </label>
        <div className="flex items-baseline gap-4">
          <Button type="button" variant="ghost" size="sm" onClick={play} aria-pressed={playing}>
            {playing ? "Stop" : "Play the years"}
          </Button>
          <output
            htmlFor={id}
            className="font-display text-3xl font-semibold tabular-nums leading-none text-ink"
          >
            {year}
          </output>
        </div>
      </div>

      <div className="relative mt-2 h-3.5 bg-ink/[0.06]" aria-hidden>
        {entries.map((e) =>
          e.kind === "TRIP" ? (
            <span
              key={e.key}
              className="absolute top-0 h-3.5 w-[3px] transition-opacity duration-300"
              style={{
                left: `${pct(e.from)}%`,
                backgroundColor: KIND.TRIP.paper,
                opacity: e.from <= cutoff ? 1 : 0.2,
              }}
            />
          ) : (
            <span
              key={e.key}
              className="absolute top-[3px] h-2 transition-opacity duration-300"
              style={{
                left: `${pct(e.from)}%`,
                width: `${Math.max(pct(e.to + 1) - pct(e.from), 0.6)}%`,
                backgroundColor: KIND[e.kind].paper,
                opacity: e.from <= cutoff ? (e.kind === "PEOPLE" ? 0.55 : 0.9) : 0.18,
              }}
            />
          ),
        )}
      </div>

      <input
        id={id}
        type="range"
        min={first}
        max={last}
        step={1}
        value={year}
        onChange={(e) => {
          setPlaying(false);
          onYear(Number(e.target.value));
        }}
        className="h-11 w-full cursor-pointer accent-[#7a5c1e]"
      />
      <div className="flex justify-between font-mono text-[0.62rem] tabular-nums text-ink/60" aria-hidden>
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </section>
  );
}
