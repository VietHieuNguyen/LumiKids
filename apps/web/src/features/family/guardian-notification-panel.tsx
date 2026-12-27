import type { GuardianNotification } from "@lumikids/shared";

const timeFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatNotificationTime(iso: string, now = Date.now()): string {
  const created = Date.parse(iso);
  if (Number.isNaN(created)) return "";
  const diffMinutes = Math.max(0, Math.floor((now - created) / 60_000));
  if (diffMinutes < 1) return "Vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  return timeFormatter.format(new Date(created));
}

const NOTIFICATION_TYPE_BADGE = {
  ACTIVITY_ASSIGNED: {
    label: "Bài giao",
    className: "bg-sun-soft text-[#8a5a00]",
  },
  TEACHER_ASSESSMENT_PUBLISHED: {
    label: "Nhận xét",
    className: "bg-sky text-[#1d5a73]",
  },
  CLASS_TRANSFERRED: {
    label: "Lớp học",
    className: "bg-leaf-soft text-ink",
  },
} as const;

export function GuardianNotificationPanel({
  items,
  unreadCount,
  loading,
  error,
  onSelect,
  onMarkAllRead,
  onRetry,
}: {
  items: readonly GuardianNotification[];
  unreadCount: number;
  loading: boolean;
  error: string;
  onSelect: (item: GuardianNotification) => void;
  onMarkAllRead: () => void;
  onRetry?: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Thông báo"
      className="w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-line bg-paper shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-line bg-cream/50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-ink">Thông báo</h2>
          {unreadCount > 0 && (
            <span className="rounded-full bg-berry/15 px-2 py-0.5 text-[11px] font-bold text-berry">
              {unreadCount} mới
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-xs font-semibold text-leaf lumi-text-action"
          >
            Đọc tất cả
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 bg-berry/10 px-4 py-2.5 text-xs text-berry">
          <span>{error}</span>
          {onRetry && (
            <button type="button" onClick={onRetry} className="font-semibold lumi-text-action">
              Thử lại
            </button>
          )}
        </div>
      )}

      {loading && items.length === 0 ? (
        <p role="status" className="px-4 py-6 text-center text-xs text-ink-soft">
          Đang tải thông báo…
        </p>
      ) : items.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-ink-soft">
          Chưa có thông báo nào.
        </p>
      ) : (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto">
          {items.map((item) => {
            const unread = item.readAt === null;
            const badge = NOTIFICATION_TYPE_BADGE[item.type];
            return (
              <li key={item.notificationId}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-cream/60 ${
                    unread ? "bg-leaf-soft/35" : "bg-paper"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      unread ? "bg-leaf" : "bg-transparent"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${badge.className}`}>
                          {badge.label}
                        </span>
                        <span className="truncate text-[11px] font-bold text-ink">
                          {item.childName}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-ink-soft">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs font-semibold text-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-soft">
                      {item.body}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
