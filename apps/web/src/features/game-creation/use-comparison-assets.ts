"use client";
import { useCallback, useEffect, useState } from "react";
import type { GameGenerationApi } from "./api";
import { comparisonAssetsExpireAt } from "./comparison-assets";
import type { ComparisonAssetChoice } from "./comparison-assets";

const EMPTY: ComparisonAssetChoice[] = [];

export function useComparisonAssets(api: GameGenerationApi, enabled: boolean) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{
    api: GameGenerationApi | null;
    nonce: number;
    data: ComparisonAssetChoice[];
    error: string;
    status: number;
  }>({ api: null, nonce: -1, data: [], error: "", status: 0 });
  const reload = useCallback(() => setNonce((value) => value + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    void api
      .comparisonAssets(abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) setState({ api, nonce, data, error: "", status: 0 });
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          setState({
            api,
            nonce,
            data: [],
            error:
              failure instanceof Error
                ? failure.message
                : "Chưa tải được danh sách học liệu cho trò So sánh · Thêm · Bớt.",
            status:
              typeof failure === "object" &&
              failure !== null &&
              "status" in failure &&
              typeof failure.status === "number"
                ? failure.status
                : 0,
          });
      });
    return () => abort.abort();
  }, [api, enabled, nonce]);
  const data = state.api === api ? state.data : EMPTY;
  const loading = enabled && (state.api !== api || state.nonce !== nonce);
  useEffect(() => {
    if (!enabled || !data.length || loading) return;
    const expiresAt = comparisonAssetsExpireAt(data);
    if (expiresAt === null) return;
    const ahead = Math.min(15000, Math.max(0, expiresAt - Date.now()) * 0.2);
    const timer = window.setTimeout(
      reload,
      Math.max(1000, expiresAt - Date.now() - ahead),
    );
    const onVisible = () => {
      if (!document.hidden && expiresAt <= Date.now() + ahead) reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, data, loading, reload]);
  return {
    data,
    loading,
    error: loading ? "" : state.error,
    status: loading ? 0 : state.status,
    reload,
  };
}

