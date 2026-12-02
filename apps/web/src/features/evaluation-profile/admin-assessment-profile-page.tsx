"use client";
import { ClassroomShell, Notice } from "../classrooms/classroom-shell";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { AssessmentProfilePanel } from "./assessment-profile-panel";

export function AdminAssessmentProfilePage({ childId }: { childId: string }) {
  const { session, loading, api, libraryApi, allowed } = useClassroomSession("MANAGE_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Bạn chưa có quyền quản lý lớp học.</Notice>;
  return (
    <ClassroomShell title="Hồ sơ trẻ" back={{ href: "/admin/children", label: "Quản lý trẻ" }}>
      <AssessmentProfilePanel key={`${session.user.userId}:${childId}`} childId={childId} libraryApi={libraryApi} load={(signal) => api.assessmentProfile(childId, signal)} loadTrend={(signal) => api.assessmentTrend(childId, signal)} />
    </ClassroomShell>
  );
}
