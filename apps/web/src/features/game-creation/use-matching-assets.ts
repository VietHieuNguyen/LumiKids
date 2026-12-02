"use client";
import { useCallback, useEffect, useState } from "react";
import { GameGenerationApi, GameGenerationApiError } from "./api";
import { matchingAssetsExpireAt } from "./matching-assets";
import type { MatchingAssetChoice } from "./matching-assets";

const REFRESH_BEFORE_MS = 60_000;
const EMPTY: MatchingAssetChoice[] = [];

export function useMatchingAssets(api: GameGenerationApi, active: boolean) {
  const [state, setState] = useState<{
    api: GameGenerationApi | null;
    data: MatchingAssetChoice[];
    error: string;
    status: number | null;
  }>({ api: null, data: [], error: "", status: null });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const data = state.api === api ? state.data : EMPTY;

  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    api
      .matchingAssets(abort.signal)
      .then((next) => setState({ api, data: next, error: "", status: null }))
      .catch((reason: unknown) => {
        if (abort.signal.aborted) return;
        const known = reason instanceof GameGenerationApiError;
        setState({
          api,
          data: [],
          error: known ? reason.message : "Chưa tải được danh sách học liệu có bóng.",
          status: known ? reason.status : null,
        });
      });
    return () => abort.abort();
  }, [api, active, revision]);

  useEffect(() => {
    if (!active || !data.length) return;
    const expiry = matchingAssetsExpireAt(data);
    if (!expiry) return;
    const delay = Math.max(5_000, expiry - Date.now() - REFRESH_BEFORE_MS);
    const timer = window.setTimeout(reload, delay);
    return () => window.clearTimeout(timer);
  }, [active, data, reload]);

  return {
    data,
    loading: active && state.api !== api,
    error: state.api === api ? state.error : "",
    status: state.api === api ? state.status : null,
    reload,
  };
}

