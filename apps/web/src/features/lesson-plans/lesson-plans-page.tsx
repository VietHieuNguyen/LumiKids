"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MarkdownPreview } from "./markdown-preview";
import type { FormEvent } from "react";
import { MAX_LESSON_IMPORT_CHARS, parseLessonImportText } from "@lumikids/shared";
import type { LessonPlanSummary } from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import type { ClassroomApi } from "../classrooms/api";
import { ClassroomShell, Dialog, ErrorBanner, Notice, StatusPill } from "../classrooms/classroom-shell";
import { formatDate } from "../classrooms/format";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { LessonPlanApi, lessonStatusLabels, lessonStatusTones } from "./api";
import { AiMark, AiPlanDialog } from "./lesson-ai";

export function LessonPlansPage() {
  const { session, loading, api, libraryApi, allowed } = useClassroomSession("MANAGE_LESSON_PLANS");
  if (loading || !session || !api || !libraryApi) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed)
    return (
      <Notice>
        Tài khoản này chưa soạn được giáo án. <Link className="font-semibold text-leaf lumi-text-action" href="/account">Về trang của bạn</Link>
      </Notice>
    );
  return <Plans key={session.user.userId} api={api} library={libraryApi} />;
}

const emptyFilters = { search: "", status: "", ageGroupId: "", skillCode: "" };

