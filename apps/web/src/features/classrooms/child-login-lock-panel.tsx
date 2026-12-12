"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { ClassroomApi, classroomError } from "./api";
import { ErrorBanner, Panel, StatusPill } from "./classroom-shell";
import { formatDateTime } from "./format";
import { useResource } from "./use-resource";

type LoginLockState = Awaited<ReturnType<ClassroomApi["childLoginLock"]>>;

export function ChildLoginLockPanel({ locked }: { locked: boolean }) {
  return <p className="text-sm text-ink-soft" role="status">
    {locked ? "Đăng nhập đang bị khóa. Liên hệ quản trị viên để được hỗ trợ. Bạn vẫn xem được kết quả đã lưu." : "Mã đăng nhập không bị khóa."}
  </p>;
}

export function AdminLoginLockPanel({ api, childId, onChanged }: {
  api: ClassroomApi; childId: string; onChanged?: () => void;
}) {
  const state = useResource<LoginLockState>((signal) => api.childLoginLock(childId, signal), childId);
  const [reason, setReason] = useState("");
  const [invalidate, setInvalidate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = state.data?.loginLocked;
  const action = locked ? "Mở khóa" : "Khóa";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !state.data || reason.trim().length < 3) return;
    setBusy(true);
    setError("");
    try {
      const next = locked ? await api.unlockChildLogin(childId, reason.trim())
        : await api.lockChildLogin(childId, reason.trim(), invalidate);
      state.replace(next);
      setReason("");
      setInvalidate(false);
      onChanged?.();
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Quyền đăng nhập" description="Khóa đăng nhập sẽ kết thúc mọi phiên chơi. Hồ sơ và bài đã giao được giữ lại.">
      {state.error && <ErrorBanner message={state.error} onRetry={state.reload} />}
      {!state.data && !state.error && <p role="status">Đang kiểm tra trạng thái…</p>}
      {state.data && <>
        <p className="mb-3 break-words text-sm" role="status">
          <StatusPill tone={locked ? "red" : "slate"}>{locked ? "Đang khóa" : "Không khóa"}</StatusPill>
          {locked && <span className="ml-2">{state.data.reason}</span>}
        </p>
        <form className="space-y-3" onSubmit={submit}>
          <label className="asset-label block">Lý do {action.toLowerCase()} đăng nhập
            <textarea className="asset-input mt-1 w-full" rows={2} minLength={3} maxLength={500} required
              value={reason} onChange={(event) => setReason(event.target.value)} disabled={busy}
              placeholder={locked ? "Ví dụ, đã xác minh với gia đình" : "Ví dụ, mã đăng nhập đã bị lộ"} />
          </label>
          {!locked && <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={invalidate} onChange={(event) => setInvalidate(event.target.checked)} disabled={busy} />
            Hủy mã cũ nếu bị lộ. Cần cấp mã mới sau khi mở khóa.
          </label>}
          {error && <p role="alert" className="asset-error">{error}</p>}
          <button className={locked ? "asset-button-primary" : "asset-button-danger"} disabled={busy || reason.trim().length < 3}>
            {busy ? "Đang lưu…" : action + " đăng nhập"}
          </button>
        </form>
        {!!state.data.history?.length && <details className="mt-3 border-t border-line text-sm">
          <summary className="cursor-pointer py-3 font-semibold">Lịch sử khóa và mở khóa</summary>
          <ol className="divide-y divide-line">
            {state.data.history.map((entry) => <li key={entry.lockedAt} className="space-y-1 break-words py-2">
              <p>Khóa · {formatDateTime(entry.lockedAt)} · {entry.lockedBy}</p>
              <p className="text-ink-soft">{entry.reason}</p>
              {entry.unlockedAt && <><p>Mở khóa · {formatDateTime(entry.unlockedAt)} · {entry.unlockedBy}</p>
                <p className="text-ink-soft">{entry.unlockReason}</p></>}
            </li>)}
          </ol>
        </details>}
      </>}
    </Panel>
  );
}

/** Teacher: the children of this class whose sign-in is locked, without internal reasons. */
export function ClassLoginLockPanel({ api, classId }: { api: ClassroomApi; classId: string }) {
  const locks = useResource((signal) => api.classLoginLocks(classId, signal), classId);
  if (locks.error) return <Panel title="Trẻ đang bị khóa đăng nhập"><ErrorBanner message={locks.error} onRetry={locks.reload} /></Panel>;
  if (!locks.data || locks.data.length === 0) return null;
  return (
    <Panel title="Trẻ đang bị khóa đăng nhập" description="Liên hệ quản trị viên để mở khóa.">
      <ul className="divide-y divide-line">
        {locks.data.map((lock) => (
          <li key={lock.lockId} className="py-3 text-sm">
            <p className="font-medium text-ink">{lock.childName}</p>
            <p className="text-ink-soft">Từ {formatDateTime(lock.lockedAt)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
