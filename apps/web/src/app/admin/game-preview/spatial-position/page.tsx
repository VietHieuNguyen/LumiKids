"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { StaffPage } from "@/components/staff-shell";
import { Notice } from "@/features/classrooms/classroom-shell";
import { GameAssetsApi } from "@/features/game-assets/api";
import { SpatialPositionWorkbench } from "@/features/game-creation/spatial-position-workbench";
import "@/features/game-runtime/components/spatial-scene.css";

export default function SpatialPositionPreviewPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const token = session?.accessToken;
  const client = useMemo(() => token ? new GameAssetsApi(token) : null, [token]);
  useEffect(() => { if (!loading && !session) router.replace("/login"); }, [loading, session, router]);
  if (loading || !session || !client) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!session.user.permissions.includes("READ_GAME_ASSETS")) return <Notice>Bạn chưa có quyền xem thử bằng ảnh thư viện.</Notice>;
  return <StaffPage><SpatialPositionWorkbench key={session.user.userId} client={client} /></StaffPage>;
}
