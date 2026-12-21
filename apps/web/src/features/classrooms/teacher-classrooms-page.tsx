"use client";
import Link from "next/link";
import type { ClassroomApi } from "./api";
import { ClassroomShell, ErrorBanner, Notice, StatusPill } from "./classroom-shell";
import { classroomStatusLabels } from "./format";
import { useClassroomSession } from "./use-classroom-session";
import { useResource } from "./use-resource";
import { ImprovementSurvey } from "../system-reviews/improvement-survey";

export function TeacherClassroomsPage() {
  const { session, loading, api, allowed } = useClassroomSession("READ_OWN_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Tài khoản này không phụ trách lớp học.</Notice>;
  return <TeacherClassrooms key={session.user.userId} api={api} />;
}

function displayClassName(name: string) {
  return /^lớp\s/i.test(name.trim()) ? name.trim() : `Lớp ${name.trim()}`;
}

function TeacherClassrooms({ api }: { api: ClassroomApi }) {
  const classrooms = useResource((signal) => api.myClassrooms(signal), "mine");
  // Current classes first; archived ones stay reachable for looking back at a past year.
  const sorted = [...(classrooms.data ?? [])].sort((a, b) => Number(a.status === "ARCHIVED") - Number(b.status === "ARCHIVED"));
  return (
    <ClassroomShell title="Lớp của tôi">
      {classrooms.error && <ErrorBanner message={classrooms.error} onRetry={classrooms.reload} />}
      {classrooms.loading && !classrooms.data && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {classrooms.data?.length === 0 && (
        <p className="rounded-2xl border border-line bg-paper p-8 text-center text-sm text-ink-soft">
          Chưa được phân công lớp nào.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((item) => (
          <li key={item.classId}>
            <Link
              href={`/teacher/classrooms/${item.classId}`}
              className="teacher-classroom-card group flex h-full flex-col gap-3 rounded-2xl border border-line bg-paper p-5 shadow-sm transition hover:border-leaf/50"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="break-words text-lg font-bold text-ink group-hover:text-leaf">
                  {displayClassName(item.className)}
                </span>
                {item.status === "ARCHIVED" && <StatusPill tone="slate">{classroomStatusLabels.ARCHIVED}</StatusPill>}
              </div>
              <span className="text-xs text-ink-soft">
                {item.ageGroup.name} · {item.schoolYear.name}
              </span>
              <div className="mt-auto flex items-center justify-between pt-2 text-sm font-semibold text-ink">
                <span>{item.childCount} trẻ</span>
                <span aria-hidden="true" className="text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-leaf">→</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {classrooms.data && !classrooms.loading && <ImprovementSurvey api={api} role="ROLE_TEACHER" />}
    </ClassroomShell>
  );
}
