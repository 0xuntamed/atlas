"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AtlasDTO,
  ChapterDTO,
  CityHitDTO,
  CreateChapterInput,
  UpdateChapterInput,
} from "@atlas/types";
import { useApiCall } from "./use-api-call";

const ATLAS_KEY = ["atlas"] as const;

/** The chapters of a life plus every completed trip. */
export function useAtlas() {
  const call = useApiCall();
  return useQuery({
    queryKey: ATLAS_KEY,
    queryFn: () => call<AtlasDTO>("/api/atlas"),
  });
}

function useAtlasMutation<V, R>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ATLAS_KEY });
      // "Countries called home" and "years abroad" live on the Profile.
      void qc.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

export function useAddChapter() {
  const call = useApiCall();
  return useAtlasMutation((input: CreateChapterInput) =>
    call<ChapterDTO>("/api/atlas/chapters", { method: "POST", body: input }),
  );
}

export function useUpdateChapter() {
  const call = useApiCall();
  return useAtlasMutation(({ id, input }: { id: string; input: UpdateChapterInput }) =>
    call<ChapterDTO>(`/api/atlas/chapters/${id}`, { method: "PATCH", body: input }),
  );
}

export function useDeleteChapter() {
  const call = useApiCall();
  return useAtlasMutation((id: string) =>
    call<void>(`/api/atlas/chapters/${id}`, { method: "DELETE" }),
  );
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Towns and cities for a typed name; waits for a pause in typing. */
export function useCitySearch(query: string) {
  const call = useApiCall();
  const q = useDebounced(query.trim(), 250);
  const result = useQuery({
    queryKey: ["atlas", "cities", q.toLowerCase()],
    queryFn: () => call<CityHitDTO[]>(`/api/atlas/cities?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
    staleTime: Infinity,
    retry: 0,
  });
  return { ...result, settled: q === query.trim() };
}
