"use client";

import { useEffect, useRef } from "react";
import { turnstileSiteKey } from "./auth-api";

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

let loading: Promise<Widget> | undefined;
const failure = () => new Error("Không thể xác minh. Kiểm tra kết nối rồi thử lại.");

function loadWidget() {
  return loading ??= new Promise<Widget>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(failure());
    };
    const timer = setTimeout(fail, 12000);
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      const api = (window as Window & { turnstile?: Widget }).turnstile;
      if (api) resolve(api);
      else fail();
    };
    document.head.append(script);
  });
}

export function useTurnstile(action: "register" | "resend") {
  const container = useRef<HTMLDivElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  async function verify() {
    const sitekey = await turnstileSiteKey();
    if (!sitekey) return undefined;
    const api = await loadWidget();
    const element = container.current;
    if (!element) throw failure();
    let id: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<string>((resolve, reject) => {
        const fail = () => reject(failure());
        cancel.current = fail;
        timer = setTimeout(fail, 120000);
        id = api.render(element, {
          sitekey, action, appearance: "interaction-only", size: "compact", retry: "never",
          callback: (token: string) => token ? resolve(token) : fail(),
          "before-interactive-callback": () => element.scrollIntoView({ block: "center" }),
          "error-callback": fail,
          "timeout-callback": fail,
          "expired-callback": fail,
        });
      });
    } finally {
      cancel.current = null;
      clearTimeout(timer);
      if (id) api.remove(id);
    }
  }

  return { verify, widget: <div ref={container} className="empty:hidden mx-auto" /> };
}
