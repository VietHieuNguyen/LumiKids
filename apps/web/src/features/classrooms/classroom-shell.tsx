"use client";
import Link from "next/link";
import type { ReactNode } from "react";
export { Panel, StatusPill, ErrorBanner, Dialog } from "./classroom-ui";
import { StaffPage } from "@/components/staff-shell";

/** Page frame shared by the admin and teacher classroom screens. */
export function ClassroomShell({
  title,
  eyebrow,
  back,
  topbarBack,
  topbarBreadcrumbs,
  actions,
  children,
}: {
  title?: string;
  eyebrow?: string;
  back?: { href: string; label: string };
  topbarBack?: { href: string; label?: string };
  topbarBreadcrumbs?: { label: string; href?: string }[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <StaffPage topbarBack={topbarBack} topbarBreadcrumbs={topbarBreadcrumbs}>
      <main className="classroom-workspace mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        {back && !topbarBack && (
          <Link className="mb-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-semibold text-leaf hover:text-ink" href={back.href}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H4m3.5-3.5L4 8l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {back.label}
          </Link>
        )}
        {(title || eyebrow || actions) && (
          <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              {eyebrow && <p className="text-xs font-semibold uppercase tracking-wide text-leaf">{eyebrow}</p>}
              {title && <h1 className="break-words font-display text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h1>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </header>
        )}
        {children}
      </main>
    </StaffPage>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <StaffPage>
      <main className="mx-auto grid max-w-6xl place-items-center px-4 py-24 text-center text-ink-soft" role="status">
        {children}
      </main>
    </StaffPage>
  );
}

/** A tab strip whose tabs are links (so each tab has its own URL and survives reloads). */
export function TabLinks({ tabs, current }: { tabs: { id: string; label: string; href: string; badge?: number }[]; current: string }) {
  return (
    <nav aria-label="Mục" className="mb-5 flex flex-wrap gap-1.5 rounded-2xl border border-line bg-paper p-1.5">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === current ? "page" : undefined}
          className={`flex min-h-11 min-w-0 flex-1 basis-22 items-center justify-center gap-2 rounded-xl px-2 text-center text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
            tab.id === current ? "bg-ink text-white" : "text-ink-soft hover:bg-cream hover:text-ink"
          }`}
        >
          {tab.label}
          {tab.badge ? <span className="rounded-full bg-sun px-1.5 text-xs text-ink">{tab.badge}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
