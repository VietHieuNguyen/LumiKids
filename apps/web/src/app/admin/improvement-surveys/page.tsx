"use client";

import { useState } from "react";
import { SURVEY_PAGE_SIZE, surveyChoices, surveyReportSchema, type SurveyAudience } from "@lumikids/shared";
import { ClassroomShell, ErrorBanner, Notice, Panel } from "@/features/classrooms/classroom-shell";
import { useClassroomSession } from "@/features/classrooms/use-classroom-session";
import { useResource } from "@/features/classrooms/use-resource";
import type { ClassroomApi } from "@/features/classrooms/api";

export default function SurveyReportPage() {
  const { session, loading, api, allowed } = useClassroomSession("MANAGE_USERS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Chỉ quản trị viên được xem kết quả khảo sát.</Notice>;
  return <Report key={session.user.userId} api={api} />;
}

const groups: Record<SurveyAudience, string> = {
  guardian: "Phụ huynh", teacher: "Giáo viên", legacy: "Phiếu giáo viên cũ",
};

function Report({ api }: { api: ClassroomApi }) {
  const [audience, setAudience] = useState<SurveyAudience>("guardian");
  const choices = surveyChoices[audience === "teacher" ? "ROLE_TEACHER" : "ROLE_GUARDIAN"];
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useResource(
    async (signal) => surveyReportSchema.parse(await api.raw(`/admin/improvement-surveys?audience=${audience}&page=${page}`, { signal })),
    `${audience}:${page}`,
  );
  const pages = Math.ceil((data?.total ?? 0) / SURVEY_PAGE_SIZE);
  return (
    <ClassroomShell title="Khảo sát cải thiện"
      eyebrow={audience === "legacy" ? "Giáo viên đã trả lời bộ câu hỏi chung trước khi có khảo sát riêng." : "Chọn nhóm để xem thống kê và từng câu trả lời."}
      actions={<button className="asset-button-secondary" disabled={loading} onClick={reload}>Làm mới</button>}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm khảo sát">
        {(Object.keys(groups) as SurveyAudience[]).map((key) => (
          key !== "legacy" || data?.totals.legacy || audience === "legacy" ?
            <button key={key} type="button" aria-pressed={audience === key}
              className={audience === key ? "asset-button-primary" : "asset-button-secondary"}
              onClick={() => { setPage(1); setAudience(key); }}>
              {groups[key]}{data && ` (${data.totals[key]})`}
            </button> : null
        ))}
      </div>
      {loading ? <p role="status">Đang tải kết quả…</p> : error ? <ErrorBanner message={error} onRetry={reload} /> : data && (
        !data.total ? <Panel title="Chưa có câu trả lời"><p>Nhóm này chưa có phiếu khảo sát nào được gửi.</p></Panel> :
        <div className="grid min-w-0 gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-4">
              <Summary title={choices.easeTitle} labels={choices.ease} counts={data.counts.ease} total={data.total} />
              <Summary title={choices.usefulnessTitle} labels={choices.usefulness} counts={data.counts.usefulness} total={data.total} />
            </div>
            <Summary title="Ưu tiên cải thiện" labels={choices.priorities} counts={data.counts.priorities} total={data.total} multiple />
          </div>
          <Panel title="Câu trả lời gần đây" description="Sắp xếp theo thời gian gửi, mới nhất trước.">
            <ul className="divide-y divide-line">
              {data.items.map((item) => (
                <li key={item.id} className="grid min-w-0 gap-2 py-4 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{item.role === "ROLE_TEACHER" ? "Giáo viên" : "Phụ huynh"}</strong>
                    <time className="text-xs text-ink-soft" dateTime={item.answeredAt}>{new Date(item.answeredAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</time>
                  </div>
                  <div className="text-sm text-ink-soft">
                    <p>{choices.easeTitle} · {choices.ease[item.ease]}</p>
                    <p>{choices.usefulnessTitle} · {choices.usefulness[item.usefulness]}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">{item.priorities.map((key) => (
                    <span key={key} className="rounded-md bg-leaf-soft px-2 py-1 text-xs">{choices.priorities[key]}</span>
                  ))}</div>
                  {item.suggestion ? <p className="whitespace-pre-wrap wrap-anywhere">{item.suggestion}</p> :
                    <p className="text-sm italic text-ink-soft">Không có đề xuất bổ sung.</p>}
                </li>
              ))}
            </ul>
            {(pages > 1 || page > 1) && (
              <nav aria-label="Trang khảo sát" className="flex flex-wrap items-center justify-center gap-3">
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

function Summary({ title, labels, counts, total, multiple }: {
  title: string; labels: Record<string, string>; counts: Record<string, number>; total: number; multiple?: boolean;
}) {
  return (
    <Panel title={title} description={multiple ? "Mỗi phiếu có thể chọn nhiều mục. Tỷ lệ tính trên tổng số phiếu đã gửi." : undefined}>
      <ul className="grid gap-3">
        {Object.entries(labels).map(([key, label]) => {
          const count = counts[key] ?? 0;
          const percent = Math.round(count * 100 / total);
          return (
            <li key={key}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><span>{label}</span><span className="shrink-0 tabular-nums">{count} · {percent}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-leaf-soft">
                <div className="h-full rounded-full bg-[#168778]" style={{ width: `${percent}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
