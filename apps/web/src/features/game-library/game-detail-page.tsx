"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { matchingColorAgeGroupId } from "@lumikids/shared";
import type { AgeGroup, SavedGameDetail } from "@lumikids/shared";
import { StaffPage } from "@/components/staff-shell";
import { Notice } from "../classrooms/classroom-shell";
import { GamePreview } from "../game-preview/game-preview";
import { GameLibraryApi, libraryError } from "./api";
import { useLibrarySession } from "./use-library-session";
import { difficultyLabels, gameTypeLabels } from "./library-page";

export function GameDetailPage({
  versionId,
  admin = false,
}: {
  versionId: string;
  admin?: boolean;
}) {
  const { session, loading, api } = useLibrarySession();
  if (loading || !session || !api)
    return (
      <Notice>
        Đang kiểm tra phiên đăng nhập…
      </Notice>
    );
  if (
    !session.user.permissions.includes("READ_GAMES") ||
    (admin && !session.user.permissions.includes("MANAGE_ALL_GAMES"))
  )
    return (
      <Notice>Bạn chưa có quyền truy cập kho trò chơi này.</Notice>
    );
  return (
    <DetailContent
      key={`${session.user.userId}:${versionId}`}
      api={api}
      versionId={versionId}
      base={admin ? "/admin/games" : "/teacher/games"}
      areaLabel={admin ? "Quản trị" : "Giáo viên"}
      areaHref={admin ? "/admin" : "/teacher/classrooms"}
      userId={session.user.userId}
      manageAll={session.user.permissions.includes("MANAGE_ALL_GAMES")}
      canSave={session.user.permissions.includes("SAVE_GAMES")}
    />
  );
}
function DetailContent({
  api,
  versionId,
  base,
  areaLabel,
  areaHref,
  userId,
  manageAll,
  canSave,
}: {
  api: GameLibraryApi;
  versionId: string;
  base: string;
  areaLabel: string;
  areaHref: string;
  userId: string;
  manageAll: boolean;
  canSave: boolean;
}) {
  const [game, setGame] = useState<SavedGameDetail | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [loaded, setLoaded] = useState<{
    api: GameLibraryApi;
    versionId: string;
    retry: number;
  } | null>(null);
  const busy =
    !loaded ||
    loaded.api !== api ||
    loaded.versionId !== versionId ||
    loaded.retry !== retry;
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => {
    const abort = new AbortController();
    api
      .detail(versionId, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) {
          setGame(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setError(libraryError(failure));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded({ api, versionId, retry });
      });
    return () => abort.abort();
  }, [api, versionId, retry]);
  const reader = useMemo(() => api.reader(versionId), [api, versionId]);
  async function changeStatus() {
    if (!game || statusBusy) return;
    const status = game.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    if (
      status === "ARCHIVED" &&
      !window.confirm(
        "Chuyển trò chơi sang lưu trữ? Trò sẽ được ẩn khỏi kho chung và có thể khôi phục sau.",
      )
    )
      return;
    const abort = new AbortController();
    operation.current = abort;
    setStatusBusy(true);
    setStatusError("");
    try {
      const result = await api.status(versionId, status, abort.signal);
      if (!abort.signal.aborted) setGame(result);
    } catch (failure) {
      if (!abort.signal.aborted) setStatusError(libraryError(failure));
    } finally {
      if (!abort.signal.aborted) setStatusBusy(false);
    }
  }
  return (
    <StaffPage
      topbarBack={{ href: base, label: "Kho trò chơi" }}
      topbarBreadcrumbs={[
        { label: areaLabel, href: areaHref },
        { label: "Kho trò chơi", href: base },
        { label: game?.name ?? "Chi tiết trò chơi" },
      ]}
    >
      <main className="text-ink">
        <div className="min-w-0">
          {busy && !game ? (
            <p className="p-10 text-center text-sm text-ink-soft" role="status">
              Đang mở trò chơi…
            </p>
          ) : error ? (
            <div role="alert" className="asset-error">
              {error}
              <button
                className="asset-button-secondary ml-3"
                onClick={() => setRetry((n) => n + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : (
            game && (
              <>
                <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h1 className="min-w-0 break-words font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                    {game.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-leaf-soft px-3 py-1 text-xs font-semibold text-leaf">
                      {gameTypeLabels[game.gameType]}
                    </span>
                    <span className="rounded-full bg-sun-soft px-3 py-1 text-xs font-semibold text-[#805b13]">
                      {difficultyLabels[game.difficulty]}
                    </span>
                    {game.ageGroup && (
                      <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-ink-soft">
                        {game.ageGroup.name}
                      </span>
                    )}
                  </div>
                </header>
                {game.status === "ARCHIVED" && (
                  <p className="mb-4 rounded-xl bg-sun-soft px-4 py-3 text-sm text-[#805b13]">
                    Đang lưu trữ (ẩn khỏi kho chung).
                  </p>
                )}
                <GamePreview
                  content={game.content}
                  assetReader={reader}
                  backHref={base}
                  backLabel="Kho trò chơi"
                  controlsPosition="after"
                />
                <section className="mt-4 rounded-lg border border-line bg-paper p-3 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        Thông tin trò chơi
                      </h2>
                      <p className="mt-1 text-xs text-ink-soft">
                        {game.activityName} · v{game.versionNumber} · {game.creatorName} ·{" "}
                        {new Date(game.createdAt).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                    {(manageAll || (canSave && game.createdBy === userId)) && (
                      <button
                        className="asset-button-secondary"
                        data-action={game.status === "ACTIVE" ? "archive" : "restore"}
                        disabled={statusBusy}
                        onClick={() => void changeStatus()}
                      >
                        {statusBusy
                          ? "Đang cập nhật…"
                          : game.status === "ACTIVE"
                            ? "Lưu trữ"
                            : "Khôi phục"}
                      </button>
                    )}
                  </div>
                  {statusError && (
                    <p role="alert" className="asset-error mt-4">
                      {statusError}
                    </p>
                  )}
                  <AgeGroupField
                    api={api}
                    game={game}
                    canEdit={manageAll || (canSave && game.createdBy === userId)}
                    onSaved={setGame}
                  />
                  {game.description && (
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                      {game.description}
                    </p>
                  )}
                  {game.criterions.length > 0 && (
                    <>
                      <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-ink-soft">Chỉ số</h3>
                      <ul className="mt-2 grid gap-2.5 md:grid-cols-2">
                        {game.criterions.map((c) => (
                          <li
                            className="rounded-xl bg-leaf-soft/70 px-3.5 py-2.5 text-sm leading-5 text-ink"
                            key={c.criterionCode}
                          >
                            <span className="font-semibold text-leaf">
                              Chuẩn {c.skillCode} · CS {c.criterionCode}
                            </span>
                            <p className="mt-0.5 text-xs text-ink-soft">{c.description}</p>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <details className="mt-4 rounded-xl border border-line px-4 py-3">
                    <summary className="cursor-pointer text-sm font-semibold">
                      Lời hướng dẫn
                    </summary>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">
                      {game.content.instruction}
                    </p>
                  </details>
                </section>
              </>
            )
          )}
        </div>
      </main>
    </StaffPage>
  );
}

/** The game's age group; its owner (or an admin) sets it. Games without one cannot be assigned (R-01). */
function AgeGroupField({
  api,
  game,
  canEdit,
  onSaved,
}: {
  api: GameLibraryApi;
  game: SavedGameDetail;
  canEdit: boolean;
  onSaved: (game: SavedGameDetail) => void;
}) {
  const [groups, setGroups] = useState<AgeGroup[]>([]);
  const [value, setValue] = useState(game.ageGroup?.ageGroupId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!canEdit) return;
    const abort = new AbortController();
    api
      .ageGroups(abort.signal)
      .then((list) => {
        if (!abort.signal.aborted) setGroups(list);
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setError(libraryError(failure));
      });
    return () => abort.abort();
  }, [api, canEdit]);
  async function save() {
    if (busy || !value || value === game.ageGroup?.ageGroupId) return;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      onSaved(await api.setAgeGroup(game.versionId, value));
      setDone(true);
    } catch (failure) {
      setError(libraryError(failure));
    } finally {
      setBusy(false);
    }
  }
  if (!canEdit && game.ageGroup) return null;
  if (game.ageGroup && matchingColorAgeGroupId(game.content))
    return <p className="mt-4 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-soft">Số màu của trò này dành riêng cho {game.ageGroup.name}. Muốn giao cho nhóm tuổi khác, hãy tạo trò mới.</p>;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3">
      <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Nhóm tuổi</span>
      {!canEdit ? (
        <span className="text-sm text-[#8a5a00]">Chưa chọn nhóm tuổi</span>
      ) : (
        <>
          <label className="sr-only" htmlFor="game-age-group">Nhóm tuổi</label>
          <select id="game-age-group" className="asset-input w-auto" value={value} onChange={(event) => { setValue(event.target.value); setDone(false); }} disabled={busy}>
            <option value="" disabled>Chọn nhóm tuổi</option>
            {groups.map((group) => (
              <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>
            ))}
          </select>
          <button type="button" className="asset-button-primary" disabled={busy || !value || value === game.ageGroup?.ageGroupId} onClick={() => void save()}>
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
          {done && <span role="status" className="text-xs font-semibold text-leaf">Đã lưu</span>}
        </>
      )}
      {error && <p role="alert" className="asset-error w-full">{error}</p>}
    </div>
  );
}
