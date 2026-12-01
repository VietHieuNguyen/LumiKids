"use client";

import { useId, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { VisualBounds } from "@lumikids/shared";
import { ShapePicture } from "./shape-picture";
import type { RendererCommonProps } from "./types";
import { BOX_RECT, SPATIAL_LABELS, SPATIAL_START, boxStateForZone, releaseZone, scenePoint, snapZone, spatialZones } from "../model/spatial-zones";
import type { ScenePoint, SpatialZoneId } from "../model/spatial-zones";

/** View props to be adapted to the canonical contract once provided by the backend owner. */
export interface SpatialSceneProps extends Pick<RendererCommonProps, "assetUrls" | "assetBounds" | "assetRevisions" | "onAssetError"> {
  animal: { assetId: string; label: string };
  boxes: { OPEN: string; CLOSED: string };
  /** Front wall + front flaps, normalized to the original uncropped open-box image. */
  frontPolygon?: readonly ScenePoint[];
  instruction: string;
  progress: { current: number; total: number };
  referenceState?: "OPEN" | "CLOSED";
  disabled?: boolean;
  feedback?: string;
  onReadInstruction: () => void;
  onConfirm: (zoneId: SpatialZoneId) => void;
}

export function SpatialScene({ animal, boxes, frontPolygon, instruction, progress, referenceState = "CLOSED", disabled = false, feedback, onReadInstruction, onConfirm, ...assets }: SpatialSceneProps) {
  const [zoneId, setZoneId] = useState<SpatialZoneId | null>(null);
  const [drag, setDrag] = useState<ScenePoint | null>(null);
  const [hover, setHover] = useState<SpatialZoneId | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; origin: ScenePoint; moved: boolean } | null>(null);
  const titleId = useId();
  const zone = spatialZones.find((entry) => entry.zoneId === zoneId);
  const boxState = referenceState === "OPEN" ? "OPEN" : boxStateForZone(drag ? hover : zoneId);
  const boxId = boxes[boxState];
  const insideReady = Boolean(frontPolygon && frontPolygon.length >= 3 && assets.assetBounds?.[boxes.OPEN]);
  const selected = drag ?? zone?.renderPosition ?? SPATIAL_START;
  const visual = { x: Math.min(.90, Math.max(.10, selected.x)), y: Math.min(.98, Math.max(.24, selected.y)) };
  const layer = drag ? 8 : zone?.layer ?? 5;

  function point(event: PointerEvent<HTMLButtonElement>) {
    const rect = scene.current?.getBoundingClientRect();
    return rect ? scenePoint({ x: event.clientX, y: event.clientY }, rect) : null;
  }
  function cancel() { pointer.current = null; setDrag(null); setHover(null); }
  function select(next: SpatialZoneId | null) {
    if (disabled || (next === "INSIDE" && !insideReady)) return;
    setZoneId(next); setSubmitted(false);
  }
  function start(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || event.button !== 0) return;
    pointer.current = { id: event.pointerId, origin: { x: event.clientX, y: event.clientY }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    active.moved ||= Math.hypot(event.clientX - active.origin.x, event.clientY - active.origin.y) > 5;
    if (!active.moved) return;
    const position = point(event);
    if (!position) return;
    setDrag(position);
    const next = snapZone(position)?.zoneId ?? null;
    setHover(next === "INSIDE" && !insideReady ? null : next);
  }
  function end(event: PointerEvent<HTMLButtonElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    if (active.moved) select(releaseZone(zoneId, point(event)));
    cancel();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  // Children listen rather than read: the request is spoken (the runtime's speaker button replays
  // it), so the scene shows pictures and icons only; the words stay for screen readers.
  void onReadInstruction;
  return <section className="spatial-game" aria-labelledby={titleId}>
    <h2 id={titleId} className="sr-only">{instruction} ({progress.current}/{progress.total})</h2>
    <div ref={scene} className="spatial-scene" aria-label={`Kéo ${animal.label} tới vị trí so với hộp`}>
      <div className="spatial-floor" aria-hidden="true" />
      <div className="spatial-box" style={{ left: `${BOX_RECT.x * 100}%`, top: `${BOX_RECT.y * 100}%`, width: `${BOX_RECT.width * 100}%`, height: `${BOX_RECT.height * 100}%` }}>
        <ShapePicture {...assets} assetId={boxId} label={boxState === "OPEN" ? "Hộp carton mở nắp" : "Hộp carton đóng kín"} />
      </div>
      {spatialZones.map((entry) => <button key={entry.zoneId} type="button" className={`spatial-zone ${hover === entry.zoneId ? "is-hovered" : ""}`} style={{ left: `${entry.region.left * 100}%`, top: `${entry.region.top * 100}%`, width: `${(entry.region.right - entry.region.left) * 100}%`, height: `${(entry.region.bottom - entry.region.top) * 100}%` }} aria-label={`Đặt ${animal.label} ${SPATIAL_LABELS[entry.zoneId]} hộp`} disabled={disabled || (entry.zoneId === "INSIDE" && !insideReady)} onClick={() => select(entry.zoneId)} onFocus={() => setHover(entry.zoneId)} onBlur={() => setHover(null)} />)}
      <div className={`spatial-animal spatial-animal-picture ${drag ? "is-dragging" : ""}`} style={{ left: `${visual.x * 100}%`, top: `${visual.y * 100}%`, width: `${18 * (drag ? 1.05 : zone?.scale ?? 1)}%`, zIndex: layer }}>
        <ShapePicture {...assets} assetId={animal.assetId} label={animal.label} />
      </div>
      <button type="button" className={`spatial-animal spatial-drag-handle ${drag ? "is-dragging" : ""}`} aria-label={`Kéo ${animal.label}${zoneId ? `, ${SPATIAL_LABELS[zoneId]} hộp` : " từ chỗ xuất phát"}`} disabled={disabled} style={{ left: `${visual.x * 100}%`, top: `${visual.y * 100}%`, width: `${18 * (drag ? 1.05 : zone?.scale ?? 1)}%` }} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={(event) => { if (event.key === "Escape") cancel(); if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); select(null); } }} />
      {!drag && zoneId === "INSIDE" && insideReady && <OpenBoxFront assetId={boxes.OPEN} polygon={frontPolygon!} bounds={assets.assetBounds![boxes.OPEN]!} {...assets} />}
    </div>
    <div className="spatial-controls">
      <button type="button" className="spatial-icon-button" aria-label="Làm lại" title="Làm lại" disabled={disabled} onClick={() => { cancel(); select(null); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" /></svg>
      </button>
      <button type="button" className="spatial-icon-button is-primary" aria-label="Xong" title="Xong" disabled={disabled || !zoneId || submitted || Boolean(drag)} onClick={() => { if (zoneId && !submitted) { setSubmitted(true); onConfirm(zoneId); } }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
    </div>
    <p role="status" aria-live="polite" className="sr-only">{submitted ? feedback || "Đã gửi vị trí." : ""}</p>
    {!insideReady && <p className="sr-only">Chưa thể đặt trong hộp: thiếu lớp che thành hộp hoặc thông tin căn ảnh.</p>}
  </section>;
}

function OpenBoxFront({ assetId, polygon, bounds, ...assets }: Pick<RendererCommonProps, "assetUrls" | "assetBounds" | "assetRevisions" | "onAssetError"> & { assetId: string; polygon: readonly ScenePoint[]; bounds: VisualBounds }) {
  const clipId = useId().replaceAll(":", "");
  // Polygon and image share original coordinates; the viewBox crops exactly like ShapePicture.
  return <svg className="spatial-box-front" aria-hidden="true" style={{ left: `${BOX_RECT.x * 100}%`, top: `${BOX_RECT.y * 100}%`, width: `${BOX_RECT.width * 100}%`, height: `${BOX_RECT.height * 100}%` }} viewBox={`${bounds.left} ${bounds.top} ${bounds.right - bounds.left} ${bounds.bottom - bounds.top}`} preserveAspectRatio="xMidYMid meet">
    <defs><clipPath id={clipId}><polygon points={polygon.map((p) => `${p.x},${p.y}`).join(" ")} /></clipPath></defs>
    <image href={assets.assetUrls[assetId]} width="1" height="1" preserveAspectRatio="none" clipPath={`url(#${clipId})`} onError={() => assets.onAssetError?.(assetId, assets.assetUrls[assetId], assets.assetRevisions?.[assetId])} />
  </svg>;
}
