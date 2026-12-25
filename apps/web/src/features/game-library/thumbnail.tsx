"use client";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { GameLibraryApi } from "./api";

import { observeThumbnail } from "./thumbnail-queue";

/** Delay both authorization and the actual bytes until a cover approaches the viewport. */
export function Thumbnail({
  api,
  versionId,
  id,
  fallback,
}: {
  api: GameLibraryApi;
  versionId: string;
  id: string;
  fallback: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [image, setImage] = useState<{ url: string; key: string; owner: GameLibraryApi } | null>(null);
  const key = versionId + "/" + id;
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let url: string | undefined;
    const stop = observeThumbnail(node, async (signal) => {
      const blob = await api.thumbnail(versionId, id, signal);
      if (signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ url, key, owner: api });
    });
    return () => {
      stop();
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, versionId, id, key]);
  return (
    <span ref={ref} className="grid size-full min-w-0 place-items-center overflow-hidden">
      {image?.key === key && image.owner === api ? (
        // eslint-disable-next-line @next/next/no-img-element -- private blob, already resized
        <img
          alt=""
          src={image.url}
          decoding="async"
          onError={() => setImage(null)}
          className="size-full min-h-0 object-contain transition group-hover:scale-105"
        />
      ) : (
        fallback
      )}
    </span>
  );
}
