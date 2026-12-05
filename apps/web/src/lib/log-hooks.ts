"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LOG_PASS,
  type LogCountryDTO,
  type LogStateDTO,
} from "@atlas/types";
import { ApiError } from "./api-client";
import { useApiCall } from "./use-api-call";
import { recordResult, saveGuesses, savedGuesses } from "./log-store";

/** Every guessable country. Fixed data, fetched once. */
export function useLogCountries() {
  const call = useApiCall();
  return useQuery({
    queryKey: ["log", "countries"],
    queryFn: () => call<LogCountryDTO[]>("/api/log/countries"),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/**
 * Today's puzzle. Loads it, replays any guesses saved on this device, and
 * sends each new guess with the full list (the server keeps no state).
 */
export function useLogGame() {
  const call = useApiCall();
  const callRef = useRef(call);
  callRef.current = call;

  const [state, setState] = useState<LogStateDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const settle = useCallback((s: LogStateDTO, guesses: string[]) => {
    setState(s);
    saveGuesses(s.no, guesses);
    if (s.status !== "playing" && s.answer) {
      recordResult({
        no: s.no,
        date: s.date,
        code: s.answer.code,
        name: s.answer.name,
        status: s.status,
        cluesUsed: s.cluesUsed,
      });
    }
  }, []);

  const loadToday = useCallback(async () => {
    setError(null);
    try {
      const today = await callRef.current<LogStateDTO>("/api/log/today");
      const stored = savedGuesses(today.no);
      if (stored.length === 0) {
        setState(today);
        return;
      }
      try {
        const resumed = await callRef.current<LogStateDTO>("/api/log/play", {
          method: "POST",
          body: { no: today.no, guesses: stored },
        });
        settle(resumed, stored);
      } catch {
        // Saved guesses no longer valid: start the day fresh.
        saveGuesses(today.no, []);
        setState(today);
      }
    } catch {
      setError("The chart room can't be reached. Check your connection and try again.");
    }
  }, [settle]);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  const submit = useCallback(
    async (code: string) => {
      if (!state || state.status !== "playing" || pending) return;
      const guesses = [...state.guesses.map((g) => g.code), code];
      setPending(true);
      setError(null);
      try {
        const next = await callRef.current<LogStateDTO>("/api/log/play", {
          method: "POST",
          body: { no: state.no, guesses },
        });
        settle(next, guesses);
      } catch (err) {
        // The day turned over mid-game: open the new puzzle.
        if (err instanceof ApiError && err.status === 400) await loadToday();
        else setError("That guess didn't reach the chart room. Try again.");
      } finally {
        setPending(false);
      }
    },
    [state, pending, settle, loadToday],
  );

  return {
    state,
    error,
    pending,
    guess: submit,
    pass: () => submit(LOG_PASS),
    retry: loadToday,
  };
}
