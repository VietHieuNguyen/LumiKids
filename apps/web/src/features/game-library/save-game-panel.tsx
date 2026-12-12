"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { catalogActivity, matchingColorAgeGroupId } from "@lumikids/shared";
import type { AgeGroup, GameDifficulty, SavedGameDetail, Skill } from "@lumikids/shared";
import type { GeneratedGame } from "../game-creation/types";
import { GameLibraryApi, libraryError } from "./api";

/**
 * Saves the reviewed game as a new version of its built-in activity. The activity (name) and the one
 * criterion it assesses come from the game type; the adult chooses the age group and may add a note.
 */
export function SaveGamePanel({
  api,
  game,
  difficulty,
  libraryHref,
  disabled,
  scope = "LIBRARY",
  defaultAgeGroupId,
  onSaved,
}: {
  api: GameLibraryApi;
  game: GeneratedGame;
  difficulty: GameDifficulty | null;
  libraryHref: string;
  disabled: boolean;
  scope?: "LIBRARY" | "FAMILY";
  defaultAgeGroupId?: string;
  onSaved?: (saved: SavedGameDetail) => void;
}) {
  const isFamily = scope === "FAMILY";
  const activity = catalogActivity(game.gameType);
  // The number of colours was chosen for one age group: only that group can be saved.
  const colorAgeGroupId = matchingColorAgeGroupId(game.gameContent);
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [ageGroups, setAgeGroups] = useState<AgeGroup[]>([]);
  const [ageGroupId, setAgeGroupId] = useState(defaultAgeGroupId ?? "");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState<SavedGameDetail | null>(null);
  const [loaded, setLoaded] = useState<{
    api: GameLibraryApi;
    retry: number;
  } | null>(null);
  const loading = !loaded || loaded.api !== api || loaded.retry !== retry;
  const [requestId] = useState(() => crypto.randomUUID());
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => {
    const abort = new AbortController();
    Promise.all([api.curriculum(abort.signal), api.ageGroups(abort.signal)])
      .then(([value, groups]) => {
        if (abort.signal.aborted) return;
        setSkills(value);
        setAgeGroups(groups);
        setCatalogError(!value.length ? "Danh mục Chuẩn và Chỉ số chưa được thiết lập."
          : groups.some((group) => !colorAgeGroupId || group.ageGroupId === colorAgeGroupId)
            ? "" : "Chưa có nhóm tuổi phù hợp. Vui lòng liên hệ quản trị viên để bổ sung danh mục.");
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setCatalogError(libraryError(failure));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded({ api, retry });
      });
    return () => abort.abort();
  }, [api, retry, colorAgeGroupId]);
  const criterion = skills
    .flatMap((skill) => skill.criterions)
    .find((entry) => entry.criterionCode === activity.criterionCode);
  const validAge = ageGroups.some((group) => group.ageGroupId === ageGroupId && (!colorAgeGroupId || group.ageGroupId === colorAgeGroupId));
  async function save() {
    if (busy || disabled || loading || catalogError || !validAge || !difficulty || !review || !ageGroupId || saved) return;
    const abort = new AbortController();
    operation.current = abort;
    setBusy(true);
    setError("");
    try {
      const result = await api.save(
        {
          saveRequestId: requestId,
          description,
          difficulty,
          ageGroupId,
          content: game.gameContent,
          previewToken: game.generation.preview.token,
          reviewConfirmed: true,
        },
        abort.signal,
      );
      if (!abort.signal.aborted) {
        setSaved(result);
        onSaved?.(result);
      }
    } catch (failure) {
      if (!abort.signal.aborted) setError(libraryError(failure));
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  }
  return (
    <section
      className="rounded-3xl border border-line bg-paper p-5 shadow-sm sm:p-7"
      aria-label="Lưu trò chơi vào kho"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf">
            {isFamily ? "Kho trò chơi gia đình" : "Kho trò chơi chung"}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-ink">
            {isFamily ? `Lưu “${activity.name}” cho con` : `Lưu phiên bản mới của “${activity.name}”`}
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            {isFamily
              ? "Chỉ lưu trong gia đình · Không tính điểm chỉ số."
              : `Trò chơi được lưu thành một phiên bản của hoạt động “${activity.name}”, số phiên bản tăng tự động và ghi “Tạo bởi” bạn. Mọi giáo viên có thể dùng lại.`}
          </p>
        </div>
        {!isFamily && (
          <Link href={libraryHref} className="asset-button-secondary">
            Mở kho →
          </Link>
        )}
      </div>
      {saved ? (
        <div role="status" className="mt-5 rounded-2xl bg-leaf-soft p-5 text-ink">
          <strong>Đã lưu “{saved.name}” {isFamily ? "vào kho gia đình." : "vào kho."}</strong>
          {!isFamily && (
            <>
              <p className="mt-2 text-sm">
                Nội dung, độ khó, nhóm tuổi và chỉ số đánh giá đã được lưu lại.
              </p>
              <Link className="asset-button-primary mt-4" href={`${libraryHref}/${saved.versionId}`}>
                Mở phiên bản đã lưu →
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          <fieldset disabled={busy || disabled} className="mt-5 space-y-4">
            {!isFamily && (
              <div className="rounded-2xl border border-line p-4 text-sm leading-6">
                <p>
                  <strong>Hoạt động:</strong> {activity.name}
                </p>
                <p>
                  <strong>Chỉ số đánh giá:</strong> Chỉ số {activity.criterionCode}
                  {criterion ? `. ${criterion.description}` : ""}
                </p>
              </div>
            )}
            {loading && <p role="status">Đang tải danh mục…</p>}
            {catalogError && (
              <div className="asset-error mt-3" role="alert">
                {catalogError}
                <button type="button" className="asset-text-button ml-3" onClick={() => setRetry((n) => n + 1)}>
                  Thử lại
                </button>
              </div>
            )}
            <label className="block text-sm font-semibold">
              {isFamily ? "Ghi chú ngắn" : "Ghi chú phiên bản"}{" "}
              <span className="font-normal text-ink-soft/70">· tùy chọn</span>
              <textarea
                className="asset-input mt-2"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                placeholder={isFamily ? "Ví dụ: Bé thích hình mèo…" : "Điểm khác của phiên bản này, cách hướng dẫn hoặc lưu ý khi tổ chức…"}
              />
            </label>
            {(!isFamily || !ageGroups.some((group) => group.ageGroupId === defaultAgeGroupId)) && (
              <div>
                <h3 className="text-sm font-bold" id="save-age-heading">
                  Nhóm tuổi <span className="text-berry">*</span>
                </h3>
                {!isFamily && (
                  <p className="mt-1 text-xs leading-5 text-ink-soft">
                    Chỉ giao được cho trẻ có tháng tuổi thuộc nhóm này tại ngày mở bài.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="save-age-heading">
                  {ageGroups.filter((group) => !colorAgeGroupId || group.ageGroupId === colorAgeGroupId).map((group) => (
                    <label
                      key={group.ageGroupId}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${ageGroupId === group.ageGroupId ? "border-leaf bg-leaf-soft text-ink" : "border-line text-ink-soft hover:bg-cream"}`}
                    >
                      <input
                        type="radio"
                        name="age-group"
                        className="h-4 w-4 accent-leaf"
                        checked={ageGroupId === group.ageGroupId}
                        onChange={() => setAgeGroupId(group.ageGroupId)}
                      />
                      {group.name}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <label className="flex cursor-pointer gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-6 text-[#805b13]">
              <input
                type="checkbox"
                checked={review}
                onChange={(e) => setReview(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-leaf"
              />
              <span>
                {isFamily
                  ? "Tôi đã xem thử trò chơi này cho con."
                  : `Tôi đã kiểm tra hình ảnh, hướng dẫn, đáp án và sự phù hợp với chỉ số ${activity.criterionCode}.`}
              </span>
            </label>
          </fieldset>
          {!difficulty && (
            <p className="mt-4 text-sm text-[#805b13]">
              Chọn độ khó Dễ, Trung bình hoặc Khó ở phía trên trước khi lưu.
            </p>
          )}
          {error && (
            <p role="alert" className="asset-error mt-4">
              {error}
            </p>
          )}
          <button
            type="button"
            className="lumi-button-sun mt-5"
            disabled={busy || disabled || loading || !!catalogError || !validAge || !difficulty || !review || !ageGroupId}
            onClick={() => void save()}
          >
            {busy ? "Đang lưu…" : isFamily ? "Lưu vào kho gia đình" : "Lưu phiên bản vào kho"}
          </button>
          {!isFamily && (
            <p className="mt-3 text-xs text-ink-soft">
              Lưu không gọi lại AI và không thay đổi lượt chơi hiện tại.
            </p>
          )}
        </>
      )}
    </section>
  );
}
