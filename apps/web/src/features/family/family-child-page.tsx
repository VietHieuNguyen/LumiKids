"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { FamilyChild } from "@lumikids/shared";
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
import { ChildFormDialog } from "./child-form-dialog";
import { childPlace } from "./family-home-page";
import { GuardianAdaptiveTab } from "./guardian-adaptive-tab";
import { GuardianFamilyGamesTab } from "./guardian-family-games-tab";
import { GuardianGameCatalog } from "./guardian-game-catalog";
import { GuardianResultsTab } from "./guardian-results-tab";
import { SupportAccessPanel } from "./support-access-panel";

export type GuardianTabId = "catalog" | "family-games" | "adaptive" | "results" | "info";

const GUARDIAN_TABS: readonly { id: GuardianTabId; label: string }[] = [
  { id: "catalog", label: "Kho trò chơi" },
  { id: "family-games", label: "Tạo trò riêng" },
  { id: "adaptive", label: "Luyện theo năng lực" },
  { id: "results", label: "Kết quả" },
  { id: "info", label: "Thông tin & Lớp" },
];

export function FamilyChildPage({
  childId,
  highlightAssignmentId = null,
}: {
  childId: string;
  highlightAssignmentId?: string | null;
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
      key={`${session.user.userId}:${childId}:${highlightAssignmentId ?? ""}`}
      api={api}
      library={libraryApi}
      generationApi={generationApi}
      onUnauthorized={unauthorized}
      childId={childId}
      highlightAssignmentId={highlightAssignmentId}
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
}: {
  api: ClassroomApi;
  library: GameLibraryApi;
  generationApi: GameGenerationApi;
  onUnauthorized: () => void;
  childId: string;
  highlightAssignmentId: string | null;
}) {
  const family = useMemo(() => new FamilyApi(api), [api]);
  const children = useResource((signal) => family.children(signal), "family-children");
  const child = children.data?.find((entry) => entry.childId === childId) ?? null;
  const atHome = Boolean(child && !child.currentClass);

  const [tab, setTab] = useState<GuardianTabId>("catalog");
  const [page, setPage] = useState(1);
  const [historyFilters, setHistoryFilters] = useState<PlayHistoryFilters>({});
  const historyFilterKey = playHistoryFilterKey(historyFilters);
  const activities = useResource(child ? (signal) => family.activities(childId, signal) : null, `activities:${childId}`);
  const history = useResource(
    child && tab === "results"
      ? (signal) => family.playHistory(childId, page, signal, "LIBRARY", historyFilters)
      : null,
    `history:${childId}:${page}:${tab === "results"}:${historyFilterKey}`,
  );
  const notes = useResource(
    child && tab === "results" ? (signal) => family.teacherNotes(childId, signal) : null,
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

  async function leave(current: FamilyChild) {
    if (busy || !current.currentClass) return;
    if (!window.confirm(`Cho ${current.fullName} rời lớp ${current.currentClass.className}?`)) return;
    setBusy(true);
    setActionError("");
    try {
      replaceChild(await family.leaveClass(current.childId));
    } catch (failure) {
      setActionError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  const place = childPlace(child);
  const shortPlace = child.currentClass
    ? child.currentClass.className
    : child.joinRequests.some((request) => request.status === "PENDING")
      ? "Chờ duyệt"
      : "Ở nhà";
  const initial = child.fullName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() ?? "B";
  const age = ageInYears(child.dob, localToday());
  const pending = child.joinRequests.filter((request) => request.status === "PENDING");

  return (
    <StaffPage topbarBack={back}>
      <main className="classroom-workspace mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
        <section className="guardian-child-card" aria-label="Thông tin của bé">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span aria-hidden="true" className="guardian-child-avatar">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="guardian-child-name break-words">{child.fullName}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {age !== null && <span className="guardian-child-chip">{age} tuổi</span>}
                <span className={`guardian-child-chip is-${place.tone}`}>
                  <span aria-hidden="true" className="guardian-child-dot" />
                  {shortPlace}
                </span>
              </div>
            </div>
          </div>
          {atHome && (
            <button
              type="button"
              className="asset-button-secondary min-h-10 shrink-0 text-xs"
              onClick={() => setDialog("code")}
            >
              {child.loginCodeIssuedAt ? "Cấp mã mới" : "Cấp mã"}
            </button>
          )}
        </section>

        {actionError && <ErrorBanner message={actionError} />}

      {/* 4 clean main tabs */}
      <nav aria-label="Mục dành cho phụ huynh" className="mb-5 overflow-x-auto">
        <div
          role="tablist"
          className="inline-flex min-w-full gap-1.5 rounded-2xl border border-line bg-cream/60 p-1.5 sm:min-w-0"
        >
          {GUARDIAN_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`min-h-10 flex-1 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition sm:flex-none ${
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
              <button type="button" className="asset-button-secondary mt-4 w-full" onClick={() => setDialog("code")}>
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
            <ChildLoginLockPanel
              loadKey={`guardian-lock:${childId}`}
              load={(signal) => family.childLoginLock(childId, signal)}
              lock={(reason) => family.lockChildLogin(childId, reason)}
              unlock={() => family.unlockChildLogin(childId)}
            />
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
