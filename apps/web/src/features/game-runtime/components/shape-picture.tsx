"use client";
import { useId, useState } from "react";
import type { VisualBounds } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { GamePicture } from "./game-picture";

/** Crop in original image coordinates; uniform SVG scaling preserves the actual geometry. */
export function shapeCropViewBox(width: number, height: number, bounds: VisualBounds): string {
  return `${bounds.left * width} ${bounds.top * height} ${(bounds.right - bounds.left) * width} ${(bounds.bottom - bounds.top) * height}`;
}
type Props = Pick<RendererCommonProps, "assetUrls" | "assetBounds" | "assetRevisions" | "onAssetError"> & { assetId: string; label: string };
export function ShapePicture(props: Props) {
  const url = props.assetUrls[props.assetId];
  const revision = props.assetRevisions?.[props.assetId] ?? 0;
  if (!url || !(/^https?:\/\//i.test(url) || (url.startsWith("/") && !url.startsWith("//"))))
    return <GamePicture {...props} className="h-full w-full" />;
  return <ShapeImage key={`${url}:${revision}`} {...props} url={url} revision={revision} />;
}
function ShapeImage({ url, revision, ...props }: Props & { url: string; revision: number }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const clipId = `shape-clip-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  const bounds = props.assetBounds?.[props.assetId];
  function reportError() { setFailed(true); props.onAssetError?.(props.assetId, url, revision); }
  if (failed) return <span className="game-image-fallback">{props.label}</span>;
  if (bounds && size && size.width > 0 && size.height > 0) {
    const box = shapeCropViewBox(size.width, size.height, bounds);
    const [x, y, width, height] = box.split(" ").map(Number);
    if (width > 0 && height > 0) {
      return <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="shape-preserved-picture" role="img" aria-label={props.label}>
        <defs><clipPath id={clipId}><rect x={x} y={y} width={width} height={height} /></clipPath></defs>
        <image href={url} width={size.width} height={size.height} clipPath={`url(#${clipId})`} onError={reportError} />
      </svg>;
    }
  }
  // Read intrinsic dimensions only to preserve aspect ratio, never to infer an answer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={props.label} draggable={false} referrerPolicy="no-referrer" className="shape-preserved-picture" onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={reportError} />;
}
