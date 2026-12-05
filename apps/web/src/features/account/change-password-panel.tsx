"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { changePassword } from "@/lib/auth-api";

/** Own password change. The API ends every session, so the user signs in again with the new one. */
export function ChangePasswordPanel({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const { session, invalidateSession } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(initiallyOpen);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mismatch = confirm.length > 0 && confirm !== next;
  const tooShort = next.length > 0 && next.length < 10;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || busy || mismatch || tooShort) return;
    setBusy(true);
    setError("");
    try {
      await changePassword(session.accessToken, current, next);
      invalidateSession();
      router.replace("/login?changed=1");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Chưa đổi được mật khẩu.");
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="password-heading" className="mx-auto w-full max-w-lg rounded-2xl border border-line bg-paper p-5 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="password-heading" className="font-display text-xl font-bold">Đổi mật khẩu</h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-soft">Xác nhận mật khẩu hiện tại, sau đó chọn mật khẩu mới cho tài khoản.</p>
        </div>
        {!open && (
          <button type="button" className="asset-button-secondary" onClick={() => setOpen(true)}>
            Đổi mật khẩu
          </button>
        )}
      </div>
      {open && (
        <form className="mt-6 grid gap-5" onSubmit={submit} aria-busy={busy}>
          <div>
            <label className="asset-label" htmlFor="pw-current">Mật khẩu hiện tại</label>
            <input id="pw-current" type={show ? "text" : "password"} className="asset-input mt-2 min-h-12" autoComplete="current-password" required maxLength={256} disabled={busy} value={current} onChange={(event) => setCurrent(event.target.value)} />
          </div>
          <div>
            <label className="asset-label" htmlFor="pw-new">Mật khẩu mới</label>
            <input id="pw-new" type={show ? "text" : "password"} className="asset-input mt-2 min-h-12" autoComplete="new-password" required minLength={10} maxLength={128} disabled={busy} aria-describedby={tooShort ? "pw-new-hint" : undefined} aria-invalid={tooShort} value={next} onChange={(event) => setNext(event.target.value)} />
            {tooShort && <p id="pw-new-hint" className="mt-1 text-xs text-berry">Mật khẩu cần ít nhất 10 ký tự.</p>}
          </div>
          <div>
            <label className="asset-label" htmlFor="pw-confirm">Nhập lại mật khẩu mới</label>
            <input id="pw-confirm" type={show ? "text" : "password"} className="asset-input mt-2 min-h-12" autoComplete="new-password" required maxLength={128} disabled={busy} aria-invalid={mismatch} aria-describedby={mismatch ? "pw-confirm-error" : undefined} value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            {mismatch && <p id="pw-confirm-error" className="mt-1 text-xs text-berry">Hai mật khẩu chưa giống nhau.</p>}
          </div>
          <label className="-my-1 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5 accent-[#2f8a4d]" checked={show} onChange={(event) => setShow(event.target.checked)} />
            Hiện mật khẩu
          </label>
          <p className="rounded-lg border border-line bg-cream px-3.5 py-3 text-xs leading-5 text-ink-soft">Sau khi lưu, bạn cần đăng nhập lại bằng mật khẩu mới trên các thiết bị đang sử dụng.</p>
          {error && <p role="alert" className="asset-error">{error}</p>}
          <div className="grid gap-2 border-t border-line pt-5">
            <button className="asset-button-primary min-h-12 w-full justify-center" disabled={busy || mismatch || tooShort || !current || !next || !confirm}>
              {busy ? "Đang lưu…" : "Lưu mật khẩu mới"}
            </button>
            <button type="button" className="min-h-11 rounded-lg text-sm font-semibold text-ink-soft transition-colors hover:bg-leaf-soft hover:text-ink disabled:opacity-50" disabled={busy} onClick={() => { if (initiallyOpen) { router.push("/account"); return; } setOpen(false); setError(""); setCurrent(""); setNext(""); setConfirm(""); }}>
              Hủy
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
