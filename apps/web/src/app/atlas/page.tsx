"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import clsx from "clsx";
import { RESIDENCE_KINDS, type ChapterDTO } from "@atlas/types";
import { useAtlas } from "@/lib/atlas-hooks";
import { useCountryStates } from "@/lib/discovery-hooks";
import { countryStatesToMap } from "@/lib/geo";
import {
  KIND,
  MONTHS,
  atlasDrawing,
  atlasEntries,
  countryName,
  formatSpan,
  lifeView,
  yearRange,
  type AtlasEntry,
  type AtlasKind,
} from "@/lib/atlas";
import { ChapterForm } from "@/components/atlas/chapter-form";
import { Timeline } from "@/components/atlas/timeline";
import { Plus } from "@/components/ui/icons";
import {
  Button,
  CornerTicks,
  Note,
  PageHeader,
  Plate,
  Section,
} from "@/components/ui/primitives";

const AtlasGlobe = dynamic(() => import("@/components/globe/atlas-globe"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center font-mono text-[0.68rem] uppercase tracking-label text-parchment/60">
      Raising the globe…
    </div>
  ),
});

const KEY: { kind: AtlasKind; label: string }[] = [
  { kind: "HOME", label: "Born · Home" },
  { kind: "STUDY", label: "Study" },
  { kind: "WORK", label: "Work" },
  { kind: "PEOPLE", label: "People" },
  { kind: "TRIP", label: "Trips" },
];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export default function AtlasPage() {
  const { data: atlas, isLoading, isError, refetch } = useAtlas();
  const { data: mapData } = useCountryStates();
  const states = useMemo(() => countryStatesToMap(mapData ?? []), [mapData]);
  const reduced = useReducedMotion() ?? false;

  const [editing, setEditing] = useState<ChapterDTO | "new" | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const entries = useMemo(() => (atlas ? atlasEntries(atlas) : []), [atlas]);
  const range = useMemo(() => yearRange(entries), [entries]);
  const year = picked == null ? range[1] : Math.min(Math.max(picked, range[0]), range[1]);
  const cutoff = year * 12 + 11;

  const drawing = useMemo(
    () => (atlas ? atlasDrawing(atlas) : { arcs: [], pins: [] }),
    [atlas],
  );
  const arcs = useMemo(() => drawing.arcs.filter((a) => a.from <= cutoff), [drawing, cutoff]);
  const pins = useMemo(() => drawing.pins.filter((p) => p.from <= cutoff), [drawing, cutoff]);
  // Frame the places of the life; trips can be anywhere.
  const view = useMemo(() => {
    const own = drawing.pins.filter((p) => p.labelled);
    return lifeView(own.length > 0 ? own : drawing.pins);
  }, [drawing]);

  const onYear = useCallback((y: number) => setPicked(y), []);

  useEffect(() => {
    if (editing && formRef.current) {
      formRef.current.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    }
  }, [editing, reduced]);

  if (isLoading) return <Note>Unrolling the atlas…</Note>;
  if (isError || !atlas)
    return (
      <Note tone="error">
        The atlas couldn&apos;t be opened.{" "}
        <button className="underline" onClick={() => refetch()}>
          Try again
        </button>
      </Note>
    );

  const chapters = atlas.chapters;
  const homes = new Set(
    chapters.filter((c) => RESIDENCE_KINDS.includes(c.kind)).map((c) => c.countryCode),
  );
  const hasBorn = chapters.some((c) => c.kind === "BORN");
  const done = () => {
    setEditing(null);
    setPicked(null);
  };

  return (
    <section className="space-y-8">
      <PageHeader
        corner="Sheet 01 · Your atlas"
        title="Your Atlas"
        marginalia={
          chapters.length + atlas.trips.length > 0
            ? [
                plural(chapters.length, "chapter"),
                homes.size > 0 && `${plural(homes.size, "country", "countries")} called home`,
                atlas.trips.length > 0 && plural(atlas.trips.length, "trip"),
              ]
                .filter(Boolean)
                .join(" · ")
            : "The places of your life, drawn on one globe"
        }
        action={
          !editing && (
            <Button variant="primary" cartouche onClick={() => setEditing("new")}>
              <Plus size={12} />
              Add chapter
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
        <Plate
          tone="chart"
          padded={false}
          className="h-[46vh] min-h-[300px] w-full overflow-hidden lg:sticky lg:top-6 lg:h-[540px]"
        >
          <AtlasGlobe states={states} arcs={arcs} pins={pins} view={view} animate={!reduced} />
          {/* The key sits on the chart where there's room; under it on phones. */}
          <dl className="pointer-events-none absolute bottom-4 left-4 hidden space-y-1 border border-graticule/25 bg-chart/75 px-3 py-2.5 sm:block">
            <CornerTicks tone="bright" />
            {KEY.map(({ kind, label }) => (
              <div
                key={kind}
                className="flex items-center gap-2.5 font-mono text-[0.62rem] uppercase tracking-label text-parchment/85"
              >
                <LineSwatch kind={kind} />
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
          <dl className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-x-4 gap-y-1 bg-chart/80 px-3 py-2 sm:hidden">
            {KEY.map(({ kind, label }) => (
              <div
                key={kind}
                className="flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-label text-parchment/85"
              >
                <LineSwatch kind={kind} />
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
        </Plate>

        <div ref={formRef} className="scroll-mt-6">
          {editing ? (
            <Plate>
              <h2 className="mb-5 font-display text-xl font-semibold tracking-[0.02em] text-ink">
                {editing === "new" ? "A new chapter" : `${KIND[editing.kind].label}: ${editing.place}`}
              </h2>
              <ChapterForm
                key={editing === "new" ? "new" : editing.id}
                chapter={editing === "new" ? undefined : editing}
                defaultKind={hasBorn ? "HOME" : "BORN"}
                onDone={done}
              />
            </Plate>
          ) : chapters.length === 0 ? (
            <Plate dashed>
              <p className="font-display text-xl font-semibold text-ink">Start where you were born</p>
              <p className="mt-2 text-sm text-ink/70">
                Then add the places you&apos;ve lived, studied and worked, and where your
                people are. Each move draws a line across the globe.
                {atlas.trips.length > 0
                  ? " Your completed trips are already here and will join the lines."
                  : " Completed trips join on their own."}
              </p>
              <Button variant="primary" cartouche className="mt-5" onClick={() => setEditing("new")}>
                Add the first chapter
              </Button>
              {atlas.trips.length > 0 && <EntryList entries={entries} cutoff={cutoff} onEdit={setEditing} />}
            </Plate>
          ) : (
            <Section heading="Chapters" aside={`${entries.length}`}>
              {!hasBorn && (
                <Note>
                  Add where you were born to measure your years abroad.{" "}
                  <button className="underline hover:text-brass-ink" onClick={() => setEditing("new")}>
                    Add it
                  </button>
                </Note>
              )}
              <EntryList entries={entries} cutoff={cutoff} onEdit={setEditing} />
            </Section>
          )}
        </div>
      </div>

      {entries.length > 0 && (
        <Timeline entries={entries} range={range} year={year} onYear={onYear} />
      )}
    </section>
  );
}

function LineSwatch({ kind }: { kind: AtlasKind }) {
  return (
    <span
      aria-hidden
      className={clsx("inline-block w-4", kind === "PEOPLE" ? "border-t border-dashed" : "border-t-2")}
      style={{ borderColor: KIND[kind].chart }}
    />
  );
}

function EntryList({
  entries,
  cutoff,
  onEdit,
}: {
  entries: AtlasEntry[];
  cutoff: number;
  onEdit: (c: ChapterDTO) => void;
}) {
  return (
    <ol className="mt-2 divide-y divide-ink/10 border-t border-ink/15">
      {entries.map((e) => {
        const row =
          "grid w-full grid-cols-[0.6rem_minmax(0,1fr)_auto] items-baseline gap-3 py-3 text-left transition hover:text-brass-ink";
        const dot = (
          <span
            aria-hidden
            className="h-2 w-2 translate-y-[-1px] rounded-full"
            style={{ backgroundColor: KIND[e.kind].paper }}
          />
        );
        const kind = (
          <span className="mr-2 font-mono text-[0.62rem] font-medium uppercase tracking-label text-ink/60">
            {KIND[e.kind].label}
          </span>
        );
        return (
          <li
            key={e.key}
            className="transition-opacity duration-300"
            style={{ opacity: e.from <= cutoff ? 1 : 0.4 }}
          >
            {e.chapter ? (
              <button className={row} onClick={() => onEdit(e.chapter!)} aria-label={`Edit ${KIND[e.kind].label}: ${e.chapter.place}`}>
                {dot}
                <span className="min-w-0">
                  {kind}
                  {e.chapter.kind === "PEOPLE" && e.chapter.note ? `${e.chapter.note} · ` : ""}
                  {e.chapter.place}
                  <span className="text-ink/60">, {countryName(e.chapter.countryCode)}</span>
                  {e.chapter.kind !== "PEOPLE" && e.chapter.note && (
                    <span className="mt-0.5 block truncate text-sm text-ink/60">{e.chapter.note}</span>
                  )}
                </span>
                <span className="font-mono text-[0.62rem] uppercase tabular-nums tracking-label text-ink/60">
                  {formatSpan(e.chapter)}
                </span>
              </button>
            ) : (
              <Link href={`/trips/${e.trip!.id}`} className={row}>
                {dot}
                <span className="min-w-0">
                  {kind}
                  {e.trip!.title}
                  <span className="text-ink/60">, {countryName(e.trip!.countryCode)}</span>
                </span>
                <span className="font-mono text-[0.62rem] uppercase tabular-nums tracking-label text-ink/60">
                  {MONTHS[e.trip!.month - 1]} {e.trip!.year}
                </span>
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
