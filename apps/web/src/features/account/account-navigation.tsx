"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AccountNavigation() {
  const pathname = usePathname();
  return <nav aria-label="Cài đặt tài khoản" className="my-4 flex flex-wrap gap-2 border-b border-line pb-3">
    {[{ href: "/account", label: "Thông tin cá nhân" }, { href: "/account/security", label: "Mật khẩu và bảo mật" }].map(item => <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold transition-colors ${pathname === item.href ? "bg-ink text-white" : "text-ink-soft hover:bg-leaf-soft hover:text-ink"}`}>{item.label}</Link>)}
  </nav>;
}
