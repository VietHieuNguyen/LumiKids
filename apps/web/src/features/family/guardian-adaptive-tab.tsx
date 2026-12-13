"use client";
import { useState } from "react";
import Link from "next/link";
import type { FamilyChild, GameDifficulty, GameType, Recommendation } from "@lumikids/shared";
import { ActivityPicker, AllocationReview, overridesFor } from "../adaptive/adaptive-assignment";
import type { AllocationOverrides } from "../adaptive/adaptive-assignment";
import { classroomError, ClassroomApiError } from "../classrooms/api";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels } from "../game-library/labels";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import type { FamilyApi } from "./api";

const DIFF_PILL: Record<GameDifficulty, string> = {
  EASY: "bg-[#e7f4ea] text-[#1f5132]",
  MEDIUM: "bg-[#fbf2d8] text-[#7c5d14]",
  HARD: "bg-[#fbe8e5] text-[#9a342a]",
};

/**
 * Mục 2 — Luyện theo năng lực (giao diện tối giản cho phụ huynh):
 * - Gợi ý hôm nay (FR-4.2): thẻ gọn có icon, độ khó, bấm 1 chạm để xem & giao.
 * - Chọn chủ đề (FR-5.3 / BR-19): chọn 1–10 chủ đề, xem trước phiên bản theo ADAPT-1, đổi tay nếu muốn rồi mở cho con.
 */
