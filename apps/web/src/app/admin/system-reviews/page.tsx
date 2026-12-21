"use client";

import { useState } from "react";
import { reviewPageSchema, REVIEW_PAGE_SIZE } from "@lumikids/shared";
import { ClassroomShell, ErrorBanner, Notice, Panel } from "@/features/classrooms/classroom-shell";
import { useClassroomSession } from "@/features/classrooms/use-classroom-session";
import { useResource } from "@/features/classrooms/use-resource";
import type { ClassroomApi } from "@/features/classrooms/api";
import { Star } from "@/features/system-reviews/art";

export default function ReviewsPage() {
  const { session, loading, api, allowed } = useClassroomSession("MANAGE_USERS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Chỉ quản trị viên được xem các góp ý.</Notice>;
  return <Reviews key={session.user.userId} api={api} />;
}

function Reviews({ api }: { api: ClassroomApi }) {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useResource(
    async (signal) => reviewPageSchema.parse(await api.raw(`/admin/system-reviews?page=${page}`, { signal })),
    String(page),
  );
  const pages = Math.ceil((data?.total ?? 0) / REVIEW_PAGE_SIZE);

  return (
    <ClassroomShell title="Đánh giá hệ thống" actions={<button className="asset-button-secondary" disabled={loading} onClick={reload}>Làm mới</button>}>
      {loading ? <p role="status">Đang tải đánh giá…</p> : error ? <ErrorBanner message={error} onRetry={reload} /> : data && (
        <div className="grid gap-4">
          <section className="grid items-center gap-6 rounded-xl border border-line bg-paper p-5 sm:grid-cols-[1fr_2fr]" aria-label="Thống kê đánh giá">
            <div className="text-center">
              <h2>Điểm trung bình</h2>
              <div className="my-2 flex items-center justify-center gap-2 text-4xl font-bold">
                <Star size={34} />{data.average?.toFixed(1).replace(".", ",") ?? "—"}<span className="text-base font-normal text-ink-soft">/ 5</span>
              </div>
              <p className="text-ink-soft">{data.total} lượt đánh giá</p>
            </div>
            <div className="grid gap-1.5 text-sm">
              {[5, 4, 3, 2, 1].map((score) => {
                const count = data.counts[score - 1];
                return (
                  <div key={score} className="flex items-center gap-3">
                    <span>{score} sao</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${100 * count / (data.total || 1)}%` }} />
                    </div>
                    <span className="min-w-8 text-right tabular-nums">{count}</span>
                  </div>
                );
              })}
            </div>
          </section>
          <Panel title="Phản hồi của giáo viên và phụ huynh">
            {!data.total && <p className="text-ink-soft">Chưa có đánh giá nào.</p>}
            <ul className="divide-y divide-line">
              {data.items.map(({ userId, user, role, rating, updatedAt, comment }) => (
                <li key={userId} className="space-y-2 py-4 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="wrap-anywhere">{user.fullName}</strong>
                      <p className="text-xs text-ink-soft">{role === "ROLE_TEACHER" ? "Giáo viên" : "Phụ huynh"} · <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</time></p>
                    </div>
                    <div className="flex gap-0.5" role="img" aria-label={`${rating} sao`}>
                      {[1, 2, 3, 4, 5].map((value) => <Star key={value} filled={value <= rating} size={18} />)}
                    </div>
                  </div>
                  {comment ? <p className="whitespace-pre-wrap wrap-anywhere">{comment}</p> : <p className="text-sm italic text-ink-soft">Không có góp ý kèm theo.</p>}
                </li>
              ))}
            </ul>
            {(pages > 1 || page > 1) && (
              <nav className="flex flex-wrap items-center justify-center gap-3" aria-label="Phân trang đánh giá">
                <button className="asset-button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
                <span>Trang {page} / {pages}</span>
                <button className="asset-button-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Trang sau</button>
              </nav>
            )}
          </Panel>
        </div>
      )}
    </ClassroomShell>
  );
}
