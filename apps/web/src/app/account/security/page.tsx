"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { StaffPage } from "@/components/staff-shell";
import { Notice } from "@/features/classrooms/classroom-shell";
import { AccountNavigation } from "@/features/account/account-navigation";
import { AccountHeader } from "@/features/account/account-header";
import { ChangePasswordPanel } from "@/features/account/change-password-panel";

export default function AccountSecurityPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !session) router.replace("/login"); }, [loading, session, router]);
  if (loading || !session) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  return <StaffPage><main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
    <AccountHeader />
    <AccountNavigation />
    <ChangePasswordPanel initiallyOpen />
  </main></StaffPage>;
}
