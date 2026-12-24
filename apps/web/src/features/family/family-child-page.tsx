"use client";
import { FirstPlay } from "./first-play";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SHARING_CONSENT_VERSION, type FamilyChild } from "@lumikids/shared";
import { StaffPage } from "@/components/staff-shell";
import { classroomError } from "../classrooms/api";
import type { ClassroomApi } from "../classrooms/api";
import { ErrorBanner, Notice, Panel } from "../classrooms/classroom-shell";
import { ChildLoginLockPanel } from "../classrooms/child-login-lock-panel";
import { ageInYears, formatDate, formatDateOnly, formatDateTime, genderLabels, localToday } from "../classrooms/format";
import { LoginCodeDialog } from "../classrooms/login-code-dialog";
import { playHistoryFilterKey } from "../classrooms/play-history-filter-bar";
import type { PlayHistoryFilters } from "../classrooms/play-history-filter-bar";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { GameGenerationApi } from "../game-creation/api";
import type { GameLibraryApi } from "../game-library/api";
import { FamilyApi } from "./api";
import { SharingConsent } from "./sharing-consent";
import { GuardianGuide } from "./guardian-guide";
import { familyAge } from "./family-age";
import { ChildFormDialog } from "./child-form-dialog";
import { GuardianAdaptiveTab } from "./guardian-adaptive-tab";
import { GuardianFamilyGamesTab } from "./guardian-family-games-tab";
import { GuardianGameCatalog } from "./guardian-game-catalog";
import { GuardianResultsTab } from "./guardian-results-tab";
import { SupportAccessPanel } from "./support-access-panel";

export type GuardianTabId = "results" | "catalog" | "family-games" | "adaptive" | "info";

const GUARDIAN_TABS: readonly { id: GuardianTabId; label: string }[] = [
  { id: "results", label: "Kết quả" },
  { id: "catalog", label: "Kho trò chơi" },
  { id: "family-games", label: "Tạo trò riêng" },
  { id: "adaptive", label: "Luyện theo năng lực" },
  { id: "info", label: "Thông tin & Lớp" },
];

export function FamilyChildPage({
  childId,
  highlightAssignmentId = null,
  highlightNoteId = null,
  initialTab = null,
}: {
  childId: string;
  highlightAssignmentId?: string | null;
  highlightNoteId?: string | null;
  /** Tab named by a link (for example a class notification); an unknown name opens the default tab. */
  initialTab?: string | null;
}) {
  const { session, loading, api, libraryApi, unauthorized, allowed } = useClassroomSession("MANAGE_FAMILY");
  const accessToken = session?.accessToken;
  const generationApi = useMemo(
    () => (accessToken ? new GameGenerationApi(accessToken) : null),
    [accessToken],
  );
  if (loading || !session || !api || !libraryApi || !generationApi) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Khu vực này dành cho phụ huynh.</Notice>;
  return (
    <ChildDetail
      key={`${session.user.userId}:${childId}:${highlightAssignmentId ?? ""}:${highlightNoteId ?? ""}:${initialTab ?? ""}`}
      api={api}
      library={libraryApi}
      generationApi={generationApi}
      onUnauthorized={unauthorized}
      childId={childId}
      highlightAssignmentId={highlightAssignmentId}
      highlightNoteId={highlightNoteId}
      initialTab={initialTab}
    />
  );
}

