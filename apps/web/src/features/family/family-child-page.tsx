"use client";
import Link from "next/link";
import { AssessmentProfilePanel } from "../evaluation-profile/assessment-profile-panel";
import { RecommendationsPanel } from "../adaptive/recommendations-panel";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ageGroupAccepts, ageInMonths, assessmentCriterionLabels, vietnamDate } from "@lumikids/shared";
import type { AgeGroup, FamilyActivity, FamilyChild, SavedGame } from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import type { ClassroomApi } from "../classrooms/api";
import { ClassroomShell, Dialog, ErrorBanner, Notice, Panel, StatusPill } from "../classrooms/classroom-shell";
import { ageInYears, formatDate, formatDateOnly, formatDateTime, genderLabels, localToday } from "../classrooms/format";
import { LoginCodeDialog } from "../classrooms/login-code-dialog";
import { PlayHistoryTable } from "../classrooms/play-history-table";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";
import { FamilyApi } from "./api";
import { ActivityPicker, AllocationReview, overridesFor } from "../adaptive/adaptive-assignment";
import type { AllocationOverrides } from "../adaptive/adaptive-assignment";
import { ChildFormDialog } from "./child-form-dialog";
import { childPlace } from "./family-home-page";
import { SupportAccessPanel } from "./support-access-panel";

export function FamilyChildPage({ childId }: { childId: string }) {
  const { session, loading, api, libraryApi, allowed } = useClassroomSession("MANAGE_FAMILY");
  if (loading || !session || !api || !libraryApi) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Khu vực này dành cho phụ huynh.</Notice>;
  return <ChildDetail key={`${session.user.userId}:${childId}`} api={api} library={libraryApi} childId={childId} />;
}

const activityTones = { OPEN: "green", CLOSED: "amber", CANCELLED: "slate" } as const;
const activityLabels = { OPEN: "Đang mở", CLOSED: "Đã hết hạn", CANCELLED: "Đã hủy" } as const;

