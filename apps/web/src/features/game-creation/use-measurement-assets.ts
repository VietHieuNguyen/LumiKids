"use client";
import { useCallback, useEffect, useState } from "react";
import type { GameGenerationApi } from "./api";
import type { MeasurementAssetChoices } from "./measurement-assets";
import { measurementChoicesExpireAt } from "./measurement-assets";

export function useMeasurementAssets(api: GameGenerationApi, enabled: boolean) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{ api: GameGenerationApi | null; nonce: number; data: MeasurementAssetChoices | null; error: string; status: number }>({ api: null, nonce: -1, data: null, error: "", status: 0 });
  const reload = useCallback(() => setNonce((value) => value + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    void api.measurementAssets(abort.signal).then((data) => {
      if (!abort.signal.aborted) setState({ api, nonce, data, error: "", status: 0 });
    }).catch((failure: unknown) => {
      if (!abort.signal.aborted) setState({ api, nonce, data: null, error: failure instanceof Error ? failure.message : "Chưa tải được học liệu đo lường.", status: typeof failure === "object" && failure !== null && "status" in failure && typeof failure.status === "number" ? failure.status : 0 });
    });
    return () => abort.abort();
  }, [api, enabled, nonce]);
  const data = state.api === api ? state.data : null;
  const loading = state.api !== api || state.nonce !== nonce;
  useEffect(() => {
    if (!enabled || !data || loading) return;
    const expiresAt = measurementChoicesExpireAt(data);
    if (expiresAt === null) return;
    const ahead = Math.min(15000, Math.max(0, expiresAt - Date.now()) * 0.2);
    const timer = window.setTimeout(reload, Math.max(1000, expiresAt - Date.now() - ahead));
    const onVisible = () => { if (!document.hidden && expiresAt <= Date.now() + ahead) reload(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [enabled, data, loading, reload]);
  return { data, loading, error: loading ? "" : state.error, status: loading ? 0 : state.status, reload };
}
