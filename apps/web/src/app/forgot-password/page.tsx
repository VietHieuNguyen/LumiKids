"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { requestPasswordRecovery, resetForgottenPassword } from "@/lib/auth-api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const returnToEmail = useRef(false);
  const mismatch = confirm.length > 0 && confirm !== password;
  const tooShort = password.length > 0 && password.length < 10;
  useEffect(() => {
    if (sent) codeInput.current?.focus();
    else if (returnToEmail.current) { emailInput.current?.focus(); returnToEmail.current = false; }
  }, [sent]);
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  async function requestCode(event?: FormEvent) {
    event?.preventDefault();
    if (busy || (sent && resendIn > 0)) return;
    setBusy(true); setError("");
    try {
      await requestPasswordRecovery(email);
      setSent(true);
      setResendIn(60);
      setCode("");
      if (sent) requestAnimationFrame(() => codeInput.current?.focus());
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa gửi được yêu cầu. Hãy thử lại."); }
    finally { setBusy(false); }
  }
  async function reset(event: FormEvent) {
    event.preventDefault();
    if (busy || password !== confirm) return;
    setBusy(true); setError("");
    try { await resetForgottenPassword(email, code, password); setPassword(""); setConfirm(""); setCode(""); setDone(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa đặt lại được mật khẩu. Hãy thử lại."); }
    finally { setBusy(false); }
  }
  return <AuthFrame title={done ? "Đã đặt lại mật khẩu" : sent ? "Đặt mật khẩu mới" : "Quên mật khẩu"} lead={done ? "Đăng nhập bằng mật khẩu mới để tiếp tục." : sent ? "Nhập mã từ email và mật khẩu mới." : "Nhập email phụ huynh để nhận mã khôi phục."} artTitle="Trở lại cùng con" artNote="Khôi phục tài khoản để tiếp tục theo dõi việc học của con.">
    {done ? <Link className="lg-submit mt-6 inline-flex items-center justify-center" href="/login?changed=1">Đăng nhập bằng mật khẩu mới</Link> : <>
      <form className="lg-form" onSubmit={sent ? reset : requestCode} aria-busy={busy}>
        <div className="lg-field">
          <label className="lg-label" htmlFor="recovery-email">Email phụ huynh</label>
          <input className="lg-input" id="recovery-email" ref={emailInput} type="email" autoComplete="username" maxLength={254} required value={email} readOnly={sent} disabled={busy} onChange={event => setEmail(event.target.value)} />
        </div>
        {sent && <>
          <div className="lg-field">
            <label className="lg-label" htmlFor="recovery-code">Mã xác nhận từ email</label>
            <input className="lg-input lg-codeInput" id="recovery-code" ref={codeInput} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={code} disabled={busy} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="lg-field">
            <label className="lg-label" htmlFor="recovery-password">Mật khẩu mới</label>
            <div className="lg-passwordWrap">
              <input className="lg-input lg-inputPassword" id="recovery-password" type={show ? "text" : "password"} autoComplete="new-password" minLength={10} maxLength={128} required value={password} disabled={busy} onChange={event => setPassword(event.target.value)} aria-invalid={tooShort} aria-describedby={tooShort ? "recovery-password-hint" : undefined} />
              <button type="button" className="lg-reveal" aria-controls="recovery-password recovery-confirm" aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={show} onClick={() => setShow(value => !value)}>{show ? "Ẩn" : "Hiện"}</button>
            </div>
            {tooShort && <p className="lg-hint lg-fieldError" id="recovery-password-hint">Mật khẩu cần ít nhất 10 ký tự.</p>}
          </div>
          <div className="lg-field">
            <label className="lg-label" htmlFor="recovery-confirm">Nhập lại mật khẩu mới</label>
            <input className="lg-input" id="recovery-confirm" type={show ? "text" : "password"} autoComplete="new-password" minLength={10} maxLength={128} required value={confirm} disabled={busy} onChange={event => setConfirm(event.target.value)} aria-invalid={mismatch} aria-describedby={mismatch ? "recovery-mismatch" : undefined} />
            {mismatch && <p className="lg-hint lg-fieldError" id="recovery-mismatch">Hai mật khẩu chưa giống nhau.</p>}
          </div>
        </>}
        {error && <p role="alert" className="lg-error">{error}</p>}
        <button className="lg-submit" disabled={busy || (sent && mismatch)}>{busy ? "Đang xử lý…" : sent ? "Đặt mật khẩu mới" : "Gửi mã khôi phục"}</button>
      </form>
      {sent && <div className="lg-secondaryActions">
        <button className="lg-secondaryButton" type="button" disabled={busy || resendIn > 0} onClick={() => requestCode()}>{resendIn > 0 ? `Gửi lại mã (${resendIn}s)` : "Gửi lại mã"}</button>
        <button className="lg-secondaryButton" type="button" disabled={busy} onClick={() => { returnToEmail.current = true; setSent(false); setEmail(""); setCode(""); setPassword(""); setConfirm(""); setShow(false); setResendIn(0); setError(""); }}>Dùng email khác</button>
      </div>}
      <p className="lg-help">Thầy cô cần khôi phục tài khoản? Hãy liên hệ quản trị viên của trường.</p>
    </>}
  </AuthFrame>;
}
