import type { Metadata } from "next";
import type { ReactNode } from "react";
import { lumiFontVariables } from "@/lib/lumi-fonts";
import "../login/login.css";

export const metadata: Metadata = {
  title: "Quên mật khẩu | LumiKids",
  description: "Khôi phục mật khẩu tài khoản phụ huynh LumiKids",
};
export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return <div className={`${lumiFontVariables} lg-shell`}>{children}</div>;
}
