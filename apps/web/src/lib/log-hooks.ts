"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LOG_PASS,
  type LogCountryDTO,
  type LogResultDTO,
  type LogStateDTO,
} from "@atlas/types";
import { ApiError } from "./api-client";
import { useApiCall } from "./use-api-call";
import { useSignedIn } from "./use-signed-in";
import {
  logHistory,
  markSynced,
  mergeRecords,
  recordResult,
  saveGuesses,
  savedGuesses,
  unsyncedRecords,
  type LogRecord,
} from "./log-store";

const RESULTS_KEY = ["log", "results"] as const;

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

const toRecord = (r: LogResultDTO): LogRecord => ({
  no: r.no,
  date: r.date,
  code: r.code,
  name: r.name,
  status: r.solved ? "solved" : "failed",
  cluesUsed: r.cluesUsed,
  synced: true,
});

/**
 * Sends finished puzzles that are only on this device to the signed-in
 * account, then marks them synced. Safe to call often: the server keeps the
 * first result for each puzzle and ignores repeats.
 */
export function useSyncLog() {
  const call = useApiCall();
  const qc = useQueryClient();
  const { signedIn } = useSignedIn();
  const busy = useRef(false);

  return useCallback(async () => {
    if (!signedIn || busy.current) return;
    const pending = unsyncedRecords();
    if (pending.length === 0) return;
    busy.current = true;
    try {
      const kept = await call<LogResultDTO[]>("/api/log/results", {
        method: "POST",
        body: {
          results: pending.map((r) => ({ no: r.no, guesses: r.guesses! })),
        },
      });
      markSynced(pending.map((r) => r.no));
      qc.setQueryData(RESULTS_KEY, kept);
    } catch {
      /* offline or signed out mid-way: try again next time */
    } finally {
      busy.current = false;
    }
  }, [call, qc, signedIn]);
}

/**
 * Mounted once in the app. When the account changes (sign-in, sign-out, or a
 * different person), drops everything cached for the last one, then carries
 * this device's stamps into the new account.
 */
export function LogSync() {
  const { ready, signedIn, userId } = useSignedIn();
  const qc = useQueryClient();
  const sync = useSyncLog();
  const lastUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    if (lastUser.current !== undefined && lastUser.current !== userId) {
      // Fixed data (the Log's country list) is the same for everyone.
      void qc.resetQueries({
        predicate: (q) => q.queryKey[0] !== "log" || q.queryKey[1] !== "countries",
      });
    }
    lastUser.current = userId;
    if (signedIn) void sync();
  }, [ready, signedIn, userId, qc, sync]);
  return null;
}

/**
 * Every finished puzzle this person has: the account's (when signed in) plus
 * any still only on this device.
 */
export function useLogRecords() {
  const call = useApiCall();
  const { signedIn } = useSignedIn();
  const account = useQuery({
    queryKey: RESULTS_KEY,
    queryFn: () => call<LogResultDTO[]>("/api/log/results"),
    enabled: signedIn,
    retry: 0,
  });
  const [device, setDevice] = useState<LogRecord[]>([]);
  const refresh = useCallback(() => setDevice(logHistory()), []);
  useEffect(refresh, [refresh, account.data]);

  const merged = mergeRecords((account.data ?? []).map(toRecord), device);
  return { ...merged, refresh };
}

/**
 * Today's puzzle. Loads it, replays any guesses saved on this device, and
 * sends each new guess with the full list (the server keeps no state).
 */
export function useLogGame() {
  const call = useApiCall();
  const callRef = useRef(call);
  callRef.current = call;
  const sync = useSyncLog();
  const syncRef = useRef(sync);
  syncRef.current = sync;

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
        guesses,
      });
      void syncRef.current();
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
