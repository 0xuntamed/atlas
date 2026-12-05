"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { LogCountryDTO } from "@atlas/types";
import { Button } from "@/components/ui/primitives";

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Type a country, or click one on the globe. The highlighted suggestion is
 * the pick — the globe turns to it and outlines it — and Plot commits it.
 * Countries already missed today can't be picked again.
 */
export function GuessField({
  countries,
  missed,
  pick,
  onPick,
  onPlot,
  onPass,
  pending,
  lastClue,
}: {
  countries: LogCountryDTO[];
  missed: Set<string>;
  pick: string | null;
  onPick: (code: string | null) => void;
  onPlot: () => void;
  onPass: () => void;
  pending: boolean;
  /** True when all six clues are showing: passing now ends the puzzle. */
  lastClue: boolean;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const byCode = useMemo(
    () => new Map(countries.map((c) => [c.code, c])),
    [countries],
  );

  // Picks this field makes are remembered, so only a pick from elsewhere (a
  // globe click, or the reset after plotting) rewrites what's typed.
  const ownPick = useRef<string | null>(null);
  const pickHere = (code: string | null) => {
    ownPick.current = code;
    onPick(code);
  };
  useEffect(() => {
    if (pick === ownPick.current) return;
    ownPick.current = pick;
    setQuery(pick ? (byCode.get(pick)?.name ?? "") : "");
    setOpen(false);
  }, [pick, byCode]);

  const matches = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return [];
    const open = countries.filter((c) => !missed.has(c.code));
    const starts = open.filter((c) => fold(c.name).startsWith(q));
    const contains = open.filter(
      (c) => !fold(c.name).startsWith(q) && fold(c.name).includes(q),
    );
    return [...starts, ...contains].slice(0, 6);
  }, [query, countries, missed]);

  const choose = (c: LogCountryDTO) => {
    setQuery(c.name);
    setOpen(false);
    pickHere(c.code);
  };

  const highlight = (i: number) => {
    setActive(i);
    pickHere(matches[i]?.code ?? null);
  };

  const canPlot = Boolean(pick && !missed.has(pick)) && !pending;
  const showList = open && matches.length > 0;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canPlot) {
          onPlot();
          setQuery("");
          setOpen(false);
        }
      }}
    >
      <label htmlFor={`${listId}-input`} className="block font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70">
        Your guess
      </label>
      <div className="relative flex items-end gap-3">
        <div className="relative min-w-0 flex-1">
          <input
            id={`${listId}-input`}
            className="field"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList ? `${listId}-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder="Type a country, or click the globe"
            value={query}
            disabled={pending}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(0);
              const q = fold(e.target.value.trim());
              const first = q
                ? countries.find(
                    (c) => !missed.has(c.code) && fold(c.name).startsWith(q),
                  ) ??
                  countries.find(
                    (c) => !missed.has(c.code) && fold(c.name).includes(q),
                  )
                : undefined;
              pickHere(first?.code ?? null);
            }}
            onFocus={() => query && setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (!showList) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                highlight((active + 1) % matches.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                highlight((active - 1 + matches.length) % matches.length);
              } else if (e.key === "Enter") {
                const m = matches[active];
                if (m && m.name !== query) {
                  e.preventDefault();
                  choose(m);
                }
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
          />
          {showList && (
            <ul
              id={listId}
              role="listbox"
              className="absolute inset-x-0 top-full z-20 mt-1 border border-ink/15 bg-parchment shadow-[0_6px_18px_rgba(18,16,14,0.12)]"
            >
              {matches.map((c, i) => (
                <li
                  key={c.code}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(c);
                  }}
                  onMouseEnter={() => highlight(i)}
                  className={clsx(
                    "flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 text-base",
                    i === active ? "bg-brass-light/35 text-ink" : "text-ink/85",
                  )}
                >
                  <span>{c.name}</span>
                  <span className="font-mono text-[0.62rem] tracking-label text-ink/55">
                    {c.code}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button type="submit" variant="primary" disabled={!canPlot} cartouche>
          Plot
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink/60" aria-live="polite">
          {pick && !missed.has(pick)
            ? `Picked: ${byCode.get(pick)?.name ?? pick}`
            : "Each miss opens the next clue."}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={onPass}
        >
          {lastClue ? "Reveal the answer" : "Skip to the next clue"}
        </Button>
      </div>
    </form>
  );
}
