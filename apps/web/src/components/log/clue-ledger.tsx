"use client";

import clsx from "clsx";
import { motion } from "framer-motion";
import { LOG_MAX_CLUES, type LogClueDTO } from "@atlas/types";

const LABELS = ["Sky", "Shape", "Region", "Voices", "Coin", "Capital"];

/**
 * The six clue lines, ruled like a ship's log. Revealed lines carry their
 * text; the next locked line says how to open it; the rest wait blank.
 */
export function ClueLedger({
  clues,
  playing,
}: {
  clues: LogClueDTO[];
  playing: boolean;
}) {
  return (
    <ol className="border-t border-ink/15" aria-label="Clues">
      {Array.from({ length: LOG_MAX_CLUES }, (_, i) => {
        const clue = clues[i];
        const newest = playing && clue && i === clues.length - 1 && i > 0;
        const next = playing && !clue && i === clues.length;
        return (
          <li
            key={i}
            className={clsx(
              "grid grid-cols-[1.25rem_4.25rem_minmax(0,1fr)] items-baseline gap-x-3 border-b border-ink/15 py-3 transition-colors",
              newest && "bg-brass-light/25",
              // On a phone, empty lines past the next one only push the
              // guess field down.
              !clue && !next && "max-sm:hidden",
            )}
          >
            <span className="font-mono text-[0.68rem] tabular-nums text-brass-ink">
              {i + 1}
            </span>
            <span className="font-mono text-[0.62rem] uppercase tracking-label text-ink/60">
              {clue?.label ?? LABELS[i]}
            </span>
            {clue ? (
              <motion.span
                key={clue.text}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="text-base leading-snug text-ink"
              >
                {clue.text}
              </motion.span>
            ) : (
              <span className="text-sm text-ink/45">
                {next ? "Opens after a miss" : ""}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
