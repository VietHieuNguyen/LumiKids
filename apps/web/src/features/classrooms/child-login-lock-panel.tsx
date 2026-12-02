"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { ClassroomApi, classroomError } from "./api";
import { ErrorBanner, Panel, StatusPill } from "./classroom-shell";
import { formatDateTime } from "./format";
import { useResource } from "./use-resource";

type LoginLockState = Awaited<ReturnType<ClassroomApi["childLoginLock"]>>;

/**
 * FR-1.5: Lock/unlock a child's sign-in code (Admin, Teacher for their class, or Guardian for their child).
 * Locking signs the child out everywhere without disabling or deleting the child profile.
 */
export function ChildLoginLockPanel({
  loadKey,
  load,
  lock: doLock,
  unlock: doUnlock,
  description = "Chỉ khóa đăng nhập bằng mã. Hồ sơ và kết quả của con vẫn giữ nguyên.",
}: {
  loadKey: string;
  load: (signal: AbortSignal) => Promise<LoginLockState>;
  lock: (reason: string) => Promise<LoginLockState>;
  unlock: () => Promise<LoginLockState>;
  description?: string;
}) {
  const state = useResource(load, loadKey);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = state.data?.loginLocked ?? false;

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      setReason("");
      state.reload();
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => doLock(reason.trim()));
  }

  return (
    <Panel title="Khóa mã đăng nhập" description={description}>
      {state.error && <ErrorBanner message={state.error} onRetry={state.reload} />}
      {state.data && locked && (
        <div className="space-y-3">
          <StatusPill tone="red">Đang khóa đăng nhập</StatusPill>
          <p className="text-sm text-ink">Lý do: {state.data.reason}</p>
          <p className="text-sm text-ink-soft">Khóa từ {state.data.lockedAt ? formatDateTime(state.data.lockedAt) : "—"}</p>
          <button type="button" className="asset-button-secondary" disabled={busy} onClick={() => void run(doUnlock)}>
            {busy ? "Đang mở khóa…" : "Mở khóa đăng nhập"}
          </button>
        </div>
      )}
      {state.data && !locked && (
        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <label className="asset-label" htmlFor={`login-lock-reason-${loadKey}`}>Lý do khóa</label>
            <textarea
              id={`login-lock-reason-${loadKey}`}
              className="asset-input mt-1 w-full"
              rows={2}
              minLength={3}
              maxLength={500}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={busy}
              placeholder="Ví dụ: nghi ngờ mã đã bị lộ"
            />
          </div>
          <button type="submit" className="asset-button-primary" disabled={busy || reason.trim().length < 3}>
            {busy ? "Đang khóa…" : "Khóa đăng nhập"}
          </button>
        </form>
      )}
      {error && <p role="alert" className="asset-error mt-3">{error}</p>}
    </Panel>
  );
}

/** Admin wrapper preserving existing callers. */
export function AdminLoginLockPanel({ api, childId }: { api: ClassroomApi; childId: string }) {
  return (
    <ChildLoginLockPanel
      loadKey={`admin-lock:${childId}`}
      load={(signal) => api.childLoginLock(childId, signal)}
      lock={(reason) => api.lockChildLogin(childId, reason)}
      unlock={() => api.unlockChildLogin(childId)}
      description="Chỉ khóa việc đăng nhập bằng mã. Hồ sơ và dữ liệu của trẻ vẫn giữ nguyên. Giáo viên lớp sẽ thấy lý do khóa."
    />
  );
}

/** Teacher: the children of this class whose sign-in is locked, with the reason. */
export function ClassLoginLockPanel({ api, classId }: { api: ClassroomApi; classId: string }) {
  const locks = useResource((signal) => api.classLoginLocks(classId, signal), classId);
  if (locks.error) return <Panel title="Trẻ đang bị khóa đăng nhập"><ErrorBanner message={locks.error} onRetry={locks.reload} /></Panel>;
  if (!locks.data || locks.data.length === 0) return null;
  return (
    <Panel title="Trẻ đang bị khóa đăng nhập" description="Các trẻ dưới đây hiện đang bị khóa mã đăng nhập. Có thể mở khóa trong trang chi tiết của từng trẻ.">
      <ul className="divide-y divide-line">
        {locks.data.map((lock) => (
          <li key={lock.lockId} className="py-3 text-sm">
            <p className="font-medium text-ink">{lock.childName}</p>
            <p className="text-ink-soft">Lý do: {lock.reason}</p>
            <p className="text-ink-soft">Bởi {lock.lockedByName} · {formatDateTime(lock.lockedAt)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
