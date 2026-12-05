"use client";

import { useState } from "react";
import clsx from "clsx";
import { spanError, type ChapterDTO, type ChapterKind } from "@atlas/types";
import { CHAPTER_KINDS, KIND, MONTHS, countryName } from "@/lib/atlas";
import { useAddChapter, useDeleteChapter, useUpdateChapter } from "@/lib/atlas-hooks";
import { Button, Label, Note } from "@/components/ui/primitives";
import { CityField, cityLabel, type CityPick } from "./city-field";

const THIS_YEAR = new Date().getFullYear();

function MonthYear({
  legend,
  month,
  year,
  onMonth,
  onYear,
  disabled,
}: {
  legend: string;
  month: string;
  year: string;
  onMonth: (v: string) => void;
  onYear: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-50">
      <legend className="font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70">{legend}</legend>
      <div className="flex gap-3">
        {/* .field is full width, so each control gets a sized box. */}
        <div className="w-[5.5rem] shrink-0">
          <select
            className="field"
            aria-label={`${legend} month`}
            value={month}
            onChange={(e) => onMonth(e.target.value)}
          >
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[4.5rem] flex-1">
          <input
            className="field tabular-nums"
            aria-label={`${legend} year`}
            inputMode="numeric"
            placeholder="Year"
            maxLength={4}
            value={year}
            onChange={(e) => onYear(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      </div>
    </fieldset>
  );
}

/**
 * Add or edit one chapter: what kind, where (picked from the city search, so
 * it has coordinates), from when until when, and a line to remember it by.
 */
export function ChapterForm({
  chapter,
  defaultKind,
  onDone,
}: {
  chapter?: ChapterDTO;
  defaultKind: ChapterKind;
  onDone: () => void;
}) {
  const add = useAddChapter();
  const update = useUpdateChapter();
  const remove = useDeleteChapter();
  const busy = add.isPending || update.isPending || remove.isPending;

  const [kind, setKind] = useState<ChapterKind>(chapter?.kind ?? defaultKind);
  const [city, setCity] = useState<CityPick | null>(
    chapter
      ? {
          place: chapter.place,
          countryCode: chapter.countryCode,
          latitude: chapter.latitude,
          longitude: chapter.longitude,
          label: cityLabel(chapter.place, countryName(chapter.countryCode)),
        }
      : null,
  );
  const [startMonth, setStartMonth] = useState(String(chapter?.startMonth ?? ""));
  const [startYear, setStartYear] = useState(String(chapter?.startYear ?? ""));
  const [ongoing, setOngoing] = useState(chapter ? chapter.endYear == null : false);
  const [endMonth, setEndMonth] = useState(String(chapter?.endMonth ?? ""));
  const [endYear, setEndYear] = useState(String(chapter?.endYear ?? ""));
  const [note, setNote] = useState(chapter?.note ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  const people = kind === "PEOPLE";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    const sy = Number(startYear);
    const ey = ongoing || !endYear ? null : Number(endYear);
    if (!city) return setProblem("Pick the place from the list as you type.");
    if (!startYear || sy < 1900 || sy > THIS_YEAR + 5)
      return setProblem("Give the year it started.");
    if (!ongoing && !endYear)
      return setProblem(people ? "Give a year, or tick “Still there”." : "Give the year it ended, or tick “Still here”.");
    const span = {
      startYear: sy,
      startMonth: startMonth ? Number(startMonth) : null,
      endYear: ey,
      endMonth: ey != null && endMonth ? Number(endMonth) : null,
    };
    const err = spanError(span);
    if (err) return setProblem(err);

    const input = {
      kind,
      place: city.place,
      countryCode: city.countryCode,
      latitude: city.latitude,
      longitude: city.longitude,
      ...span,
      note: note.trim() || null,
    };
    const done = { onSuccess: onDone, onError: (x: Error) => setProblem(x.message) };
    if (chapter) update.mutate({ id: chapter.id, input }, done);
    else add.mutate(input, done);
  };

  return (
    <form onSubmit={submit} className="space-y-6" aria-label={chapter ? "Edit chapter" : "Add a chapter"}>
      <fieldset>
        <legend className="mb-2 font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70">Kind</legend>
        <div className="flex flex-wrap gap-1.5">
          {CHAPTER_KINDS.map((k) => (
            <label
              key={k}
              className={clsx(
                "relative cursor-pointer border px-3 py-2 font-mono text-[0.68rem] font-medium uppercase tracking-label transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass-ink",
                kind === k
                  ? "border-ink bg-ink text-parchment"
                  : "border-ink/25 text-ink/75 hover:border-brass-ink hover:text-brass-ink",
              )}
            >
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle"
                style={{ backgroundColor: KIND[k].paper }}
              />
              {KIND[k].label}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink/60">{KIND[kind].hint}.</p>
      </fieldset>

      <CityField
        label={people ? "Where they live" : "Place"}
        value={city}
        onChange={setCity}
      />

      <div className="grid gap-5">
        <MonthYear
          legend={people ? "Since" : "From"}
          month={startMonth}
          year={startYear}
          onMonth={setStartMonth}
          onYear={setStartYear}
        />
        <div className="space-y-2">
          <MonthYear
            legend="Until"
            month={endMonth}
            year={endYear}
            onMonth={setEndMonth}
            onYear={setEndYear}
            disabled={ongoing}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              checked={ongoing}
              onChange={(e) => setOngoing(e.target.checked)}
              className="h-4 w-4 accent-[#7a5c1e]"
            />
            {people ? "Still there" : "Still here"}
          </label>
        </div>
      </div>

      <label className="block">
        <Label as="span" className="block">
          {people ? "Who" : "Note"}
        </Label>
        <input
          className="field"
          maxLength={280}
          placeholder={people ? "My sister, Grandma, old friends" : "A line to remember it by"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      {problem && (
        <Note tone="error" className="!mt-4">
          <span role="alert">{problem}</span>
        </Note>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-ink/15 pt-4">
        <Button type="submit" variant="primary" cartouche disabled={busy}>
          {busy && !remove.isPending ? "Saving…" : chapter ? "Save chapter" : "Add chapter"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        {chapter && (
          <Button
            type="button"
            variant="danger"
            className="ml-auto"
            disabled={busy}
            onClick={() => {
              if (confirm(`Remove ${chapter.place} from your atlas?`))
                remove.mutate(chapter.id, {
                  onSuccess: onDone,
                  onError: (x) => setProblem(x.message),
                });
            }}
          >
            {remove.isPending ? "Removing…" : "Remove"}
          </Button>
        )}
      </div>
    </form>
  );
}
