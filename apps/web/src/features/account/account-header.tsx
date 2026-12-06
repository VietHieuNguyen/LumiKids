"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";

const roleLabels: Record<string, string> = { ROLE_ADMIN: "Quản trị viên", ROLE_TEACHER: "Giáo viên", ROLE_GUARDIAN: "Người giám hộ" };

export function AccountHeader() {
  const { session, logout } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!session) return null;
  const user = session.user;
  async function signOut() {
    setBusy(true); setError("");
    try { await logout(); router.replace("/login"); }
    catch { setError("Đăng xuất chưa thành công. Hãy thử lại."); setBusy(false); }
  }
  return <>
    <header className="flex flex-wrap items-center gap-4">
      <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-line bg-leaf-soft text-2xl font-semibold">{user.fullName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase()}</span>
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="text-sm font-semibold uppercase tracking-wide text-leaf">{user.roles.map(role => roleLabels[role] ?? role).join(", ") || "Chưa được cấp vai trò"}</p>
        <h1 id="account-heading" className="break-words font-display text-3xl font-extrabold leading-tight sm:text-4xl">Xin chào, {user.fullName}</h1>
        <p className="mt-0.5 text-sm text-ink-soft [overflow-wrap:anywhere]">{user.email}</p>
      </div>
      <button type="button" onClick={signOut} disabled={busy} className="asset-button-secondary ml-auto">{busy ? "Đang đăng xuất…" : "Đăng xuất"}</button>
    </header>
    {error && <p role="alert" className="asset-error mt-4">{error}</p>}
  </>;
}
