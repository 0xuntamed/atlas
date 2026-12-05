"use client";

import { useId, useState } from "react";
import clsx from "clsx";
import type { CityHitDTO } from "@atlas/types";
import { useCitySearch } from "@/lib/atlas-hooks";

export interface CityPick {
  place: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  /** Shown in the field after picking. */
  label: string;
}

export const cityLabel = (place: string, country: string) => `${place}, ${country}`;

/**
 * Town or city search. Typing searches (keyless, through the API); a place
 * only counts once it's picked from the list, because the Atlas needs its
 * coordinates.
 */
export function CityField({
  value,
  onChange,
  label,
  invalid,
}: {
  value: CityPick | null;
  onChange: (pick: CityPick | null) => void;
  label: string;
  invalid?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useCitySearch(value ? "" : query);
  const hits = search.data ?? [];
  const showList = open && !value && query.trim().length >= 2;

  const choose = (h: CityHitDTO) => {
    const text = cityLabel(h.name, h.country);
    setQuery(text);
    setOpen(false);
    onChange({
      place: h.name,
      countryCode: h.countryCode,
      latitude: h.latitude,
      longitude: h.longitude,
      label: text,
    });
  };

  const status = !showList
    ? null
    : search.isError
      ? "City search isn't answering. Try again in a moment."
      : !search.settled || search.isFetching
        ? "Searching…"
        : hits.length === 0
          ? "No town or city by that name."
          : null;

  return (
    <div className="relative">
      <label
        htmlFor={`${id}-input`}
        className="block font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70"
      >
        {label}
      </label>
      <input
        id={`${id}-input`}
        className="field"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList && hits.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={showList && hits.length ? `${id}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Start typing a town or city"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!showList || hits.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((active + 1) % hits.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((active - 1 + hits.length) % hits.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            const h = hits[active];
            if (h) choose(h);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList && (hits.length > 0 || status) && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 border border-ink/15 bg-parchment shadow-[0_6px_18px_rgba(18,16,14,0.12)]">
          {status ? (
            <p className="px-3 py-2.5 text-sm text-ink/60" role="status">
              {status}
            </p>
          ) : (
            <ul id={`${id}-list`} role="listbox">
              {hits.map((h, i) => (
                <li
                  key={`${h.name}-${h.latitude}-${h.longitude}`}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(h);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={clsx(
                    "flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5",
                    i === active ? "bg-brass-light/35 text-ink" : "text-ink/85",
                  )}
                >
                  <span className="min-w-0 truncate">
                    {h.name}
                    <span className="text-sm text-ink/60">
                      {h.region ? ` · ${h.region}` : ""}, {h.country}
                    </span>
                  </span>
                  <span className="font-mono text-[0.62rem] tracking-label text-ink/55">
                    {h.countryCode}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
