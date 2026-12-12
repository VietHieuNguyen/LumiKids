"use client";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import type { ClassroomDetail } from "@lumikids/shared";
import type { ClassroomApi } from "./api";
import { AssignmentApi } from "./api";
import { AssignmentsPanel } from "./assignments-panel";
import { ClassroomShell, ErrorBanner, Notice, Panel, StatusPill, TabLinks } from "./classroom-shell";
import { ClassLoginLockPanel } from "./child-login-lock-panel";
import { ageInYears, childStatusLabels, classroomStatusLabels, genderLabels, localToday } from "./format";
import { FamilyRequestsPanel } from "./family-requests-panel";
import { GroupsPanel } from "./groups-panel";
import { useClassroomSession } from "./use-classroom-session";
import { useResource } from "./use-resource";
import { BatchOutcome, ClassroomBatchDialog } from "./classroom-batch-dialog";
import { RosterTools, useRoster } from "./roster-tools";

function displayClassName(name: string) {
  return /^lớp\s/i.test(name.trim()) ? name.trim() : `Lớp ${name.trim()}`;
}

export type ClassroomTab = "assignments" | "children" | "groups" | "families";

export function TeacherClassroomPage({ classId, tab }: { classId: string; tab: ClassroomTab }) {
  const { session, loading, api, allowed, canIssueCodes, canAssign, canInvite } = useClassroomSession("READ_OWN_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Tài khoản này không phụ trách lớp học.</Notice>;
  return (
    <TeacherClassroom
      key={`${session.user.userId}:${classId}`}
      api={api}
      classId={classId}
      tab={tab}
      canIssueCodes={canIssueCodes}
      canAssign={canAssign}
      canInvite={canInvite}
    />
  );
}

function TeacherClassroom({
  api,
  classId,
  tab,
  canIssueCodes,
  canAssign,
  canInvite,
}: {
  api: ClassroomApi;
  classId: string;
  tab: ClassroomTab;
  canIssueCodes: boolean;
  canAssign: boolean;
  canInvite: boolean;
}) {
  const classroom = useResource((signal) => api.myClassroom(classId, signal), classId);
  const [assignments] = useState(() => new AssignmentApi(api, classId));
  const back = { href: "/teacher/classrooms", label: "Lớp của tôi" };
  if (!classroom.data)
    return (
      <ClassroomShell
        title="Lớp học"
        topbarBack={back}
        topbarBreadcrumbs={[
          { label: "Giáo viên", href: "/teacher/classrooms" },
          { label: "Lớp của tôi", href: "/teacher/classrooms" },
        ]}
      >
        {classroom.error ? <ErrorBanner message={classroom.error} onRetry={classroom.reload} /> : <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      </ClassroomShell>
    );
  const data = classroom.data;
  const classTitle = displayClassName(data.className);
  const active = data.status === "ACTIVE";
  const base = `/teacher/classrooms/${classId}`;
  return (
    <ClassroomShell
      title={classTitle}
      eyebrow={`${data.ageGroup.name} · ${data.schoolYear.name}`}
      topbarBack={back}
      topbarBreadcrumbs={[
        { label: "Giáo viên", href: "/teacher/classrooms" },
        { label: "Lớp của tôi", href: "/teacher/classrooms" },
        { label: classTitle },
      ]}
      actions={
        <>
          {!active && <StatusPill tone="slate">{classroomStatusLabels.ARCHIVED}</StatusPill>}
          {active && canAssign && (
            <Link href={`${base}/assignments/new`} className="lumi-button-sun">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3v12M3 9h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
              Giao bài mới
            </Link>
          )}
        </>
      }
    >
      {classroom.error && <ErrorBanner message={classroom.error} onRetry={classroom.reload} />}
      <ClassLoginLockPanel api={api} classId={classId} />
      <TabLinks
        current={tab}
        tabs={[
          { id: "children", label: "Danh sách trẻ", href: `${base}?tab=children`, badge: data.children.length },
          { id: "assignments", label: "Bài đã giao", href: `${base}?tab=assignments` },
          { id: "groups", label: "Nhóm", href: `${base}?tab=groups` },
          ...(canInvite ? [{ id: "families", label: "Phụ huynh", href: `${base}?tab=families` }] : []),
        ]}
      />
      {tab === "assignments" && <AssignmentsPanel api={assignments} classId={classId} canAssign={canAssign && active} />}
      {tab === "children" && <ChildrenTab api={api} classroom={data} canIssueCodes={canIssueCodes} onChange={classroom.replace} />}
      {tab === "groups" && <GroupsPanel api={assignments} classroom={data} canEdit={canAssign && active} />}
      {tab === "families" && canInvite && <FamilyRequestsPanel key={classId} onRosterChange={classroom.reload} api={api} classId={classId} className={data.className} canEdit={active} />}
    </ClassroomShell>
  );
}

function ChildrenTab({
  api,
  classroom,
  canIssueCodes,
  onChange,
}: {
  api: ClassroomApi;
  classroom: ClassroomDetail;
  canIssueCodes: boolean;
  onChange: (value: ClassroomDetail) => void;
}) {
  const [bulk, setBulk] = useState(false);
  const roster = useRoster(classroom.children);
  const active = classroom.status === "ACTIVE";
  const today = localToday();
  const eligible = classroom.children.filter((child) => child.status === "ACTIVE" && !child.loginCodeIssuedAt);
  const [batchPeople, setBatchPeople] = useState<{ id: string; name: string }[]>([]);
  const withoutCode = eligible.length;
  return (
    <Panel
      title="Danh sách lớp"
      actions={withoutCode > 0 && active ? (
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="amber">{withoutCode} trẻ chưa có mã</StatusPill>
          {canIssueCodes && <button type="button" className="asset-button-primary" onClick={() => {
            setBatchPeople(eligible.map((child) => ({ id: child.childId, name: child.fullName })));
            setBulk(true);
          }}>Cấp mã hàng loạt</button>}
        </div>
      ) : undefined}
    >
      {classroom.children.length > 0 && <RosterTools {...roster} count={roster.children.length} />}
      {classroom.children.length === 0 ? (
        <p className="text-sm text-ink-soft">Lớp chưa có trẻ đang học.</p>
      ) : (
        <ul className="divide-y divide-line">
          {roster.children.map((child) => {
            const age = ageInYears(child.dob, today);
            return (
              <li key={child.childId}>
                <Link
                  href={`/teacher/classrooms/${classroom.classId}/children/${child.childId}`}
                  className="group flex items-center gap-3.5 rounded-xl px-2 py-3 transition hover:bg-cream/60"
                >
                  <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sun-soft font-display text-lg font-bold ring-1 ring-sun-edge/40">
                    {child.fullName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block break-words font-semibold text-ink group-hover:text-leaf">
                      {child.fullName}
                    </span>
                    <span className="block text-xs text-ink-soft">
                      {[age === null ? null : `${age} tuổi`, genderLabels[child.gender]].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {child.status === "DISABLED" && <StatusPill tone="red">{childStatusLabels.DISABLED}</StatusPill>}
                  {child.status === "ACTIVE" && !child.loginCodeIssuedAt && (
                    <StatusPill tone="amber">Chưa có mã</StatusPill>
                  )}
                  <span aria-hidden="true" className="text-sm font-semibold text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-leaf">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {classroom.children.length > 0 && roster.children.length === 0 && <p className="py-5 text-sm text-ink-soft">Không tìm thấy trẻ.</p>}
      {bulk && <ClassroomBatchDialog
        title={`Cấp mã cho trẻ ${displayClassName(classroom.className)}`}
        action="Cấp mã"
        people={batchPeople}
        description="Chỉ cấp cho trẻ chưa có mã. Mã chỉ hiện một lần."
        onClose={() => setBulk(false)}
        onConfirm={async (ids) => {
          const result = await api.issueInitialCodes(classroom.classId, ids);
          const issued = new Map(result.issued.map((item) => [item.childId, item.issuedAt]));
          onChange({ ...classroom, children: classroom.children.map((child) =>
            issued.has(child.childId) ? { ...child, loginCodeIssuedAt: issued.get(child.childId)! } : child,
          ) });
          return result;
        }}
        resultView={(result) => (
          <>
            <BatchOutcome people={batchPeople} completed={`Đã cấp mã cho ${result.issued.length} trẻ`} skipped={result.skipped} />
            {result.issued.length > 0 && <>
              <p className="mt-3 text-sm text-ink-soft">Mã chỉ hiện lần này. In thẻ trước khi đóng.</p>
              <button type="button" className="asset-button-primary mt-2" onClick={() => window.print()}>In {result.issued.length} thẻ đăng nhập</button>
              <LoginCodeCards className={classroom.className} items={result.issued} people={batchPeople} />
              {createPortal(
                <div className="login-code-print-document">
                  <LoginCodeCards className={classroom.className} items={result.issued} people={batchPeople} />
                </div>,
                document.body,
              )}
            </>}
          </>
        )}
      />}
    </Panel>
  );
}

function LoginCodeCards({ className, items, people }: {
  className: string;
  items: { childId: string; code: string }[];
  people: { id: string; name: string }[];
}) {
  const names = new Map(people.map((person) => [person.id, person.name]));
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.childId} className="break-inside-avoid rounded-xl border border-line p-3 text-center">
          <p className="text-xs text-ink-soft">LumiKids · {displayClassName(className)}</p>
          <p className="break-words font-semibold">{names.get(item.childId)}</p>
          <p className="my-1 select-all font-mono text-xl font-bold tracking-wider">{item.code}</p>
          <p className="text-xs text-ink-soft">Đăng nhập → Bé vào chơi → Nhập mã</p>
        </li>
      ))}
    </ul>
  );
}
