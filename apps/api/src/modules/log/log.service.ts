import {
  ErrorCode,
  LOG_MAX_CLUES,
  LOG_PASS,
  type LogAnswerDTO,
  type LogCountryDTO,
  type LogGuessDTO,
  type LogResultDTO,
  type LogStateDTO,
  type LogStatus,
} from "@atlas/types";
import { prisma } from "../../db/prisma";
import { AppError } from "../../lib/errors";
import { answerFor, dateFor, nextOpensAt, puzzleNoFor } from "./log.calendar";
import { COUNTRY_BY_CODE, cluesFor } from "./log.clues";
import { LOG_POOL } from "./log.pool";

const POOL_SET = new Set(LOG_POOL);

const nameOf = (code: string) =>
  COUNTRY_BY_CODE.get(code)?.name.common ?? code;

/** Every country you can guess, A to Z. Same list as the answer pool. */
const GUESSABLE: LogCountryDTO[] = LOG_POOL.map((code) => ({
  code,
  name: nameOf(code),
})).sort((a, b) => a.name.localeCompare(b.name));

const badGuess = (g: string) =>
  new AppError(400, ErrorCode.VALIDATION_ERROR, `${g} isn't a country in the Log`);

interface Scored {
  status: LogStatus;
  /** Clues showing after these guesses (the score once solved). */
  shown: number;
  guesses: LogGuessDTO[];
  answer: LogAnswerDTO;
}

/**
 * Replays guesses against a puzzle. Pure and synchronous: no clue text, no
 * date window. Every miss or pass opens one more clue; a miss with all six
 * showing ends the puzzle.
 */
export function score(no: number, input: string[]): Scored {
  for (const g of input) {
    if (g !== LOG_PASS && !POOL_SET.has(g)) throw badGuess(g);
  }
  const code = answerFor(no);
  let shown = 1;
  let status: LogStatus = "playing";
  const guesses: LogGuessDTO[] = [];

  for (const g of input) {
    if (status !== "playing") break;
    const correct = g === code;
    guesses.push({ code: g, name: g === LOG_PASS ? "Passed" : nameOf(g), correct });
    if (correct) status = "solved";
    else if (shown < LOG_MAX_CLUES) shown += 1;
    else status = "failed";
  }

  const country = COUNTRY_BY_CODE.get(code)!;
  return {
    status,
    shown,
    guesses,
    answer: {
      code,
      name: country.name.common,
      latitude: country.latlng?.[0] ?? 0,
      longitude: country.latlng?.[1] ?? 0,
    },
  };
}

function toResultDTO(r: {
  no: number;
  countryCode: string;
  solved: boolean;
  cluesUsed: number;
}): LogResultDTO {
  return {
    no: r.no,
    date: dateFor(r.no),
    code: r.countryCode,
    name: nameOf(r.countryCode),
    solved: r.solved,
    cluesUsed: r.cluesUsed,
  };
}

export const logService = {
  countries(): LogCountryDTO[] {
    return GUESSABLE;
  },

  /**
   * Where a list of guesses leaves the player today. Stateless: the same input
   * always gives the same state, so the browser can resume any time that day.
   */
  async play(
    input: { no?: number; guesses: string[] },
    now: number = Date.now(),
  ): Promise<LogStateDTO> {
    const today = puzzleNoFor(now);
    const no = input.no ?? today;
    if (no !== today && no !== today - 1) {
      throw new AppError(
        400,
        ErrorCode.VALIDATION_ERROR,
        `Puzzle No. ${no} is closed. Today's is No. ${today}.`,
      );
    }

    const s = score(no, input.guesses);
    return {
      no,
      date: dateFor(no),
      nextAt: nextOpensAt(today),
      status: s.status,
      clues: await cluesFor(s.answer.code, no, s.shown),
      guesses: s.guesses,
      cluesUsed: s.shown,
      ...(s.status === "playing" ? {} : { answer: s.answer }),
    };
  },

  /**
   * Keeps finished puzzles on an account. Each entry is replayed here, so the
   * stored outcome is the server's, not the client's. Unfinished entries and
   * future puzzle numbers are skipped; a puzzle already on the account keeps
   * its first result.
   */
  async record(
    userId: string,
    entries: { no: number; guesses: string[] }[],
    now: number = Date.now(),
  ): Promise<LogResultDTO[]> {
    const today = puzzleNoFor(now);
    const rows = entries
      .filter((e) => e.no <= today)
      .map((e) => ({ no: e.no, s: score(e.no, e.guesses) }))
      .filter(({ s }) => s.status !== "playing")
      .map(({ no, s }) => ({
        userId,
        no,
        countryCode: s.answer.code,
        solved: s.status === "solved",
        cluesUsed: s.shown,
      }));

    if (rows.length > 0) {
      await prisma.logResult.createMany({ data: rows, skipDuplicates: true });
    }
    return this.results(userId);
  },

  async results(userId: string): Promise<LogResultDTO[]> {
    const rows = await prisma.logResult.findMany({
      where: { userId },
      orderBy: { no: "asc" },
    });
    return rows.map(toResultDTO);
  },
};
