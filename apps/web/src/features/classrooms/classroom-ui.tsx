"use client";
import { useId } from "react";
import type { ReactNode } from "react";

export function Panel({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="admin-panel min-w-0 rounded-xl border border-line bg-paper p-3 sm:p-4">
      <div className="admin-panel-heading mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm leading-5 text-ink-soft">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function StatusPill({ tone, children }: { tone: "green" | "slate" | "amber" | "red" | "blue"; children: ReactNode }) {
  const tones = {
    green: "bg-leaf text-paper",
    slate: "bg-cream text-ink",
    amber: "bg-sun-soft text-[#6f4a00]",
    red: "bg-berry text-paper",
    blue: "bg-[#1d5a73] text-paper",
  } as const;
  return <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-[13px] font-semibold leading-5 ${tones[tone]}`}>{children}</span>;
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="asset-error mb-4 flex flex-wrap items-center gap-3">
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <button type="button" className="asset-button-secondary min-h-11" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

/** A native <dialog> opened as a modal on mount; Escape and the close button both call onClose. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const titleId = useId();
  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      className={`asset-dialog max-h-[85vh] overflow-y-auto [overflow-wrap:anywhere] ${wide ? "max-w-2xl" : "max-w-md"}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 break-words font-display text-2xl font-bold leading-tight">{title}</h2>
          <button type="button" className="asset-icon-button min-h-11 min-w-11 -mr-2 -mt-1" onClick={onClose} aria-label="Đóng">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </dialog>
  );
}

