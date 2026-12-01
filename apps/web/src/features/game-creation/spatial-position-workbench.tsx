"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { GameAssetsApi } from "../game-assets/api";
import type { GameAsset } from "../game-assets/types";
import { assetErrorMessage } from "../game-assets/api";
import { createPreviewAssetResolver } from "../game-preview/asset-resolver";
import { SpatialScene } from "../game-runtime/components/spatial-scene";
import { SPATIAL_LABELS } from "../game-runtime/model/spatial-zones";
import { SpatialPositionOptions } from "./spatial-position-options";
import type { SpatialQuestionDraft } from "./spatial-position-options";
import { spatialAssetChoices, spatialBounds, spatialFrontPolygon } from "./spatial-assets";

function useSpatialPreviewAssets(client: GameAssetsApi, openId?: string, closedId?: string, animalId?: string) {
  const resolver = useMemo(() => createPreviewAssetResolver([openId, closedId, animalId].filter((id): id is string => Boolean(id)), client), [openId, closedId, animalId, client]);
  const snapshot = useSyncExternalStore(resolver.subscribe, resolver.getSnapshot, resolver.getServerSnapshot);
  useEffect(() => {
    resolver.start();
    const refresh = () => { if (document.visibilityState === "visible") resolver.refreshIfNeeded(); };
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    return () => { resolver.stop(); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [resolver]);
  return { snapshot, resolver };
}

/** Admin visual workbench using existing read APIs only; no generation, session or evaluation writes. */
export function SpatialPositionWorkbench({ client }: { client: GameAssetsApi }) {
  const [assets, setAssets] = useState<GameAsset[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [questions, setQuestions] = useState<SpatialQuestionDraft[]>([{ id: "first", animalAssetId: "", zoneId: "FRONT" }]);
  const [previewId, setPreviewId] = useState("first");
  const [feedback, setFeedback] = useState("");
  const [previewRevision, setPreviewRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      const collected: GameAsset[] = [];
      let page = 1;
      while (!abort.signal.aborted) {
        const result = await client.list(new URLSearchParams({ status: "ACTIVE", page: String(page), pageSize: "100" }), abort.signal);
        collected.push(...result.items);
        if (page >= result.pagination.totalPages) break;
        page++;
      }
      if (!abort.signal.aborted) { setAssets(collected); setReady(true); }
    }
    void load().catch((cause: unknown) => { if (!abort.signal.aborted) setError(assetErrorMessage(cause)); });
    return () => abort.abort();
  }, [client]);
  const choices = useMemo(() => spatialAssetChoices(assets), [assets]);
  const current = questions.find((question) => question.id === previewId) ?? questions[0];
  const animal = choices.animals.find((asset) => asset.id === current.animalAssetId);
  const openId = choices.open?.id;
  const closedId = choices.closed?.id;
  const animalId = animal?.id;
  const { snapshot, resolver } = useSpatialPreviewAssets(client, openId, closedId, animalId);
  const bounds = useMemo(() => ({ ...spatialBounds(assets), ...Object.fromEntries(Object.entries(snapshot.assetBounds).filter(([, value]) => value)) }), [assets, snapshot.assetBounds]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const instruction = animal ? `Bé hãy đặt ${animal.name.toLocaleLowerCase("vi")} ${SPATIAL_LABELS[current.zoneId]} chiếc hộp nhé!` : "";
  function readInstruction() {
    if (!window.speechSynthesis) { setFeedback("Trình duyệt chưa hỗ trợ đọc yêu cầu."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(instruction);
    utterance.lang = "vi-VN"; utterance.rate = .85;
    window.speechSynthesis.speak(utterance);
  }
  return <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
    <h1 className="font-display text-3xl font-bold">Chơi thử vị trí trong không gian</h1>
    <p className="text-ink-soft">Bản thử giao diện. Các câu hỏi chỉ giữ trong trang này; chưa lưu kho hoặc ghi kết quả chơi.</p>
    {error && <p role="alert">{error}</p>}
    {!ready && !error && <p role="status">Đang tải học liệu…</p>}
    {ready && (!choices.open || !choices.closed) && <p role="alert">Cần cả hộp mở và hộp đóng có metadata boxState và spatialRole phù hợp.</p>}
    <SpatialPositionOptions animals={choices.animals} value={questions} onChange={(next) => { setQuestions(next); setFeedback(""); }} onPreview={(question) => { window.speechSynthesis?.cancel(); setPreviewId(question.id); setPreviewRevision((value) => value + 1); setFeedback(""); }} />
    {animal && choices.open && choices.closed && <>
      {snapshot.status === "error" && <div role="alert">Chưa tải được ảnh. <button type="button" className="asset-button-secondary" onClick={() => void resolver.retry()}>Thử lại</button></div>}
      {snapshot.status === "loading" && <p role="status">Đang tải ảnh…</p>}
      {snapshot.status === "ready" && <SpatialScene key={`${current.id}:${animal.id}:${current.zoneId}:${previewRevision}`} animal={{ assetId: animal.id, label: animal.name }} boxes={{ OPEN: choices.open.id, CLOSED: choices.closed.id }} assetUrls={snapshot.urls} assetBounds={bounds} assetRevisions={snapshot.revisions} onAssetError={resolver.reportImageError} frontPolygon={spatialFrontPolygon(choices.open)} instruction={instruction} progress={{ current: questions.indexOf(current) + 1, total: questions.length }} feedback={feedback} onReadInstruction={readInstruction} onConfirm={(zoneId) => setFeedback(`Đã đặt ${animal.name.toLocaleLowerCase("vi")} ${SPATIAL_LABELS[zoneId]} hộp. Bản thử chưa chấm điểm.`)} />}
    </>}
  </div>;
}
