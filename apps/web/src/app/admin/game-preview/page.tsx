"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { StaffPage } from "@/components/staff-shell";
import { Notice } from "@/features/classrooms/classroom-shell";
import { GameAssetsApi } from "@/features/game-assets/api";
import { RuntimePreview } from "@/features/game-runtime/components/runtime-preview";

export default function GamePreviewPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const token = session?.accessToken;
  const client = useMemo(
    () => (token ? new GameAssetsApi(token) : null),
    [token],
  );
  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [loading, session, router]);
  if (loading || !session || !client)
    return (
      <Notice>Đang kiểm tra phiên đăng nhập…</Notice>
    );
  if (!session.user.permissions.includes("READ_GAME_ASSETS"))
    return (
      <Notice>
        <h1 className="mb-4 text-xl font-semibold">
          Bạn chưa có quyền xem thử bằng ảnh thư viện.
        </h1>
        <Link href="/account" className="asset-button-secondary">
          Về tài khoản
        </Link>
      </Notice>
    );
  return (
    <StaffPage><Link href="/admin/game-preview/spatial-position" className="asset-button-secondary m-4">Chơi thử vị trí trong không gian</Link><RuntimePreview
      key={session.user.userId}
      client={client}
      canManageAssets={session.user.permissions.includes("MANAGE_GAME_ASSETS")}
    /></StaffPage>
  );
}