function Plans({ api, library }: { api: ClassroomApi; library: GameLibraryApi }) {
  const plans = useMemo(() => new LessonPlanApi(api), [api]);
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [applied, setApplied] = useState(emptyFilters);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setApplied((prev) => (prev.search === searchInput.trim() ? prev : { ...prev, search: searchInput.trim() }));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  const params = new URLSearchParams(Object.entries(applied).filter(([, value]) => value));
  const list = useResource((signal) => plans.list(params, signal), params.toString());
  const groups = useResource((signal) => library.ageGroups(signal), "age-groups");
  const skills = useResource((signal) => library.curriculum(signal), "curriculum");
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  function updateFilter(patch: Partial<typeof emptyFilters>) {
    setApplied((prev) => ({ ...prev, ...patch }));
  }
  async function duplicate(plan: LessonPlanSummary) {
    if (busyId) return;
    setBusyId(plan.lessonPlanId);
    setError("");
    try {
      const copy = await plans.duplicate(plan.lessonPlanId);
      router.push(`/teacher/lesson-plans/${copy.lessonPlanId}`);
    } catch (failure) {
      setError(classroomError(failure));
      setBusyId("");
    }
  }
  async function remove(plan: LessonPlanSummary) {
    if (busyId || !window.confirm(`Xóa giáo án “${plan.title}”? Không khôi phục được.`)) return;
    setBusyId(plan.lessonPlanId);
    setError("");
    try {
      await plans.remove(plan.lessonPlanId);
      if (list.data) list.replace(list.data.filter((entry) => entry.lessonPlanId !== plan.lessonPlanId));
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setBusyId("");
    }
  }
  const filtered = Object.values(applied).some(Boolean);
  return (
    <ClassroomShell
      title="Giáo án"
      actions={
        <div className="flex flex-wrap gap-2">
          <button type="button" className="asset-button-secondary" onClick={() => setImporting(true)}>Nhập từ văn bản</button>
          <button type="button" className="asset-button-secondary" onClick={() => setDrafting(true)}>
            <AiMark />
            Soạn với AI
          </button>
          <button type="button" className="lumi-button-sun" onClick={() => setCreating(true)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3v12M3 9h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            Giáo án mới
          </button>
        </div>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-paper p-3">
        <input
          type="search"
          aria-label="Tìm giáo án"
          className="asset-input min-w-0 flex-1 basis-52"
          placeholder="Tìm theo tên hoặc chủ đề…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select
          aria-label="Trạng thái"
          className="asset-input w-auto"
          value={applied.status}
          onChange={(event) => updateFilter({ status: event.target.value })}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="COMPLETE">Hoàn thành</option>
        </select>
        <select
          aria-label="Nhóm tuổi"
          className="asset-input w-auto"
          value={applied.ageGroupId}
          onChange={(event) => updateFilter({ ageGroupId: event.target.value })}
        >
          <option value="">Mọi nhóm tuổi</option>
          {groups.data?.map((group) => <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>)}
        </select>
        <select
          aria-label="Chuẩn"
          className="asset-input w-auto"
          value={applied.skillCode}
          onChange={(event) => updateFilter({ skillCode: event.target.value })}
        >
          <option value="">Mọi chuẩn</option>
          {skills.data?.map((skill) => <option key={skill.skillCode} value={skill.skillCode}>Chuẩn {skill.skillCode}</option>)}
        </select>
        {filtered && (
          <button
            type="button"
            className="asset-text-button text-xs"
            onClick={() => {
              setSearchInput("");
              setApplied(emptyFilters);
            }}
          >
            Xóa lọc
          </button>
        )}
      </div>
      {(list.error || error) && <ErrorBanner message={error || list.error} onRetry={list.error ? list.reload : undefined} />}
      {!list.data && !list.error && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {list.data?.length === 0 && (
        <section className="rounded-2xl border border-line bg-paper p-8 text-center">
          <p className="font-display text-lg font-bold">{filtered ? "Không có giáo án phù hợp" : "Chưa có giáo án nào"}</p>
          {!filtered && (
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button type="button" className="asset-button-secondary" onClick={() => setDrafting(true)}>
                <AiMark />
                Soạn với AI
              </button>
              <button type="button" className="lumi-button-sun" onClick={() => setCreating(true)}>+ Tạo giáo án</button>
            </div>
          )}
        </section>
      )}
      {list.data && list.data.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.map((plan) => (
            <li key={plan.lessonPlanId} className="flex flex-col rounded-2xl border border-line bg-paper p-5 shadow-sm">
              <div className="flex flex-wrap gap-1.5">
                <StatusPill tone={lessonStatusTones[plan.status]}>{lessonStatusLabels[plan.status]}</StatusPill>
                {plan.ageGroupName && <StatusPill tone="slate">{plan.ageGroupName}</StatusPill>}
                {plan.skillCode && <StatusPill tone="blue">Chuẩn {plan.skillCode}</StatusPill>}
              </div>
              <h2 className="mt-3 break-words font-display text-lg font-bold leading-6">
                <Link href={`/teacher/lesson-plans/${plan.lessonPlanId}`} className="rounded hover:text-leaf">{plan.title}</Link>
              </h2>
              {plan.topic && <p className="mt-1 line-clamp-1 text-xs text-ink-soft">{plan.topic}</p>}
              <p className="mb-4 mt-2.5 text-xs text-ink-soft">
                {plan.blockCount} hoạt động · {plan.gameCount} trò{plan.durationMinutes ? ` · ${plan.durationMinutes} phút` : ""} · {formatDate(plan.updatedAt)}
              </p>
              <div className="mt-auto flex gap-2 border-t border-line pt-3.5">
                <Link className="asset-button-primary flex-1" href={`/teacher/lesson-plans/${plan.lessonPlanId}`}>Mở</Link>
                <button type="button" className="asset-button-secondary" disabled={Boolean(busyId)} onClick={() => void duplicate(plan)} aria-label={`Nhân bản ${plan.title}`}>Nhân bản</button>
                <button type="button" className="asset-button-secondary" disabled={Boolean(busyId)} onClick={() => void remove(plan)} aria-label={`Xóa ${plan.title}`}>Xóa</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {importing && (
        <ImportPlanDialog
          plans={plans}
          groups={groups.data ?? []}
          onClose={() => setImporting(false)}
          onCreated={(lessonPlanId) => router.push(`/teacher/lesson-plans/${lessonPlanId}`)}
        />
      )}
      {drafting && (
        <AiPlanDialog
          plans={plans}
          library={library}
          groups={groups.data ?? []}
          skills={skills.data ?? []}
          onClose={() => setDrafting(false)}
          onManual={() => {
            setDrafting(false);
            setCreating(true);
          }}
          onCreated={(lessonPlanId) => router.push(`/teacher/lesson-plans/${lessonPlanId}`)}
        />
      )}
      {creating && (
        <CreatePlanDialog
          plans={plans}
          groups={groups.data ?? []}
          onClose={() => setCreating(false)}
          onCreated={(lessonPlanId) => router.push(`/teacher/lesson-plans/${lessonPlanId}`)}
        />
      )}
    </ClassroomShell>
  );
}

/** Starter blocks of the CTGDMN progression; the teacher fills instructions and attaches games. */
export const STARTER_BLOCKS = [
  { title: "Ổn định tổ chức, gây hứng thú", instruction: "", durationMinutes: null, versionId: null },
  { title: "Nội dung chính", instruction: "", durationMinutes: null, versionId: null },
  { title: "Kết thúc", instruction: "", durationMinutes: null, versionId: null },
];

function CreatePlanDialog({ plans, groups, onClose, onCreated }: { plans: LessonPlanApi; groups: { ageGroupId: string; name: string }[]; onClose: () => void; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [ageGroupId, setAgeGroupId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await plans.create({ title: title.trim(), ageGroupId: ageGroupId || null, blocks: STARTER_BLOCKS });
      onCreated(created.lessonPlanId);
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Giáo án mới" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <label className="asset-label" htmlFor="plan-title">Tên giáo án</label>
          <input id="plan-title" className="asset-input mt-1" required maxLength={200} placeholder="Ví dụ: Bé đếm các con vật trong vườn" value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <p className="text-sm text-ink-soft">Hệ thống tạo sẵn 3 khối: Ổn định, Nội dung chính, Kết thúc. Bạn chỉ cần điền nội dung và gắn trò chơi. Chủ đề, chuẩn và thời lượng có thể điền sau trong phần Chi tiết.</p>
        <div>
          <label className="asset-label" htmlFor="plan-age">Nhóm tuổi (tùy chọn)</label>
          <select id="plan-age" className="asset-input mt-1" value={ageGroupId} onChange={(event) => setAgeGroupId(event.target.value)}>
            <option value="">Chưa chọn</option>
            {groups.map((group) => <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="asset-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="asset-button-secondary" onClick={onClose} disabled={busy}>Hủy</button>
          <button className="asset-button-primary" disabled={busy || !title.trim()}>{busy ? "Đang tạo…" : "Tạo và soạn"}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Reads a lesson file or pasted text, previews it on the same page, then creates a draft. No AI is used. */
function ImportPlanDialog({ plans, groups, onClose, onCreated }: { plans: LessonPlanApi; groups: { ageGroupId: string; name: string }[]; onClose: () => void; onCreated: (id: string) => void }) {
  const [text, setText] = useState("");
  const [format, setFormat] = useState<"pdf" | "docx" | "md" | "txt" | "paste">("paste");
  const [fileName, setFileName] = useState("");
  const [title, setTitle] = useState("");
  const [ageGroupId, setAgeGroupId] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const parsed = useMemo(() => parseLessonImportText(text), [text]);
  const firstLine = text.split("\n").find((line) => line.trim())?.replace(/^[#*\s]+/, "").trim().slice(0, 200) ?? "";
  const tooLong = text.length > MAX_LESSON_IMPORT_CHARS;
  const sectionRows = [
    { key: "objectives", label: "Mục tiêu", value: parsed.objectives ? "Có" : null },
    { key: "preparation", label: "Chuẩn bị", value: parsed.preparation ? "Có" : null },
    { key: "progression", label: "Tiến trình", value: parsed.blocks.length ? `${parsed.blocks.length} khối hoạt động` : null },
    { key: "evaluation", label: "Đánh giá", value: parsed.evaluation ? "Có" : null },
  ] as const;

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setReading(true);
    try {
      const result = await plans.importFile(file);
      setText(result.text);
      setFormat(result.format);
      setFileName(file.name);
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setReading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || tooLong || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const created = await plans.create({
        title: (title.trim() || firstLine || "Giáo án nhập từ văn bản").slice(0, 200),
        topic: "",
        ageGroupId: ageGroupId || null,
        skillCode: null,
        durationMinutes: null,
        objectives: parsed.objectives,
        preparation: parsed.preparation,
        evaluation: parsed.evaluation,
        blocks: parsed.blocks.map((block) => ({ title: block.title, instruction: block.instruction, durationMinutes: null, versionId: null })),
      });
      onCreated(created.lessonPlanId);
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Nhập giáo án" onClose={onClose} wide>
      <form className="space-y-5" onSubmit={submit}>
        <div className="flex flex-wrap items-center gap-3">
          <a className="asset-text-button" href="/templates/khung-giao-an-ctgdmn.md" download>Tải khung giáo án mẫu (.md)</a>
          <label className="asset-button-secondary cursor-pointer">
            {reading ? "Đang đọc file…" : "Chọn file"}
            <input type="file" accept=".pdf,.docx,.md,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown,text/plain" className="sr-only" disabled={reading} onChange={(event) => { void pickFile(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          <span className="text-xs text-ink-soft">
            {fileName ? `Đã đọc ${fileName}` : "PDF, DOCX, Markdown (.md) hoặc văn bản (.txt), tối đa 10 MB. Hoặc dán nội dung bên dưới."}
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0">
            <label className="asset-label" htmlFor="import-text">Nội dung giáo án</label>
            <textarea id="import-text" className="asset-input mt-2 min-h-96 font-mono text-sm" value={text} onChange={(event) => { setText(event.target.value); setFormat("paste"); setFileName(""); }} />
            <p className={`mt-1 text-xs ${tooLong ? "text-berry" : "text-ink-soft"}`}>{text.length.toLocaleString("vi-VN")} / {MAX_LESSON_IMPORT_CHARS.toLocaleString("vi-VN")} ký tự</p>
            <p className="mt-1 text-xs text-ink-soft">Dùng các tiêu đề Mục tiêu, Chuẩn bị, Tiến trình, Đánh giá. Mỗi bước đánh số (1., 2., 3.) trong Tiến trình là một khối hoạt động.</p>
          </div>

          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-line bg-cream/40 p-3 text-sm">
              <p className="font-semibold">Nhận diện</p>
              <ul className="mt-2 space-y-1.5">
                {sectionRows.map((row) => (
                  <li key={row.key} className="flex items-center justify-between gap-2">
                    <span>{row.label}</span>
                    {row.value ? <span className="font-semibold text-leaf">{row.value}</span> : <span className="font-semibold text-berry">Thiếu, sẽ để trống</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="max-h-96 overflow-y-auto rounded-xl border border-line bg-paper p-4" aria-label="Xem trước nội dung">
              {!text.trim() ? (
                <p className="text-sm text-ink-soft">Nội dung sẽ hiện ở đây để bạn đối chiếu trước khi tạo.</p>
              ) : format === "md" ? (
                <MarkdownPreview source={text} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-6">{text}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="asset-label" htmlFor="import-title">Tên giáo án</label>
            <input id="import-title" className="asset-input mt-1" maxLength={200} placeholder={firstLine || "Lấy từ dòng đầu tiên"} value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div>
            <label className="asset-label" htmlFor="import-age">Nhóm tuổi (tùy chọn)</label>
            <select id="import-age" className="asset-input mt-1" value={ageGroupId} onChange={(event) => setAgeGroupId(event.target.value)}>
              <option value="">Chưa chọn</option>
              {groups.map((group) => <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>)}
            </select>
          </div>
        </div>
        {error && <p role="alert" className="asset-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="asset-button-secondary" onClick={onClose} disabled={busy}>Hủy</button>
          <button className="asset-button-primary" disabled={busy || reading || tooLong || !text.trim()}>{busy ? "Đang tạo…" : "Tạo bản nháp"}</button>
        </div>
      </form>
    </Dialog>
  );
}