function ChildDetail({ api, library, childId }: { api: ClassroomApi; library: GameLibraryApi; childId: string }) {
  const family = useMemo(() => new FamilyApi(api), [api]);
  // The list is small (a family's children); the detail is one entry of it.
  const children = useResource((signal) => family.children(signal), "family-children");
  const child = children.data?.find((entry) => entry.childId === childId) ?? null;
  // Without a class the guardian also issues the login code; home practice is open either way.
  const atHome = Boolean(child && !child.currentClass);
  const activities = useResource(child ? (signal) => family.activities(childId, signal) : null, `activities:${childId}`);
  const [page, setPage] = useState(1);
  const history = useResource(child ? (signal) => family.playHistory(childId, page, signal) : null, `${childId}:${page}`);
  const notes = useResource(child ? (signal) => family.teacherNotes(childId, signal) : null, childId);
  const [dialog, setDialog] = useState<"edit" | "code" | "pick" | "adaptive" | null>(null);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const back = { href: "/family", label: "Con của tôi" };

  const replaceChild = (next: FamilyChild) => {
    if (children.data) children.replace(children.data.map((entry) => (entry.childId === next.childId ? next : entry)));
  };

  if (!child)
    return (
      <ClassroomShell title="Hồ sơ của con" back={back}>
        {children.error ? (
          <ErrorBanner message={children.error} onRetry={children.reload} />
        ) : children.data ? (
          <p role="status" className="rounded-lg border border-line bg-paper p-4 text-sm text-ink-soft">Hồ sơ này không có trong danh sách con của bạn.</p>
        ) : (
          <p role="status">Đang tải…</p>
        )}
      </ClassroomShell>
    );

  async function leave(current: FamilyChild) {
    if (busy || !current.currentClass) return;
    if (!window.confirm(`Cho ${current.fullName} rời lớp ${current.currentClass.className}? Giáo viên sẽ không xem được kết quả của con nữa và con chơi lại ở nhà.`)) return;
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
  async function cancel(activity: FamilyActivity) {
    if (busy || !window.confirm(`Hủy “${activity.title}”? Con sẽ không mở được các trò này nữa.`)) return;
    setBusy(true);
    setActionError("");
    try {
      await family.cancelActivity(childId, activity.assignmentId);
      activities.reload();
    } catch (failure) {
      setActionError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  const place = childPlace(child);
  const age = ageInYears(child.dob, localToday());
  const pending = child.joinRequests.filter((request) => request.status === "PENDING");
  return (
    <ClassroomShell
      title={child.fullName}
      eyebrow="Gia đình"
      back={back}
      actions={
        <>
          <button type="button" className="lumi-button-sun" onClick={() => setDialog("pick")}>Chọn trò cho con</button>
          <button type="button" className="asset-button-secondary" onClick={() => setDialog("adaptive")}>Cho con luyện theo năng lực</button>
          {atHome && (
            <>
              <button type="button" className="asset-button-secondary" onClick={() => setDialog("code")}>
                {child.loginCodeIssuedAt ? "Cấp mã mới" : "Cấp mã cho con"}
              </button>
              <button type="button" className="asset-button-secondary" onClick={() => setDialog("edit")}>Sửa hồ sơ</button>
            </>
          )}
        </>
      }
    >
      {actionError && <ErrorBanner message={actionError} />}
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <Panel title="Thông tin của con" actions={<StatusPill tone={place.tone}>{place.label}</StatusPill>}>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-ink-soft">Ngày sinh</dt>
                <dd className="font-medium">{formatDateOnly(child.dob)}{age === null ? "" : ` (${age} tuổi)`}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Giới tính</dt>
                <dd className="font-medium">{genderLabels[child.gender]}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Mã đăng nhập</dt>
                <dd className="font-medium">
                  {child.currentClass ? "Giáo viên của lớp cấp mã" : child.loginCodeIssuedAt ? `Cấp lúc ${formatDateTime(child.loginCodeIssuedAt)}` : "Chưa có mã"}
                </dd>
              </div>
            </dl>
          </Panel>
          <Panel title="Lớp học">
            {child.currentClass ? (
              <div className="space-y-3 text-sm">
                <p>
                  <span className="block font-semibold">{child.currentClass.className}</span>
                  <span className="text-ink-soft">{child.currentClass.schoolYearName} · {child.currentClass.ageGroupName} · từ {formatDate(child.currentClass.since)}</span>
                </p>
                <p className="leading-6 text-ink-soft">Giáo viên giao bài và cấp mã cho con. Bạn vẫn chọn được trò để con luyện ở nhà; lượt chơi ở nhà chỉ hiện với giáo viên khi bạn đồng ý chia sẻ.</p>
                {child.currentClass.viaGuardianConsent ? (
                  <button type="button" className="asset-button-secondary w-full" disabled={busy} onClick={() => void leave(child)}>
                    Rời lớp và rút đồng ý chia sẻ
                  </button>
                ) : (
                  <p className="text-sm text-ink-soft">Nhà trường quản lý hồ sơ và việc chuyển lớp của con. Bạn có thể liên hệ trường để cập nhật.</p>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                {pending.length > 0 ? (
                  pending.map((request) => (
                    <p key={request.requestId} className="rounded-2xl bg-sun-soft p-3 text-[#8a5a00]">
                      Đang chờ giáo viên lớp <strong>{request.className}</strong> duyệt (gửi {formatDate(request.requestedAt)}).
                    </p>
                  ))
                ) : (
                  <p className="leading-6 text-ink-soft">Con chưa vào lớp nào. Khi có mã mời của giáo viên, bạn có thể xin cho con vào lớp.</p>
                )}
                <Link className="asset-button-secondary w-full" href={`/family/join?child=${child.childId}`}>Nhập mã mời</Link>
              </div>
            )}
            {child.joinRequests.some((request) => request.status === "REJECTED") && (
              <ul className="mt-3 space-y-1 text-xs text-ink-soft">
                {child.joinRequests
                  .filter((request) => request.status === "REJECTED")
                  .map((request) => (
                    <li key={request.requestId}>Lớp {request.className}: chưa được duyệt{request.decidedAt ? ` (${formatDate(request.decidedAt)})` : ""}.</li>
                  ))}
              </ul>
            )}
          </Panel>
        </aside>
        <div className="min-w-0 space-y-6">
          <Panel
            title="Trò chơi ở nhà"
            description="Trò bạn chọn trong kho, đúng nhóm tuổi của con. Con chơi bằng mã của mình; mỗi lượt chơi xong được chấm điểm như ở lớp."
          >
            {activities.error && <ErrorBanner message={activities.error} onRetry={activities.reload} />}
            {!activities.data && !activities.error && <p role="status" className="text-sm">Đang tải…</p>}
            {activities.data?.length === 0 && <p className="text-sm text-ink-soft">Chưa chọn trò nào. Bấm “Chọn trò cho con” để bắt đầu.</p>}
            {activities.data && activities.data.length > 0 && (
              <ul className="divide-y divide-line">
                {activities.data.map((activity) => (
                  <li key={activity.assignmentId} className="py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{activity.title}</p>
                        <p className="text-xs text-ink-soft">
                          Từ {formatDate(activity.opensAt)}{activity.dueAt ? ` · hạn ${formatDate(activity.dueAt)}` : ""} · {activity.games.filter((game) => game.completed).length}/{activity.games.length} trò đã xong
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill tone={activityTones[activity.state]}>{activityLabels[activity.state]}</StatusPill>
                        {activity.state === "OPEN" && (
                          <button type="button" className="asset-text-button" disabled={busy} onClick={() => void cancel(activity)}>Hủy</button>
                        )}
                      </div>
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {activity.games.map((game) => (
                        <li key={game.versionId} className={`rounded-md px-2 py-1 text-xs font-medium ${game.completed ? "bg-leaf-soft text-leaf" : "bg-ink/5 text-ink-soft"}`}>
                          {game.completed ? "✓ " : ""}{game.name}{game.available ? "" : " (đã gỡ khỏi kho)"}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <AssessmentProfilePanel key={child.currentClass?.classId ?? "home"} childId={childId} load={(signal) => family.assessmentProfile(childId, signal)} />
          <RecommendationsPanel
            audience="guardian"
            childId={childId}
            load={(signal) => family.recommendations(childId, signal)}
            action={(item) => (
              <PickRecommendation
                family={family}
                childId={childId}
                versionId={item.versionId}
                title={item.gameName}
                onPicked={activities.reload}
              />
            )}
          />
          <Panel title="Kết quả chơi" description="Mọi lượt chơi của con, ở nhà và ở lớp. Điểm tính khi con chơi xong một trò; lượt bỏ dở không chấm.">
            {history.error && <ErrorBanner message={history.error} onRetry={history.reload} />}
            {history.loading && !history.data && <p role="status" className="text-sm text-ink-soft">Đang tải kết quả chơi…</p>}
            {history.data?.pagination.total === 0 && <p className="text-sm text-ink-soft">Con chưa chơi trò nào.</p>}
            {history.data && <PlayHistoryTable data={history.data} loading={history.loading} page={page} onPage={setPage} />}
          </Panel>
          <SupportAccessPanel family={family} childId={childId} />
          <Panel title="Nhận xét của giáo viên" description="Chỉ hiện nhận xét giáo viên đã phát hành về con.">
            {notes.error && <ErrorBanner message={notes.error} onRetry={notes.reload} />}
            {notes.loading && !notes.data && <p role="status" className="text-sm text-ink-soft">Đang tải nhận xét…</p>}
            {notes.data && notes.data.length === 0 && <p className="text-sm text-ink-soft">Chưa có nhận xét nào.</p>}
            {notes.data && notes.data.length > 0 && (
              <ul className="divide-y divide-line">
                {notes.data.map((note) => (
                  <li key={note.assessmentId} className="py-5 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold">Chỉ số {note.criterionCode} · {assessmentCriterionLabels[note.criterionCode]}</p>
                    <p className="mt-1 text-xs text-ink-soft">
                      {formatDateOnly(note.periodStart)} – {formatDateOnly(note.periodEnd)} · {note.authorName}
                      {note.publishedAt && ` · phát hành ${formatDate(note.publishedAt)}`}
                    </p>
                    <p className="mt-3 whitespace-pre-line text-[15px] leading-7">{note.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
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
      {dialog === "adaptive" && (
        <AdaptivePickDialog
          family={family}
          library={library}
          child={child}
          onClose={() => setDialog(null)}
          onCreated={() => {
            setDialog(null);
            activities.reload();
          }}
        />
      )}
      {dialog === "pick" && (
        <PickGamesDialog
          family={family}
          library={library}
          child={child}
          onClose={() => setDialog(null)}
          onCreated={() => {
            setDialog(null);
            activities.reload();
          }}
        />
      )}
    </ClassroomShell>
  );
}

/** Up to 10 active games of the child's age group (R-01), with an optional due date. */
/**
 * The guardian chooses activities; the system gives the child one version of each at their level
 * (ADAPT-1, home and school practice). The guardian reviews, may switch a version, then confirms.
 */
function AdaptivePickDialog({ family, library, child, onClose, onCreated }: { family: FamilyApi; library: GameLibraryApi; child: FamilyChild; onClose: () => void; onCreated: () => void }) {
  const activities = useResource((signal) => library.activities(signal), "activities");
  const [activityIds, setActivityIds] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [overrides, setOverrides] = useState<AllocationOverrides>({});
  const preview = useResource(
    reviewing && activityIds.length ? (signal) => family.previewAdaptive(child.childId, activityIds, signal) : null,
    `adaptive:${child.childId}:${reviewing}:${activityIds.join(",")}`,
  );
  const [title, setTitle] = useState(`Luyện tập của ${child.fullName.trim().split(/\s+/).pop() ?? "con"}`);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const given = preview.data?.rows.filter((row) => (overrides[`${row.childId}:${row.activityId}`] ?? row.versionId)) ?? [];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !preview.data || !given.length || !title.trim()) return;
    setBusy(true);
    setError("");
    try {
      await family.createAdaptive(child.childId, {
        title: title.trim(),
        activityIds,
        dueAt: due ? new Date(`${due}T23:59:59+07:00`).toISOString() : null,
        overrides: overridesFor(preview.data, overrides),
      });
      onCreated();
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Cho con luyện theo năng lực" onClose={onClose} wide>
      <form className="space-y-4" onSubmit={submit}>
        {!reviewing ? (
          <>
            <p className="text-sm text-ink-soft">
              Chọn hoạt động. Hệ thống chọn cho con một phiên bản của từng hoạt động, đúng nhóm tuổi và độ khó con đang
              luyện (chưa có kết quả thì bắt đầu ở mức Dễ).
            </p>
            {activities.error && <ErrorBanner message={activities.error} onRetry={activities.reload} />}
            {!activities.data && !activities.error && <p role="status" className="text-sm">Đang tải hoạt động…</p>}
            {activities.data && <ActivityPicker activities={activities.data} selected={activityIds} onChange={setActivityIds} />}
          </>
        ) : (
          <>
            {preview.error && <ErrorBanner message={preview.error} onRetry={preview.reload} />}
            {!preview.data && !preview.error && <p role="status" className="text-sm">Đang chọn phiên bản…</p>}
            {preview.data && <AllocationReview preview={preview.data} overrides={overrides} onChange={setOverrides} disabled={busy} />}
            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <div>
                <label className="asset-label" htmlFor="adaptive-title">Tên lượt chơi</label>
                <input id="adaptive-title" className="asset-input mt-1" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
              </div>
              <div>
                <label className="asset-label" htmlFor="adaptive-due">Hạn (tùy chọn)</label>
                <input id="adaptive-due" type="date" className="asset-input mt-1" min={localToday()} value={due} onChange={(event) => setDue(event.target.value)} />
              </div>
            </div>
          </>
        )}
        {error && <p role="alert" className="asset-error">{error}</p>}
        <div className="flex justify-end gap-2">
          {reviewing ? (
            <button type="button" className="asset-button-secondary" disabled={busy} onClick={() => { setReviewing(false); setOverrides({}); }}>Chọn lại hoạt động</button>
          ) : (
            <button type="button" className="asset-button-secondary" onClick={onClose}>Hủy</button>
          )}
          {reviewing ? (
            <button className="asset-button-primary" disabled={busy || !preview.data || !given.length || !title.trim()}>{busy ? "Đang lưu…" : "Giao cho con"}</button>
          ) : (
            <button type="button" className="asset-button-primary" disabled={!activityIds.length} onClick={() => setReviewing(true)}>Xem phiên bản cho con</button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

function PickGamesDialog({ family, library, child, onClose, onCreated }: { family: FamilyApi; library: GameLibraryApi; child: FamilyChild; onClose: () => void; onCreated: () => void }) {
  const groups = useResource((signal) => library.ageGroups(signal), "age-groups");
  const months = ageInMonths(child.dob, vietnamDate(new Date()));
  const group: AgeGroup | undefined = groups.data?.find((entry) => ageGroupAccepts(entry, months));
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const games = useResource(
    group
      ? (signal) =>
          library.list(new URLSearchParams({ page: "1", pageSize: "48", status: "ACTIVE", ageGroupId: group.ageGroupId, ...(query ? { search: query } : {}) }), signal)
      : null,
    `${group?.ageGroupId ?? ""}:${query}`,
  );
  const [picked, setPicked] = useState<SavedGame[]>([]);
  const [title, setTitle] = useState(`Trò chơi của ${child.fullName.trim().split(/\s+/).pop() ?? "con"}`);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = (game: SavedGame) =>
    setPicked((current) => (current.some((entry) => entry.versionId === game.versionId) ? current.filter((entry) => entry.versionId !== game.versionId) : current.length >= 10 ? current : [...current, game]));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !picked.length) return;
    setBusy(true);
    setError("");
    try {
      await family.createActivity(child.childId, {
        title: title.trim(),
        versionIds: picked.map((game) => game.versionId),
        dueAt: due ? new Date(`${due}T23:59:59+07:00`).toISOString() : null,
      });
      onCreated();
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Chọn trò cho con" onClose={onClose} wide>
      <form className="space-y-4" onSubmit={submit}>
        {groups.error && <ErrorBanner message={groups.error} onRetry={groups.reload} />}
        {groups.loading && !groups.data && <p role="status" className="text-sm text-ink-soft">Đang tải nhóm tuổi…</p>}
        {groups.data && !group && (
          <p className="rounded-2xl bg-sun-soft p-3 text-sm text-[#8a5a00]">Tuổi của con ({Math.floor(months / 12)} tuổi {months % 12} tháng) chưa thuộc nhóm tuổi nào của kho trò chơi.</p>
        )}
        {group && (
          <>
            <p className="text-sm text-ink-soft">Chỉ hiện trò nhóm <strong className="text-ink">{group.name}</strong>, hợp với tuổi của con hôm nay.</p>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="pick-search">Tìm trò chơi</label>
              <input id="pick-search" className="asset-input" placeholder="Tìm theo tên trò…" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); setQuery(search.trim()); } }} />
              <button type="button" className="asset-button-secondary shrink-0" onClick={() => setQuery(search.trim())}>Tìm</button>
            </div>
            {games.error && <p role="alert" className="asset-error">{games.error}</p>}
            {!games.data && !games.error && <p role="status" className="text-sm">Đang tải kho…</p>}
            {games.data?.items.length === 0 && <p className="text-sm text-ink-soft">Chưa có trò nào cho nhóm tuổi này{query ? " khớp với từ tìm kiếm" : ""}.</p>}
            {games.data && games.data.items.length > 0 && (
              <ul className="grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {games.data.items.map((game) => {
                  const selected = picked.some((entry) => entry.versionId === game.versionId);
                  return (
                    <li key={game.versionId}>
                      <label className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm ${selected ? "border-leaf bg-leaf-soft" : "border-line bg-white hover:bg-cream"}`}>
                        <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-leaf" checked={selected} disabled={!selected && picked.length >= 10} onChange={() => toggle(game)} />
                        <span className="min-w-0">
                          <span className="block break-words font-semibold">{game.name}</span>
                          <span className="text-xs text-ink-soft">{gameTypeLabels[game.gameType]} · {difficultyLabels[game.difficulty]}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-sm font-medium text-leaf" role="status">{picked.length ? `Đã chọn ${picked.length}/10 trò.` : "Chưa chọn trò nào."}</p>
            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <div>
                <label className="asset-label" htmlFor="pick-title">Tên lượt chơi</label>
                <input id="pick-title" className="asset-input mt-1" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
              </div>
              <div>
                <label className="asset-label" htmlFor="pick-due">Hạn (tùy chọn)</label>
                <input id="pick-due" type="date" className="asset-input mt-1" min={localToday()} value={due} onChange={(event) => setDue(event.target.value)} />
              </div>
            </div>
          </>
        )}
        {error && <p role="alert" className="asset-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="asset-button-secondary" onClick={onClose} disabled={busy}>Hủy</button>
          <button className="asset-button-primary" disabled={busy || !picked.length || !title.trim()}>{busy ? "Đang lưu…" : "Giao cho con"}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** One tap turns a suggestion into a family pick; the guardian is the one confirming (FR-4.2 AC-03). */
function PickRecommendation({ family, childId, versionId, title, onPicked }: {
  family: FamilyApi;
  childId: string;
  versionId: string;
  title: string;
  onPicked: () => void;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  async function pick() {
    if (state !== "idle") return;
    setState("busy");
    setError("");
    try {
      await family.createActivity(childId, { title, versionIds: [versionId], dueAt: null });
      setState("done");
      onPicked();
    } catch (failure) {
      setError(classroomError(failure));
      setState("idle");
    }
  }
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={pick}
        disabled={state !== "idle"}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line text-sm font-semibold text-ink hover:border-leaf disabled:opacity-60"
      >
        {state === "done" ? "Đã thêm cho con" : state === "busy" ? "Đang thêm…" : "Cho con chơi"}
      </button>
      {error && <p role="alert" className="text-xs text-ink">{error}</p>}
    </div>
  );
}