export function GuardianAdaptiveTab({
  child,
  family,
  library,
  onCreated,
}: {
  child: FamilyChild;
  family: FamilyApi;
  library: GameLibraryApi;
  onCreated: () => void;
}) {
  const recs = useResource((signal) => family.recommendations(child.childId, signal), `guardian-recs:${child.childId}`);
  const activities = useResource((signal) => library.activities(signal), "guardian-adaptive-activities");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [overrides, setOverrides] = useState<AllocationOverrides>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneTitle, setDoneTitle] = useState<string | null>(null);

  const preview = useResource(
    reviewing && selectedIds.length
      ? (signal) => family.previewAdaptive(child.childId, selectedIds, signal)
      : null,
    `guardian-adaptive-preview:${child.childId}:${reviewing}:${selectedIds.join(",")}`,
  );

  const given =
    preview.data?.rows.filter((row) => overrides[`${row.childId}:${row.activityId}`] ?? row.versionId) ?? [];

  function startReview(ids: string[]) {
    if (!ids.length) return;
    setError("");
    setDoneTitle(null);
    setOverrides({});
    setSelectedIds(ids);
    setReviewing(true);
  }

  async function confirmAdaptive() {
    if (busy || preview.loading || !preview.data || !given.length) return;
    setBusy(true);
    setError("");
    const shortName = child.fullName.trim().split(/\s+/).pop() ?? "con";
    const title = `Luyện theo năng lực · ${shortName}`;
    try {
      await family.createAdaptive(child.childId, {
        title,
        activityIds: selectedIds,
        expectedRows: preview.data.rows.map(({childId, activityId, versionId, targetDifficulty}) =>
          ({childId, activityId, versionId, targetDifficulty})),
        dueAt: null,
        overrides: overridesFor(preview.data, overrides),
      });
      setDoneTitle(title);
      setReviewing(false);
      setSelectedIds([]);
      setOverrides({});
      onCreated();
      recs.reload();
    } catch (failure) {
      if (failure instanceof ClassroomApiError && failure.code === "ASSIGNMENT_REVIEW_CHANGED") {
        setOverrides({});
        preview.reload();
        setError("Phân bổ đã thay đổi. Hãy xem lại phiên bản mới trước khi giao.");
      } else setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  const suggestedItems: Recommendation[] = recs.data?.recommendations ?? [];
  const unassignedRecs = suggestedItems.filter((item) => !item.alreadyAssigned);

  return (
    <div className="space-y-6">
      {doneTitle && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-leaf/30 bg-leaf-soft px-4 py-3 text-sm text-ink"
        >
          <span className="font-semibold text-leaf">✓ Đã mở bài luyện phù hợp cho con!</span>
          <Link href="/child/games" className="rounded-full bg-leaf px-3.5 py-1.5 text-xs font-bold text-paper">
            Mở góc chơi của con ▶
          </Link>
        </div>
      )}

      {/* Block 1: Today's AI-free ADAPT-1 recommendations */}
      <section className="space-y-3" aria-label="Gợi ý cho con">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">Gợi ý hôm nay</h3>
          {unassignedRecs.length > 1 && (
            <button
              type="button"
              onClick={() => startReview(unassignedRecs.map((item) => item.activityId))}
              className="rounded-full bg-leaf px-3.5 py-1.5 text-xs font-semibold text-paper hover:opacity-90"
            >
              Luyện cả {unassignedRecs.length} trò
            </button>
          )}
        </div>

        {recs.error && <ErrorBanner message={recs.error} onRetry={recs.reload} />}
        {recs.loading && !recs.data && <p role="status" className="text-sm text-ink-soft">Đang tìm trò phù hợp…</p>}
        {recs.data && !recs.data.ageGroup && (
          <p className="rounded-2xl bg-cream p-4 text-sm text-ink-soft">Chưa có gợi ý cho độ tuổi này.</p>
        )}
        {recs.data?.ageGroup && suggestedItems.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-cream/40 p-4 text-sm text-ink-soft">
            Kho chưa có trò đúng độ khó gợi ý. Bạn có thể chọn chủ đề bên dưới.
          </p>
        )}

        {suggestedItems.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-3">
            {suggestedItems.map((item) => (
              <li
                key={item.activityId}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-paper p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sun-soft text-leaf">
                    <GameSymbol type={item.gameType as GameType} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{item.activityName}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${DIFF_PILL[item.targetDifficulty]}`}>
                        {difficultyLabels[item.targetDifficulty]}
                      </span>
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink-soft">
                        {item.level === "LEVEL_0" ? "Mới" : `Mức ${item.level.replace("LEVEL_", "")}`}
                      </span>
                    </div>
                  </div>
                </div>
                {item.alreadyAssigned ? (
                  <Link
                    href="/child/games"
                    className="inline-flex min-h-9 items-center justify-center rounded-xl bg-leaf-soft px-3 text-xs font-bold text-leaf"
                  >
                    Đang mở · Chơi ngay ▶
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => startReview([item.activityId])}
                    className="min-h-9 rounded-xl border border-leaf bg-paper px-3 text-xs font-bold text-leaf transition hover:bg-leaf hover:text-paper"
                  >
                    Luyện trò này
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Block 2: Inline Review & Confirm (when reviewing selected activities) OR Activity Picker */}
      <section className="space-y-3 rounded-2xl border border-line bg-paper p-4 sm:p-5" aria-label="Tự chọn chủ đề luyện">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">
            {reviewing ? "Xác nhận bài luyện cho con" : "Tự chọn chủ đề"}
          </h3>
          {!reviewing && selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => startReview(selectedIds)}
              className="rounded-full bg-leaf px-4 py-1.5 text-xs font-bold text-paper"
            >
              Xem trò phù hợp ({selectedIds.length})
            </button>
          )}
        </div>

        {error && <ErrorBanner message={error} />}

        {!reviewing ? (
          <>
            {activities.error && <ErrorBanner message={activities.error} onRetry={activities.reload} />}
            {!activities.data && !activities.error && <p role="status" className="text-sm text-ink-soft">Đang tải chủ đề…</p>}
            {activities.data && (
              <ActivityPicker
                activities={activities.data}
                selected={selectedIds}
                onChange={(ids) => {
                  setDoneTitle(null);
                  setSelectedIds(ids);
                }}
              />
            )}
          </>
        ) : (
          <div className="space-y-4">
            {preview.error && <ErrorBanner message={preview.error} onRetry={preview.reload} />}
            {(!preview.data || preview.loading) && !preview.error && <p role="status" className="text-sm text-ink-soft">Đang chọn phiên bản phù hợp…</p>}
            {preview.data && !preview.loading && (
              <AllocationReview
                preview={preview.data}
                overrides={overrides}
                onChange={setOverrides}
                disabled={busy}
              />
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setReviewing(false);
                  setOverrides({});
                }}
                className="asset-button-secondary"
              >
                Chọn lại
              </button>
              <button
                type="button"
                disabled={busy || preview.loading || !preview.data || !given.length}
                onClick={() => void confirmAdaptive()}
                className="asset-button-primary"
              >
                {busy ? "Đang mở…" : `Mở cho con chơi (${given.length})`}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
