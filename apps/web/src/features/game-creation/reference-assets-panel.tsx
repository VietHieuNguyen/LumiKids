"use client";
import { useId, useMemo, useState } from "react";
import type { AssetReadUrl } from "../game-assets/types";
import {
  filterReferenceAnimals,
  filterReferenceEnvironments,
  habitatLabel,
} from "./reference-assets";
import type { ReferenceAssetCatalog } from "./reference-assets";

type ReferenceTab = "ANIMALS" | "ENVIRONMENTS";

function ReferencePicture({
  image,
  name,
  onRefresh,
}: {
  image: AssetReadUrl | null;
  name: string;
  onRefresh?: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!image || image.url === failedUrl) {
    return (
      <span
        className="grid h-20 w-full place-items-center rounded-lg bg-cream text-2xl text-ink-soft"
        aria-label={`Chưa có ảnh xem trước cho ${name}`}
      >
        ▧
      </span>
    );
  }
  // Presigned URL validated by parseAssetReadUrl; never rewrite signed parameters.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-20 w-full rounded-lg bg-cream object-contain p-1"
      onError={() => {
        setFailedUrl(image.url);
        if (Date.parse(image.expiresAt) <= Date.now()) onRefresh?.();
      }}
    />
  );
}

/**
 * Strictly read-only visual catalog of ACTIVE animals and environments in the system.
 * Shown for CLASSIFICATION and MATCHING so teachers know exact available items while writing prompts;
 * it intentionally has no selection controls and never replaces or edits the prompt.
 */
export function ReferenceAssetsPanel({
  gameType,
  catalog,
  loading,
  error,
  onRetry,
}: {
  gameType: "CLASSIFICATION" | "MATCHING";
  catalog: ReferenceAssetCatalog | null;
  loading: boolean;
  error: string;
  onRetry?: () => void;
}) {
  const [tab, setTab] = useState<ReferenceTab>("ANIMALS");
  const [query, setQuery] = useState("");
  const searchId = useId();
  const animals = useMemo(
    () => filterReferenceAnimals(catalog?.animals ?? [], query),
    [catalog, query],
  );
  const environments = useMemo(
    () => filterReferenceEnvironments(catalog?.environments ?? [], query),
    [catalog, query],
  );
  const animalCount = catalog?.animals.length ?? 0;
  const environmentCount = catalog?.environments.length ?? 0;

  return (
    <section
      className="mt-5 rounded-2xl border border-line bg-cream/40 p-4"
      aria-label="Học liệu con vật và môi trường có sẵn để tham khảo"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">
            Học liệu có sẵn trong hệ thống{" "}
            <span className="font-normal text-ink-soft">· chỉ để tham khảo</span>
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-soft">
            Xem chính xác các con vật và môi trường đang có trong kho để viết mô tả phía trên
            (không chọn hình thay cho mô tả).
          </p>
        </div>
        {onRetry && !loading && (
          <button
            type="button"
            className="asset-text-button text-xs"
            onClick={onRetry}
          >
            Làm mới
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Nhóm học liệu tham khảo"
          className="inline-flex rounded-xl border border-line bg-paper p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ANIMALS"}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "ANIMALS"
                ? "bg-leaf text-white"
                : "text-ink-soft hover:text-ink"
            }`}
            onClick={() => setTab("ANIMALS")}
          >
            Con vật{catalog ? ` (${animalCount})` : ""}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ENVIRONMENTS"}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === "ENVIRONMENTS"
                ? "bg-leaf text-white"
                : "text-ink-soft hover:text-ink"
            }`}
            onClick={() => setTab("ENVIRONMENTS")}
          >
            Môi trường{catalog ? ` (${environmentCount})` : ""}
          </button>
        </div>
        <div className="min-w-44 flex-1">
          <label htmlFor={searchId} className="sr-only">
            Tìm nhanh học liệu tham khảo
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              tab === "ANIMALS"
                ? "Tìm con vật hoặc môi trường sống…"
                : "Tìm môi trường…"
            }
            className="asset-input min-h-9 py-1.5 text-xs"
          />
        </div>
      </div>

      {loading && (
        <p role="status" className="mt-3 text-xs text-ink-soft">
          Đang tải danh sách con vật và môi trường…
        </p>
      )}
      {error && (
        <div role="alert" className="asset-error mt-3 text-xs">
          <p>{error}</p>
          {onRetry && (
            <button
              type="button"
              className="asset-button-secondary mt-2"
              onClick={onRetry}
            >
              Tải lại danh mục
            </button>
          )}
        </div>
      )}

      {!loading && !error && catalog && tab === "ANIMALS" && (
        animals.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-paper p-4 text-center text-xs text-ink-soft">
            {query.trim()
              ? "Không tìm thấy con vật phù hợp với từ khóa."
              : "Kho chưa có học liệu con vật đang sử dụng."}
          </p>
        ) : (
          <ul
            aria-label="Danh sách con vật trong hệ thống"
            className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4"
          >
            {animals.map((animal) => (
              <li
                key={animal.id}
                className="rounded-xl border border-line bg-paper p-2"
              >
                <figure className="flex flex-col">
                  <ReferencePicture
                    image={animal.image}
                    name={animal.name}
                    onRefresh={onRetry}
                  />
                  <figcaption className="mt-2 text-xs font-semibold leading-snug text-ink">
                    {animal.name}
                  </figcaption>
                  {animal.habitats.length > 0 && (
                    <p className="mt-1 text-[11px] leading-4 text-ink-soft">
                      {animal.habitats.map(habitatLabel).join(" · ")}
                    </p>
                  )}
                  {gameType === "MATCHING" && animal.hasShadow && (
                    <span className="mt-1 inline-block w-fit rounded-md bg-leaf-soft px-1.5 py-0.5 text-[10px] font-medium text-leaf">
                      Có hình bóng
                    </span>
                  )}
                </figure>
              </li>
            ))}
          </ul>
        )
      )}

      {!loading && !error && catalog && tab === "ENVIRONMENTS" && (
        environments.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-paper p-4 text-center text-xs text-ink-soft">
            {query.trim()
              ? "Không tìm thấy môi trường phù hợp với từ khóa."
              : "Kho chưa có học liệu môi trường đang sử dụng."}
          </p>
        ) : (
          <ul
            aria-label="Danh sách môi trường trong hệ thống"
            className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4"
          >
            {environments.map((environment) => (
              <li
                key={environment.id}
                className="rounded-xl border border-line bg-paper p-2"
              >
                <figure className="flex flex-col">
                  <ReferencePicture
                    image={environment.image}
                    name={environment.name}
                    onRefresh={onRetry}
                  />
                  <figcaption className="mt-2 text-xs font-semibold leading-snug text-ink">
                    {environment.name}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}

