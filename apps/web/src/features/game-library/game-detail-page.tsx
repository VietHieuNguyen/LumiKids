"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
    <StaffPage><DetailContent
      key={`${session.user.userId}:${versionId}`}
      api={api}
      versionId={versionId}
      base={admin ? "/admin/games" : "/teacher/games"}
      userId={session.user.userId}
      manageAll={session.user.permissions.includes("MANAGE_ALL_GAMES")}
      canSave={session.user.permissions.includes("SAVE_GAMES")}
    /></StaffPage>
  );
}
function DetailContent({
  api,
  versionId,
  base,
  userId,
  manageAll,
  canSave,
}: {
  api: GameLibraryApi;
  versionId: string;
  base: string;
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
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-7 text-ink sm:px-6 sm:pt-9">
      <div className="min-w-0">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <Link className="inline-flex min-h-9 items-center gap-2 rounded-lg text-sm font-semibold text-leaf hover:text-ink" href={base}>
            ← Kho trò chơi
          </Link>
          {game && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-leaf-soft px-3 py-2 text-xs font-semibold text-leaf">
                {gameTypeLabels[game.gameType]}
              </span>
              <span className="rounded-full bg-sun-soft px-3 py-2 text-xs font-semibold text-[#805b13]">
                {difficultyLabels[game.difficulty]}
              </span>
            </div>
          )}
        </header>
        {busy && !game ? (
          <p className="p-10 text-center" role="status">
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
              <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-leaf">Học liệu · Chi tiết trò chơi</p>
              <h1 className="mb-5 break-words font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                {game.name}
              </h1>
              {game.status === "ARCHIVED" && (
                <p className="mb-4 rounded-xl bg-sun-soft p-4 text-sm text-[#805b13]">
                  Trò chơi đang được lưu trữ và đã ẩn khỏi kho chung.
                </p>
              )}
              <GamePreview
                content={game.content}
                assetReader={reader}
                backHref={base}
                backLabel="Kho trò chơi"
                controlsPosition="after"
              />
              <section className="mt-6 rounded-3xl border border-line bg-paper p-6">
                <div className="flex flex-wrap justify-between gap-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold">
                      Thông tin dành cho giáo viên
                    </h2>
                    <p className="mt-2 text-sm text-ink-soft">
                      {game.activityName} · Phiên bản {game.versionNumber} · Tạo bởi {game.creatorName} ·{" "}
                      {new Date(game.createdAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                  {(manageAll || (canSave && game.createdBy === userId)) && (
                    <button
                      className="asset-button-secondary"
                      disabled={statusBusy}
                      onClick={() => void changeStatus()}
                    >
                      {statusBusy
                        ? "Đang cập nhật…"
                        : game.status === "ACTIVE"
                          ? "Chuyển sang lưu trữ"
                          : "Khôi phục vào kho"}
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
                  <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                    {game.description}
                  </p>
                )}
                <h3 className="mt-6 text-sm font-bold">Chỉ số được chọn</h3>
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                  {game.criterions.map((c) => (
                    <li
                      className="rounded-xl bg-leaf-soft p-4 text-sm leading-6 text-ink"
                      key={c.criterionCode}
                    >
                      <strong>
                        Chuẩn {c.skillCode} · Chỉ số {c.criterionCode}
                      </strong>
                      <p>{c.description}</p>
                    </li>
                  ))}
                </ul>
                <details className="mt-5 rounded-xl border border-line p-4">
                  <summary className="cursor-pointer text-sm font-semibold">
                    Hướng dẫn đã lưu
                  </summary>
                  <p className="mt-3 text-sm leading-6">
                    {game.content.instruction}
                  </p>
                </details>
                <p className="mt-5 text-xs leading-5 text-ink-soft">
                  Lượt chơi thử không lưu kết quả của trẻ. Việc chọn chỉ số xác
                  định mục tiêu của trò chơi và chưa phải kết quả đánh giá.
                </p>
              </section>
            </>
          )
        )}
      </div>
    </main>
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
  return (
    <div className="mt-5 rounded-2xl border border-line bg-white p-4">
      <h3 className="text-sm font-bold">Nhóm tuổi</h3>
      {!canEdit ? (
        <p className="mt-1 text-sm text-ink-soft">{game.ageGroup?.name ?? "Chưa chọn nhóm tuổi — người tạo trò cần chọn trước khi giao bài."}</p>
      ) : (
        <>
          {!game.ageGroup && (
            <p className="mt-1 text-sm text-[#8a5a00]">Trò này chưa có nhóm tuổi nên chưa giao được cho trẻ. Hãy chọn một nhóm.</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="game-age-group">Nhóm tuổi</label>
            <select id="game-age-group" className="asset-input w-auto" value={value} onChange={(event) => { setValue(event.target.value); setDone(false); }} disabled={busy}>
              <option value="" disabled>Chọn nhóm tuổi</option>
              {groups.map((group) => (
                <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>
              ))}
            </select>
            <button type="button" className="asset-button-primary" disabled={busy || !value || value === game.ageGroup?.ageGroupId} onClick={() => void save()}>
              {busy ? "Đang lưu…" : "Lưu nhóm tuổi"}
            </button>
            {done && <span role="status" className="text-sm text-leaf">Đã lưu.</span>}
          </div>
          <p className="mt-2 text-xs leading-5 text-ink-soft">Đổi nhóm tuổi không tạo phiên bản mới; bài đã giao vẫn giữ nguyên.</p>
        </>
      )}
      {error && <p role="alert" className="asset-error mt-3">{error}</p>}
    </div>
  );
}
