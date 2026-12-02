"use client";
import Link from "next/link";
import { AssessmentProfilePanel } from "../evaluation-profile/assessment-profile-panel";
import { RecommendationsPanel } from "../adaptive/recommendations-panel";
import { useState } from "react";
import type { ClassroomChildDetail } from "@lumikids/shared";
import type { GameLibraryApi } from "../game-library/api";
import type { ClassroomApi, ClassroomScope } from "./api";
import { ClassroomShell, ErrorBanner, Notice, Panel, StatusPill } from "./classroom-shell";
import {
  ageInYears,
  childStatusLabels,
  formatDate,
  formatDateOnly,
  formatDateTime,
  genderLabels,
  localToday,
} from "./format";
import { ChildAssessmentsPanel } from "./child-assessments-panel";
import { AdminLoginLockPanel, ChildLoginLockPanel } from "./child-login-lock-panel";
import { LoginCodeDialog } from "./login-code-dialog";
import { PlayHistoryTable } from "./play-history-table";
import { PlayHistoryFilterBar, playHistoryFilterKey } from "./play-history-filter-bar";
import type { PlayHistoryFilters } from "./play-history-filter-bar";
import { useClassroomSession } from "./use-classroom-session";
import { useResource } from "./use-resource";

export function TeacherChildPage({ classId, childId }: { classId: string; childId: string }) {
  const { session, loading, api, libraryApi, allowed, canIssueCodes, canAssign } = useClassroomSession("READ_OWN_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Tài khoản này không phụ trách lớp học.</Notice>;
  return <ChildResults key={`${session.user.userId}:${classId}:${childId}`} api={api} libraryApi={libraryApi} scope="teacher" classId={classId} childId={childId} canIssueCodes={canIssueCodes} canAssign={canAssign} />;
}

/** Admin, read-only: the same results page reached from the class detail. */
export function AdminChildPage({ classId, childId, fromDirectory }: { classId: string; childId: string; fromDirectory?: boolean }) {
  const { session, loading, api, libraryApi, allowed } = useClassroomSession("MANAGE_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Bạn chưa có quyền quản lý lớp học.</Notice>;
  return <ChildResults key={`${session.user.userId}:${classId}:${childId}`} api={api} libraryApi={libraryApi} scope="admin" classId={classId} childId={childId} canIssueCodes fromDirectory={fromDirectory} />;
}


function ChildResults({
  api,
  libraryApi,
  scope,
  classId,
  childId,
  canIssueCodes,
  canAssign = false,
  fromDirectory,
}: {
  api: ClassroomApi;
  libraryApi?: GameLibraryApi | null;
  scope: ClassroomScope;
  classId: string;
  childId: string;
  canIssueCodes: boolean;
  canAssign?: boolean;
  fromDirectory?: boolean;
}) {
  const classroom = useResource((signal) => (scope === "admin" ? api.adminClassroom(classId, signal) : api.myClassroom(classId, signal)), classId);
  const child = useResource((signal) => api.child(classId, childId, signal, scope), childId);
  const [page, setPage] = useState(1);
  const [historyFilters, setHistoryFilters] = useState<PlayHistoryFilters>({});
  const filterKey = playHistoryFilterKey(historyFilters);
  const history = useResource(
    (signal) => api.playHistory(classId, childId, page, signal, scope, historyFilters),
    `${childId}:${page}:${filterKey}`,
  );
  const [issuing, setIssuing] = useState(false);
  const back = fromDirectory ? { href: `/admin/children?class=${encodeURIComponent(classId)}`, label: "Quản lý trẻ" } : { href: `/${scope}/classrooms/${classId}`, label: classroom.data ? `Lớp ${classroom.data.className}` : "Lớp học" };
  if (!child.data)
    return (
      <ClassroomShell title="Hồ sơ trẻ" back={back}>
        {child.error ? <ErrorBanner message={child.error} onRetry={child.reload} /> : <p role="status">Đang tải…</p>}
      </ClassroomShell>
    );
  const profile: ClassroomChildDetail = child.data;
  const age = ageInYears(profile.dob, localToday());
  // A teacher issues codes only for a child enrolled in this class; Admin may issue for any active child.
  const activeChild = (scope === "admin" || profile.currentlyEnrolled) && profile.status === "ACTIVE" && classroom.data?.status === "ACTIVE";
  const canIssue = activeChild && canIssueCodes;
  return (
    <ClassroomShell
      title={profile.fullName}
      eyebrow={classroom.data ? `Lớp ${classroom.data.className}` : undefined}
      back={back}
      actions={
        <>
          {profile.status === "DISABLED" && <StatusPill tone="red">{childStatusLabels.DISABLED}</StatusPill>}
          {!profile.currentlyEnrolled && <StatusPill tone="slate">Đã chuyển lớp</StatusPill>}
          {activeChild && canAssign && <Link href={`/teacher/classrooms/${classId}/assignments/new?child=${childId}`} className="asset-button-primary">Giao bài cho trẻ</Link>}
          {canIssue && (
            <button type="button" className="asset-button-secondary" onClick={() => setIssuing(true)}>
              {profile.loginCodeIssuedAt ? "Cấp mã mới" : "Cấp mã đăng nhập"}
            </button>
          )}
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <Panel title="Thông tin">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-ink-soft">Ngày sinh</dt>
                <dd className="font-medium">
                  {formatDateOnly(profile.dob)}
                  {age === null ? "" : ` (${age} tuổi)`}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">Giới tính</dt>
                <dd className="font-medium">{genderLabels[profile.gender]}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Mã đăng nhập</dt>
                <dd className="font-medium">{profile.loginCodeIssuedAt ? `Cấp lúc ${formatDateTime(profile.loginCodeIssuedAt)}` : "Chưa có mã"}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Thời gian học lớp này</dt>
                <dd>
                  <ul className="font-medium">
                    {profile.periods.map((period) => (
                      <li key={period.startedAt}>
                        {formatDate(period.startedAt)} – {period.endedAt ? formatDate(period.endedAt) : "nay"}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          </Panel>
        </aside>
        <div className="min-w-0 space-y-6">
        {(scope === "admin" || profile.currentlyEnrolled) && (
          <AssessmentProfilePanel childId={childId} libraryApi={libraryApi} load={(signal) => api.assessmentProfile(childId, signal, scope === "teacher" ? classId : undefined)} loadTrend={(signal) => api.assessmentTrend(childId, signal, scope === "teacher" ? classId : undefined)} />
        )}
        {scope === "teacher" && profile.currentlyEnrolled && (
          <RecommendationsPanel
            childId={childId}
            load={(signal) => api.recommendations(classId, childId, signal)}
            action={(item) => (
              <Link
                href={adaptiveAssignmentHref(classId, childId, [item.activityId])}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line text-sm font-semibold text-ink hover:border-leaf"
              >
                {item.alreadyAssigned ? "Giao lại" : "Giao hoạt động này"}
              </Link>
            )}
            actionAll={(items) => (
              <Link href={adaptiveAssignmentHref(classId, childId, items.map((item) => item.activityId))} className="asset-button-primary inline-flex min-h-11 items-center">
                Giao cả {items.length} hoạt động
              </Link>
            )}
          />
        )}
        <Panel title="Kết quả chơi" description="Gồm các lượt chơi trong thời gian trẻ học lớp này; lượt ở nhà chỉ hiện khi phụ huynh đồng ý chia sẻ. Lượt bỏ dở không chấm.">
          <PlayHistoryFilterBar
            value={historyFilters}
            onChange={(next) => {
              setHistoryFilters(next);
              setPage(1);
            }}
          />
          {history.error && <ErrorBanner message={history.error} onRetry={history.reload} />}
          {history.loading && !history.data && <p role="status" className="text-sm">Đang tải lịch sử…</p>}
          {history.data && history.data.pagination.total === 0 && (
            <p className="text-sm text-ink-soft">
              {filterKey.replaceAll("|", "")
                ? "Không có lượt chơi nào khớp bộ lọc."
                : "Trẻ chưa chơi trò nào trong thời gian học lớp này."}
            </p>
          )}
          {history.data && history.data.pagination.total > 0 && (
            <PlayHistoryTable data={history.data} loading={history.loading} page={page} onPage={setPage} />
          )}
        </Panel>
        {scope === "teacher" && <ChildAssessmentsPanel api={api} classId={classId} childId={childId} />}
        {scope === "teacher" && profile.currentlyEnrolled && (
          <ChildLoginLockPanel
            loadKey={`teacher-lock:${classId}:${childId}`}
            load={(signal) => api.teacherChildLoginLock(classId, childId, signal)}
            lock={(reason) => api.lockChildLoginAsTeacher(classId, childId, reason)}
            unlock={() => api.unlockChildLoginAsTeacher(classId, childId)}
          />
        )}
        {scope === "admin" && <AdminLoginLockPanel api={api} childId={childId} />}
        </div>
      </div>
      {issuing && classroom.data && (
        <LoginCodeDialog
          api={api}
          classId={classId}
          className={classroom.data.className}
          issue={scope === "admin" ? () => api.issueChildCodeAsAdmin(childId) : undefined}
          child={profile}
          onClose={() => setIssuing(false)}
          onIssued={(issued) => child.replace({ ...profile, loginCodeIssuedAt: issued.issuedAt })}
        />
      )}
    </ClassroomShell>
  );
}

/** The adaptive assignment for this child with the suggested activities already chosen (FR-4.2 → FR-5.3). */
function adaptiveAssignmentHref(classId: string, childId: string, activityIds: string[]) {
  const query = new URLSearchParams({ child: childId, activities: activityIds.join(",") });
  return `/teacher/classrooms/${classId}/assignments/new?${query}`;
}
