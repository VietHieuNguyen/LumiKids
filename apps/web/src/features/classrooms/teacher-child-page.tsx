"use client";
import Link from "next/link";
import { useState } from "react";
import type { ClassroomChildDetail } from "@lumikids/shared";
import { StaffPage } from "@/components/staff-shell";
import { AssessmentProfilePanel, type AssessmentView } from "../evaluation-profile/assessment-profile-panel";
import { RecommendationsPanel } from "../adaptive/recommendations-panel";
import type { GameLibraryApi } from "../game-library/api";
import type { ClassroomApi, ClassroomScope } from "./api";
import { ErrorBanner, Notice, Panel, StatusPill } from "./classroom-shell";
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

type TeacherChildTab = "overview" | "trend" | "criteria" | "history" | "adaptive" | "notes" | "info";
const assessmentTabs: readonly TeacherChildTab[] = ["overview", "trend", "criteria"];

const relationshipLabels: Record<"MOTHER" | "FATHER" | "GRANDPARENT" | "OTHER", string> = {
  MOTHER: "Mẹ",
  FATHER: "Bố",
  GRANDPARENT: "Ông/bà",
  OTHER: "Người giám hộ",
};

function displayClassName(name: string) {
  return /^lớp\s/i.test(name.trim()) ? name.trim() : `Lớp ${name.trim()}`;
}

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
  const [tab, setTab] = useState<TeacherChildTab>("overview");
  const [page, setPage] = useState(1);
  const [historyFilters, setHistoryFilters] = useState<PlayHistoryFilters>({});
  const filterKey = playHistoryFilterKey(historyFilters);
  const history = useResource(
    tab === "history"
      ? (signal) => api.playHistory(classId, childId, page, signal, scope, historyFilters)
      : null,
    `${childId}:${page}:${tab === "history"}:${filterKey}`,
  );
  const loginLock = useResource(
    scope === "admin" ? (signal) => api.childLoginLock(childId, signal)
      : (signal) => api.teacherChildLoginLock(classId, childId, signal),
    `${scope}:${classId}:${childId}`,
  );
  const [issuing, setIssuing] = useState(false);

  const classNameLabel = classroom.data ? displayClassName(classroom.data.className) : "Lớp học";
  const back = fromDirectory
    ? { href: `/admin/children?class=${encodeURIComponent(classId)}`, label: "Quay lại" }
    : { href: `/${scope}/classrooms/${classId}`, label: "Quay lại" };

  if (child.error || !child.data)
    return (
      <StaffPage
        topbarBack={back}
        topbarBreadcrumbs={[
          { label: scope === "admin" ? "Quản trị" : "Giáo viên", href: scope === "admin" ? "/admin" : "/teacher/classrooms" },
          { label: classNameLabel, href: back.href },
          { label: "Hồ sơ trẻ" },
        ]}
      >
        <main className="classroom-workspace mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          {child.error ? <ErrorBanner message={child.error} onRetry={child.reload} /> : <p role="status">Đang tải…</p>}
        </main>
      </StaffPage>
    );

  const profile: ClassroomChildDetail = child.data;
  const age = ageInYears(profile.dob, localToday());
  // A teacher issues codes only for a child enrolled in this class; Admin may issue for any active child.
  const activeChild = (scope === "admin" || profile.currentlyEnrolled) && profile.status === "ACTIVE" && classroom.data?.status === "ACTIVE";
  const canIssue = activeChild && canIssueCodes;

  const breadcrumbs = fromDirectory
    ? [
        { label: "Quản trị", href: "/admin" },
        { label: "Quản lý trẻ", href: `/admin/children?class=${encodeURIComponent(classId)}` },
        { label: profile.fullName },
      ]
    : [
        { label: scope === "admin" ? "Quản trị" : "Giáo viên", href: scope === "admin" ? "/admin/classrooms" : "/teacher/classrooms" },
        { label: classNameLabel, href: `/${scope}/classrooms/${classId}` },
        { label: profile.fullName },
      ];

  const showAssessment = scope === "admin" || profile.currentlyEnrolled;
  const tabs: { id: TeacherChildTab; label: string }[] = [
    ...(showAssessment ? [
      { id: "overview" as const, label: "Tổng quan" },
      { id: "trend" as const, label: "Xu hướng" },
      { id: "criteria" as const, label: "Chỉ số" },
    ] : []),
    { id: "history", label: "Lịch sử chơi" },
    ...(scope === "teacher" && profile.currentlyEnrolled ? [{ id: "adaptive" as const, label: "Gợi ý & Độ khó" }] : []),
    ...(scope === "teacher" ? [{ id: "notes" as const, label: "Nhận xét" }] : []),
    { id: "info", label: "Thông tin & Mã" },
  ];
  const guardianNames = profile.guardians.map((guardian) => `${guardian.fullName} (${relationshipLabels[guardian.relationship]})`);
  const teacherNames = profile.teachers.map((teacher) => teacher.fullName);

  return (
    <StaffPage topbarBack={back} topbarBreadcrumbs={breadcrumbs}>
      <main className="classroom-workspace mx-auto max-w-6xl space-y-5 px-4 pb-16 pt-5 sm:px-6">
        {/* Compact single-row tab bar + teacher actions (full width, no cramped left column) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Mục hồ sơ trẻ" className="overflow-x-auto">
            <div role="tablist" className="inline-flex gap-1.5 rounded-2xl border border-line bg-cream/60 p-1.5">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`min-h-9 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition ${
                      active
                        ? "bg-leaf text-paper shadow-sm"
                        : "text-ink-soft hover:bg-paper/70 hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            {profile.status === "DISABLED" && <StatusPill tone="red">{childStatusLabels.DISABLED}</StatusPill>}
            {!profile.currentlyEnrolled && <StatusPill tone="slate">Đã chuyển lớp</StatusPill>}
            {activeChild && canAssign && (
              <Link href={`/teacher/classrooms/${classId}/assignments/new?child=${childId}`} className="asset-button-primary">
                + Giao bài
              </Link>
            )}
            {loginLock.data?.loginLocked && <StatusPill tone="red">Đăng nhập bị khóa</StatusPill>}
            {canIssue && (
              <button type="button" className="asset-button-secondary" disabled={!loginLock.data || loginLock.data.loginLocked} onClick={() => setIssuing(true)}>
                {profile.loginCodeIssuedAt ? "Cấp mã mới" : "Cấp mã"}
              </button>
            )}
          </div>
        </div>

        {/* Header: who the child is, which class and school year, who is in charge, who the guardians are. */}
        <section aria-label="Thông tin trẻ" className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold [overflow-wrap:anywhere]">{profile.fullName}</h1>
              <p className="mt-1 text-sm text-ink-soft">
                {age === null ? "" : `${age} tuổi · `}{genderLabels[profile.gender]} · {profile.classroom.ageGroupName}
              </p>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-semibold text-ink-soft">Lớp</dt>
              <dd className="mt-1 font-semibold">{displayClassName(profile.classroom.className)}</dd>
              <dd className="text-xs text-ink-soft">Năm học {profile.classroom.schoolYearName}{profile.currentlyEnrolled ? "" : " · đã chuyển lớp"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-ink-soft">Giáo viên phụ trách</dt>
              <dd className="mt-1 font-semibold">{teacherNames.length ? teacherNames.join(", ") : "Chưa có"}</dd>
            </div>
            {scope === "admin" && (
              <div>
                <dt className="text-xs font-semibold text-ink-soft">Phụ huynh</dt>
                <dd className="mt-1 font-semibold">{guardianNames.length ? guardianNames.join(", ") : "Chưa liên kết"}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-semibold text-ink-soft">Mã đăng nhập</dt>
              <dd className="mt-1 font-semibold">{profile.loginCodeIssuedAt ? `Cấp ${formatDateTime(profile.loginCodeIssuedAt)}` : "Chưa cấp"}</dd>
            </div>
          </dl>
        </section>

        {/* Assessment views: one section per tab, so each stays readable on its own. */}
        {showAssessment && assessmentTabs.includes(tab) && (
          <AssessmentProfilePanel
            key={tab}
            childId={childId}
            view={tab as AssessmentView}
            libraryApi={libraryApi}
            load={(signal) => api.assessmentProfile(childId, signal, scope === "teacher" ? classId : undefined)}
            loadTrend={(signal) => api.assessmentTrend(childId, signal, scope === "teacher" ? classId : undefined)}
          />
        )}

        {tab === "history" && (
          <Panel title="Lịch sử chơi">
            <PlayHistoryFilterBar
              value={historyFilters}
              onChange={(next) => {
                setHistoryFilters(next);
                setPage(1);
              }}
            />
            {history.error && <ErrorBanner message={history.error} onRetry={history.reload} />}
            {history.loading && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
            {!history.loading && !history.error && history.data && history.data.pagination.total === 0 && (
              <p className="text-sm text-ink-soft">
                {filterKey.replaceAll("|", "")
                  ? "Không có lượt chơi nào khớp bộ lọc."
                  : "Chưa có lượt chơi nào."}
              </p>
            )}
            {!history.loading && !history.error && history.data && history.data.pagination.total > 0 && (
              <PlayHistoryTable data={history.data} loading={history.loading} page={page} onPage={setPage} />
            )}
          </Panel>
        )}

        {/* Tab 2: Gợi ý & Độ khó */}
        {tab === "adaptive" && scope === "teacher" && profile.currentlyEnrolled && (
          <RecommendationsPanel
            childId={childId}
            load={(signal) => api.recommendations(classId, childId, signal)}
            action={(item) => activeChild && canAssign && (
              <Link
                href={adaptiveAssignmentHref(classId, childId, [item.activityId])}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-line text-sm font-semibold text-ink hover:border-leaf"
              >
                {item.alreadyAssigned ? "Giao lại" : "Giao hoạt động"}
              </Link>
            )}
            actionAll={(items) => activeChild && canAssign && (
              <Link href={adaptiveAssignmentHref(classId, childId, items.map((item) => item.activityId))} className="asset-button-primary inline-flex min-h-10 items-center">
                Giao cả {items.length} hoạt động
              </Link>
            )}
          />
        )}

        {/* Tab 3: Nhận xét giáo viên */}
        {scope === "teacher" && profile.currentlyEnrolled && (
          <div hidden={tab !== "notes"}>
            <ChildAssessmentsPanel api={api} classId={classId} childId={childId} readOnly={!activeChild} />
          </div>
        )}

        {/* Tab 4: Thông tin & Mã đăng nhập */}
        {tab === "info" && (
          <div className="grid gap-5 md:grid-cols-2">
            <Panel title="Thông tin trẻ">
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
                  <dd className="font-medium">
                    {profile.loginCodeIssuedAt ? `Cấp lúc ${formatDateTime(profile.loginCodeIssuedAt)}` : "Chưa có mã"}
                  </dd>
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

            {scope === "teacher" && profile.currentlyEnrolled && (
              loginLock.data ? <ChildLoginLockPanel locked={loginLock.data.loginLocked} /> : null
            )}
            {scope === "admin" && <AdminLoginLockPanel api={api} childId={childId} onChanged={() => { loginLock.reload(); child.reload(); }} />}
          </div>
        )}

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
      </main>
    </StaffPage>
  );
}

/** The adaptive assignment for this child with the suggested activities already chosen (FR-4.2 → FR-5.3). */
function adaptiveAssignmentHref(classId: string, childId: string, activityIds: string[]) {
  const query = new URLSearchParams({ child: childId, activities: activityIds.join(",") });
  return `/teacher/classrooms/${classId}/assignments/new?${query}`;
}
