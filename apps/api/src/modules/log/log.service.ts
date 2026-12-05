import {
  ErrorCode,
  LOG_MAX_CLUES,
  LOG_PASS,
  type LogCountryDTO,
  type LogGuessDTO,
  type LogStateDTO,
  type LogStatus,
} from "@atlas/types";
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

export const logService = {
  countries(): LogCountryDTO[] {
    return GUESSABLE;
  },

  /**
   * Replays a list of guesses against a puzzle and returns where that leaves
   * the player. Stateless: the same input always gives the same state, so the
   * browser can keep the guesses and resume any time that day.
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

    for (const g of input.guesses) {
      if (g !== LOG_PASS && !POOL_SET.has(g)) {
        throw new AppError(
          400,
          ErrorCode.VALIDATION_ERROR,
          `${g} isn't a country in the Log`,
        );
      }
    }

    const answer = answerFor(no);
    let shown = 1;
    let status: LogStatus = "playing";
    const guesses: LogGuessDTO[] = [];

    for (const code of input.guesses) {
      if (status !== "playing") break;
      const correct = code === answer;
      guesses.push({
        code,
        name: code === LOG_PASS ? "Passed" : nameOf(code),
        correct,
      });
      if (correct) status = "solved";
      else if (shown < LOG_MAX_CLUES) shown += 1;
      else status = "failed";
    }

    const country = COUNTRY_BY_CODE.get(answer)!;
    return {
      no,
      date: dateFor(no),
      nextAt: nextOpensAt(today),
      status,
      clues: await cluesFor(answer, no, shown),
      guesses,
      cluesUsed: shown,
      ...(status === "playing"
        ? {}
        : {
            answer: {
              code: answer,
              name: country.name.common,
              latitude: country.latlng?.[0] ?? 0,
              longitude: country.latlng?.[1] ?? 0,
            },
          }),
    };
  },
};
