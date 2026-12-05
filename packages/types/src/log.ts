import { z } from "zod";

/**
 * The Log — a daily country puzzle. One hidden country per UTC day, the same
 * for everyone. Six clues run from vague to exact; every miss (or pass) opens
 * the next one. The server is stateless: the browser sends the day's guesses
 * and gets back the clues it has earned, plus the answer only once the puzzle
 * is over.
 */

export const LOG_MAX_CLUES = 6;
/** A guess that asks for the next clue without naming a country. */
export const LOG_PASS = "PASS";

export const logClueKinds = [
  "sky",
  "shape",
  "region",
  "voices",
  "coin",
  "capital",
] as const;
export type LogClueKind = (typeof logClueKinds)[number];

const guessSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .refine(
    (s) => s === LOG_PASS || /^[A-Z]{2}$/.test(s),
    "Each guess is a 2-letter country code or PASS",
  );

export const logPlaySchema = z.object({
  /** Puzzle number. Omit for today's. Yesterday's is accepted as a grace. */
  no: z.number().int().positive().optional(),
  guesses: z.array(guessSchema).max(LOG_MAX_CLUES).default([]),
});
export type LogPlayInput = z.input<typeof logPlaySchema>;

/**
 * Finished puzzles to keep on the signed-in account. Each carries its guesses,
 * not its outcome: the server replays them, so a result can't be made up.
 */
export const logImportSchema = z.object({
  results: z
    .array(
      z.object({
        no: z.number().int().positive(),
        guesses: z.array(guessSchema).min(1).max(LOG_MAX_CLUES),
      }),
    )
    .max(500),
});
export type LogImportInput = z.input<typeof logImportSchema>;

/** One finished puzzle on an account: the source of "Charted" stamps. */
export interface LogResultDTO {
  no: number;
  date: string;
  code: string;
  name: string;
  solved: boolean;
  cluesUsed: number;
}

export type LogStatus = "playing" | "solved" | "failed";

export interface LogClueDTO {
  n: number;
  kind: LogClueKind;
  label: string;
  text: string;
}

export interface LogCountryDTO {
  code: string;
  name: string;
}

export interface LogGuessDTO extends LogCountryDTO {
  correct: boolean;
}

export interface LogAnswerDTO extends LogCountryDTO {
  latitude: number;
  longitude: number;
}

export interface LogStateDTO {
  no: number;
  /** The puzzle's UTC date, YYYY-MM-DD. */
  date: string;
  /** When the next puzzle opens (ISO timestamp, UTC midnight). */
  nextAt: string;
  status: LogStatus;
  clues: LogClueDTO[];
  guesses: LogGuessDTO[];
  /** How many clues are showing (the score once solved). */
  cluesUsed: number;
  /** Present only once the puzzle is solved or failed. */
  answer?: LogAnswerDTO;
}
