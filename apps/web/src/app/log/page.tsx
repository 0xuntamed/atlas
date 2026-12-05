"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { LOG_MAX_CLUES, LOG_PASS } from "@atlas/types";
import { Button, Note, PageHeader, Plate } from "@/components/ui/primitives";
import { ClueLedger } from "@/components/log/clue-ledger";
import { GuessField } from "@/components/log/guess-field";
import { LogResult } from "@/components/log/log-result";
import { useLogCountries, useLogGame, useLogRecords } from "@/lib/log-hooks";
import { streakFor } from "@/lib/log-store";

const LogGlobe = dynamic(() => import("@/components/globe/log-globe"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center font-mono text-[0.68rem] uppercase tracking-label text-parchment/60">
      Raising the globe…
    </div>
  ),
});

const MISSED = { label: "Missed", color: "#ff5a8a" };
const KEYS = {
  playing: [MISSED, { label: "Your pick", color: "#d8b25a" }],
  solved: [MISSED, { label: "Found", color: "#34d399" }],
  failed: [MISSED, { label: "Answer", color: "#f6f3ec" }],
};

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function LogPage() {
  const { state, error, pending, guess, pass, retry } = useLogGame();
  const { data: countries } = useLogCountries();
  const { records, refresh } = useLogRecords();
  const [pick, setPick] = useState<string | null>(null);

  const playing = state?.status === "playing";

  // A finished puzzle lands in the device history: re-read it.
  useEffect(() => {
    if (state && state.status !== "playing") refresh();
  }, [state, refresh]);
  const streak = state ? streakFor(records, state.no) : 0;

  const missed = useMemo(
    () =>
      new Set(
        (state?.guesses ?? [])
          .filter((g) => !g.correct && g.code !== LOG_PASS)
          .map((g) => g.code),
      ),
    [state],
  );

  const plot = () => {
    if (!pick || missed.has(pick)) return;
    void guess(pick);
    setPick(null);
  };

  return (
    <section className="space-y-6">
      <PageHeader
        corner={state ? `No. ${state.no} · ${formatDate(state.date)}` : "The Log"}
        title="Today's Log"
        marginalia={
          streak > 0
            ? `Streak ${streak} ${streak === 1 ? "day" : "days"} · one country, six clues`
            : "One hidden country a day · six clues · every miss opens the next"
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
        <Plate
          tone="chart"
          padded={false}
          className="h-[34vh] min-h-[240px] w-full overflow-hidden sm:h-[42vh] lg:sticky lg:top-6 lg:h-[540px]"
        >
          <LogGlobe
            misses={[...missed]}
            pick={playing ? pick : null}
            answer={
              state?.answer
                ? {
                    code: state.answer.code,
                    solved: state.status === "solved",
                    lat: state.answer.latitude,
                    lng: state.answer.longitude,
                  }
                : null
            }
            onPick={(code) => {
              if (playing && !missed.has(code)) setPick(code);
            }}
          />
          <dl className="pointer-events-none absolute bottom-4 left-4 flex gap-4 border border-graticule/25 bg-chart/75 px-3 py-2">
            {KEYS[state?.status ?? "playing"].map((k) => (
              <div
                key={k.label}
                className="flex items-center gap-2 font-mono text-[0.62rem] uppercase tracking-label text-parchment/85"
              >
                <span
                  aria-hidden
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: k.color, boxShadow: `0 0 8px ${k.color}88` }}
                />
                <dt>{k.label}</dt>
              </div>
            ))}
          </dl>
        </Plate>

        <div className="space-y-5">
          {!state && !error && <Note>Taking a bearing on today&apos;s country…</Note>}

          {error && (
            <div className="space-y-3">
              <Note tone="error">{error}</Note>
              <Button variant="secondary" size="sm" onClick={() => void retry()}>
                Try again
              </Button>
            </div>
          )}

          {state && (
            <>
              <ClueLedger clues={state.clues} playing={playing} />

              {state.guesses.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Your guesses">
                  {state.guesses.map((g, i) => (
                    <li
                      key={`${g.code}-${i}`}
                      className={clsx(
                        "border px-2.5 py-1 text-sm",
                        g.correct
                          ? "border-emerald-700/40 text-emerald-900"
                          : g.code === LOG_PASS
                            ? "border-ink/15 text-ink/60"
                            : "border-signal/40 text-[#a0234a]",
                      )}
                    >
                      {g.name} {g.correct ? "◆" : g.code === LOG_PASS ? "–" : "✕"}
                    </li>
                  ))}
                </ul>
              )}

              {playing && countries && (
                <GuessField
                  countries={countries}
                  missed={missed}
                  pick={pick}
                  onPick={setPick}
                  onPlot={plot}
                  onPass={() => {
                    setPick(null);
                    void pass();
                  }}
                  pending={pending}
                  lastClue={state.clues.length >= LOG_MAX_CLUES}
                />
              )}

              {!playing && state.answer && (
                <LogResult state={state} streak={streak} onNewDay={() => void retry()} />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