function ChildDetail({
  api,
  library,
  generationApi,
  onUnauthorized,
  childId,
  highlightAssignmentId,
  highlightNoteId,
  initialTab,
}: {
  api: ClassroomApi;
  library: GameLibraryApi;
  generationApi: GameGenerationApi;
  onUnauthorized: () => void;
  childId: string;
  highlightAssignmentId: string | null;
  highlightNoteId: string | null;
  initialTab: string | null;
}) {
  const family = useMemo(() => new FamilyApi(api), [api]);
  const loginLock = useResource((signal) => family.childLoginLock(childId, signal), childId);
  const children = useResource((signal) => family.children(signal), "family-children");
  const child = children.data?.find((entry) => entry.childId === childId) ?? null;
  const starting = initialTab === "start" && child && !child.currentClass && !familyAge(child.dob).warning;
  const atHome = Boolean(child && !child.currentClass);

  const [tab, setTab] = useState<GuardianTabId>(
    GUARDIAN_TABS.find((item) => item.id === initialTab)?.id ?? (highlightAssignmentId ? "catalog" : "results"),
  );
  const [page, setPage] = useState(1);
  const [acceptedEnrollment, setAcceptedEnrollment] = useState<string | null>(null);
  const [historyFilters, setHistoryFilters] = useState<PlayHistoryFilters>({});
  const historyFilterKey = playHistoryFilterKey(historyFilters);
  const activities = useResource(child && !starting ? (signal) => family.activities(childId, signal) : null, `activities:${childId}`);
  const history = useResource(
    child && !starting && tab === "results"
      ? (signal) => family.playHistory(childId, page, signal, "LIBRARY", historyFilters)
      : null,
    `history:${childId}:${page}:${tab === "results"}:${historyFilterKey}`,
  );
  const notes = useResource(
    child && !starting && tab === "results" ? (signal) => family.teacherNotes(childId, signal) : null,
    `notes:${childId}:${tab === "results"}`,
  );

  const [dialog, setDialog] = useState<"edit" | "code" | null>(null);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const back = { href: "/family", label: "Quay lại" };

  const replaceChild = (next: FamilyChild) => {
    if (children.data) children.replace(children.data.map((entry) => (entry.childId === next.childId ? next : entry)));
  };

  if (!child)
    return (
      <StaffPage topbarBack={back}>
        <main className="classroom-workspace mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          {children.error ? (
            <ErrorBanner message={children.error} onRetry={children.reload} />
          ) : children.data ? (
            <p role="status" className="rounded-lg border border-line bg-paper p-4 text-sm text-ink-soft">
              Hồ sơ này không có trong danh sách con của bạn.
            </p>
          ) : (
            <p role="status">Đang tải…</p>
          )}
        </main>
      </StaffPage>
    );

  if (starting) {
    return <StaffPage topbarBack={back}><FirstPlay child={child} family={family} library={library} /></StaffPage>;
  }

  async function renewConsent(current: FamilyChild) {
    const sharing = current.currentClass?.sharing;
    if (busy || !sharing || acceptedEnrollment !== sharing.enrollmentId) return;
    setBusy(true);
    setActionError("");
    try {
      replaceChild(await family.renewConsent(current.childId, sharing.enrollmentId));
      setAcceptedEnrollment(null);
    } catch (failure) {
      setActionError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function leave(current: FamilyChild) {
    if (busy || !current.currentClass) return;
    if (!window.confirm(`Cho ${current.fullName} rời lớp ${current.currentClass.className}?`)) return;
    setBusy(true);
    setActionError("");
    try {
      replaceChild(await family.leaveClass(current.childId));
      activities.reload();
    } catch (failure) {
      setActionError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  const { warning } = familyAge(child.dob);
  const age = ageInYears(child.dob, localToday());
  const pending = child.joinRequests.filter((request) => request.status === "PENDING");
  const breadcrumbs = [
    { label: "Gia đình", href: "/family" },
    { label: "Con của tôi", href: "/family" },
    { label: child.fullName },
  ];

  return (
    <StaffPage topbarBack={back} topbarBreadcrumbs={breadcrumbs}>
      <main className="classroom-workspace mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        {actionError && <ErrorBanner message={actionError} />}

      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className="min-w-0 break-words font-display text-xl font-bold">{child.fullName}</h1>
        <GuardianGuide onNavigate={next => {
          setTab(next);
          requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-label="Mục dành cho phụ huynh"] [aria-selected="true"]')?.scrollIntoView({ block:"nearest", inline:"nearest" }));
        }} />
      </div>
      {warning && <aside className="mb-4 rounded-2xl bg-sun-soft px-4 py-3 text-sm leading-6">
        <strong>{warning}</strong>
        <p>Ngày sinh đã lưu: {formatDateOnly(child.dob)}. {atHome ? "Nếu nhập nhầm, bạn có thể sửa tại đây." : "Nếu ngày sinh chưa đúng, hãy nhờ giáo viên kiểm tra với nhà trường."}</p>
        {atHome && <button type="button" className="min-h-11 font-semibold text-leaf underline underline-offset-4" onClick={()=>setDialog("edit")}>Sửa ngày sinh</button>}
      </aside>}
      <nav aria-label="Mục dành cho phụ huynh" className="mb-5 overflow-x-auto">
        <div
          role="tablist"
          className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-cream/60 p-1.5 sm:min-w-0"
        >
          {GUARDIAN_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                data-guide={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`min-h-11 flex-auto whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition sm:flex-none ${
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

      {/* Tab 1: Kho trò chơi */}
      {tab === "catalog" && (
        <GuardianGameCatalog
          child={child}
          family={family}
          library={library}
          activities={activities.data ?? []}
          highlightAssignmentId={highlightAssignmentId}
          onActivitiesChanged={activities.reload}
          onOpenCode={atHome ? () => setDialog("code") : undefined}
        />
      )}

      {/* Tab 2: Tạo trò chơi riêng cho trẻ (Kho gia đình) */}
      {tab === "family-games" && (
        <GuardianFamilyGamesTab
          child={child}
          family={family}
          library={library}
          generationApi={generationApi}
          activities={activities.data ?? []}
          onActivitiesChanged={activities.reload}
          onUnauthorized={onUnauthorized}
        />
      )}

      {/* Tab 3: Luyện theo năng lực */}
      {tab === "adaptive" && (
        <GuardianAdaptiveTab
          child={child}
          family={family}
          library={library}
          onCreated={activities.reload}
        />
      )}

      {/* Tab 3: Kết quả */}
      {tab === "results" && (
        <GuardianResultsTab
          childId={childId}
          classKey={child.currentClass?.classId ?? "home"}
          family={family}
          library={library}
          notes={notes.data}
          notesLoading={notes.loading}
          notesError={notes.error}
          onRetryNotes={notes.reload}
          highlightNoteId={highlightNoteId}
          history={history.data}
          historyLoading={history.loading}
          historyError={history.error}
          onRetryHistory={history.reload}
          page={page}
          onPage={setPage}
          filters={historyFilters}
          onFilters={(next) => {
            setHistoryFilters(next);
            setPage(1);
          }}
        />
      )}

      {/* Tab 4: Thông tin & Lớp */}
      {tab === "info" && (
        <div className="grid gap-5 md:grid-cols-2">
          <Panel
            title="Thông tin của con"
            actions={
              atHome ? (
                <button type="button" className="asset-text-button text-xs" onClick={() => setDialog("edit")}>
                  Sửa
                </button>
              ) : undefined
            }
          >
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-ink-soft">Ngày sinh</dt>
                <dd className="font-medium">
                  {formatDateOnly(child.dob)}
                  {age === null ? "" : ` (${age} tuổi)`}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">Giới tính</dt>
                <dd className="font-medium">{genderLabels[child.gender]}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Mã đăng nhập</dt>
                <dd className="font-medium">
                  {child.currentClass
                    ? "Giáo viên lớp cấp mã"
                    : child.loginCodeIssuedAt
                      ? `Đã cấp (${formatDateTime(child.loginCodeIssuedAt)})`
                      : "Chưa có mã"}
                </dd>
              </div>
            </dl>
            {atHome && (
              <button type="button" className="asset-button-secondary mt-4 w-full" disabled={!loginLock.data || loginLock.data.loginLocked} onClick={() => setDialog("code")}>
                {child.loginCodeIssuedAt ? "Cấp mã mới" : "Cấp mã cho con"}
              </button>
            )}
          </Panel>

          <Panel title="Lớp học">
            {child.currentClass ? (
              <div className="space-y-3 text-sm">
                <p>
                  <span className="block font-semibold">{child.currentClass.className}</span>
                  <span className="text-ink-soft">
                    {child.currentClass.schoolYearName} · {child.currentClass.ageGroupName} · từ{" "}
                    {formatDate(child.currentClass.since)}
                  </span>
                </p>
                {child.currentClass.sharing?.version === "consent-v1" && (
                  <div className="space-y-3 border-t border-line pt-3">
                    <p>Quyền chia sẻ hiện chỉ áp dụng cho lớp này. Để nhà trường có thể chuyển lớp cho con, bạn có thể xác nhận phạm vi mới dưới đây.</p>
                    <SharingConsent
                      accepted={acceptedEnrollment === child.currentClass.sharing.enrollmentId}
                      onChange={(checked) => setAcceptedEnrollment(checked ? child.currentClass?.sharing?.enrollmentId ?? null : null)}
                      disabled={busy}
                    />
                    <button type="button" className="asset-button-primary w-full"
                      disabled={busy || acceptedEnrollment !== child.currentClass.sharing.enrollmentId}
                      onClick={() => void renewConsent(child)}>
                      Xác nhận chia sẻ trong trường
                    </button>
                  </div>
                )}
                {child.currentClass.sharing?.version === SHARING_CONSENT_VERSION && (
                  <p role="status">Bạn đã đồng ý chia sẻ hồ sơ, lịch sử chơi ở trường và ở nhà cùng kết quả đánh giá với giáo viên phụ trách, kể cả khi con chuyển lớp trong trường.</p>
                )}
                {child.currentClass.viaGuardianConsent ? (
                  <button
                    type="button"
                    className="asset-button-secondary w-full"
                    disabled={busy}
                    onClick={() => void leave(child)}
                  >
                    Rời lớp
                  </button>
                ) : (
                  <p className="text-xs text-ink-soft">Lớp do nhà trường quản lý.</p>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                {pending.length > 0 ? (
                  pending.map((request) => (
                    <p key={request.requestId} className="rounded-xl bg-sun-soft p-3 text-xs text-[#8a5a00]">
                      Đang chờ duyệt lớp <strong>{request.className}</strong> ({formatDate(request.requestedAt)}).
                    </p>
                  ))
                ) : (
                  <p className="text-ink-soft">Con chưa vào lớp.</p>
                )}
                <Link className="asset-button-secondary w-full" href={`/family/join?child=${child.childId}`}>
                  Nhập mã mời vào lớp
                </Link>
              </div>
            )}
          </Panel>

          <div className="md:col-span-2 grid gap-5 md:grid-cols-2">
            {loginLock.data && <ChildLoginLockPanel locked={loginLock.data.loginLocked} />}
            <SupportAccessPanel family={family} childId={childId} />
          </div>
        </div>
      )}

      {dialog === "edit" && (
        <ChildFormDialog
          family={family}
          child={child}
          onClose={() => setDialog(null)}
          onSaved={(next) => {
            setDialog(null);
            replaceChild(next);
          }}
        />
      )}
        {dialog === "code" && (
          <LoginCodeDialog
            className=""
            issue={() => family.issueLoginCode(child.childId)}
            child={child}
            onClose={() => setDialog(null)}
            onIssued={(issued) => replaceChild({ ...child, loginCodeIssuedAt: issued.issuedAt })}
          />
        )}
      </main>
    </StaffPage>
  );
}
