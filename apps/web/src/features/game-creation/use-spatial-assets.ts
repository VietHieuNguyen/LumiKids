"use client";
import { useEffect, useState } from "react";
import type { GameGenerationApi } from "./api";
import { GameGenerationApiError } from "./api";
import type { SpatialAnimalChoice } from "./spatial-position-options";

export function useSpatialAssets(api: GameGenerationApi, enabled: boolean) {
  const [retry, setRetry] = useState(0);
  const reload = () => { setSnapshot(null); setRetry((value) => value + 1); };
  const [snapshot, setSnapshot] = useState<{ api: GameGenerationApi; animals: SpatialAnimalChoice[]; error: string; status: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    void api.spatialAssets(abort.signal).then((animals) => { if (!abort.signal.aborted) setSnapshot({ api, animals, error: "", status: 200 }); }).catch((cause: unknown) => {
      if (!abort.signal.aborted) setSnapshot({ api, animals: [], error: cause instanceof Error ? cause.message : "Chưa tải được học liệu.", status: cause instanceof GameGenerationApiError ? cause.status : 0 });
    });
    return () => abort.abort();
  }, [api, enabled, retry]);
  return snapshot?.api === api ? { ...snapshot, reload, loading: false } : { reload, animals: [], error: "", status: 0, loading: enabled };
}
