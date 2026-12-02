"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GuardianNotification, GuardianNotificationList } from "@lumikids/shared";
import { useAuth } from "@/components/auth-provider";
import { ClassroomApi, classroomError } from "../classrooms/api";
import { FamilyApi } from "./api";
import { GuardianNotificationPanel } from "./guardian-notification-panel";

const POLL_INTERVAL_MS = 30_000;

export function GuardianNotificationBell() {
  const { session, invalidateSession } = useAuth();
  const router = useRouter();
  const accessToken = session?.accessToken;
  const canManageFamily = Boolean(session?.user.permissions.includes("MANAGE_FAMILY"));

  const family = useMemo(() => {
    if (!accessToken || !canManageFamily) return null;
    const classroomApi = new ClassroomApi(accessToken, () => invalidateSession());
    return new FamilyApi(classroomApi);
  }, [accessToken, canManageFamily, invalidateSession]);

  const [open, setOpen] = useState(false);
  const [data, setData] = useState<GuardianNotificationList | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchLatest = useCallback(
    async (signal?: AbortSignal) => {
      if (!family) return;
      try {
        const result = await family.notifications(20, signal);
        if (!signal?.aborted) {
          setData(result);
          setError("");
        }
      } catch (failure) {
        if (!signal?.aborted) setError(classroomError(failure));
      } finally {
        if (!signal?.aborted) setRefreshing(false);
      }
    },
    [family],
  );

  const refreshNow = useCallback(() => {
    setRefreshing(true);
    void fetchLatest();
  }, [fetchLatest]);

  useEffect(() => {
    if (!family) return;
    const controller = new AbortController();
    const sync = (signal?: AbortSignal) => {
      family
        .notifications(20, signal)
        .then((result) => {
          if (!signal?.aborted) {
            setData(result);
            setError("");
          }
        })
        .catch((failure) => {
          if (!signal?.aborted) setError(classroomError(failure));
        });
    };
    sync(controller.signal);

    const interval = window.setInterval(() => sync(), POLL_INTERVAL_MS);
    const onFocus = () => sync();
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [family]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!family) return null;

  const unreadCount = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  async function handleSelect(item: GuardianNotification) {
    setOpen(false);
    if (family && item.readAt === null) {
      const nowIso = new Date().toISOString();
      setData((prev) =>
        prev
          ? {
              unreadCount: Math.max(0, prev.unreadCount - 1),
              items: prev.items.map((entry) =>
                entry.notificationId === item.notificationId
                  ? { ...entry, readAt: nowIso }
                  : entry,
              ),
            }
          : prev,
      );
      void family.markNotificationRead(item.notificationId).catch(() => {});
    }
    router.push(item.targetUrl);
  }

  async function handleMarkAllRead() {
    if (!family || unreadCount === 0) return;
    const nowIso = new Date().toISOString();
    setData((prev) =>
      prev
        ? {
            unreadCount: 0,
            items: prev.items.map((entry) =>
              entry.readAt === null ? { ...entry, readAt: nowIso } : entry,
            ),
          }
        : prev,
    );
    try {
      await family.markAllNotificationsRead();
    } catch (failure) {
      setError(classroomError(failure));
      refreshNow();
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={
          unreadCount > 0 ? `Thông báo bài giao (${unreadCount} chưa đọc)` : "Thông báo bài giao"
        }
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) refreshNow();
        }}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-paper text-ink transition hover:border-leaf hover:text-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-40">
          <GuardianNotificationPanel
            items={items}
            unreadCount={unreadCount}
            loading={refreshing || (data === null && !error)}
            error={error}
            onSelect={(item) => void handleSelect(item)}
            onMarkAllRead={() => void handleMarkAllRead()}
            onRetry={refreshNow}
          />
        </div>
      )}
    </div>
  );
}
