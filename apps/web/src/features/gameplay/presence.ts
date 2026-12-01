import { PRESENCE_HEARTBEAT_SECONDS } from "@lumikids/shared";
import type { PlayPresence } from "@lumikids/shared";

/** What the reporter needs from the page; a fake in tests. */
export interface PresencePage {
  isHidden(): boolean;
  onVisibilityChange(listener: () => void): () => void;
  setInterval(callback: () => void, ms: number): () => void;
}

export const browserPage: PresencePage = {
  isHidden: () => document.hidden,
  onVisibilityChange(listener) {
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  },
  setInterval(callback, ms) {
    const id = window.setInterval(callback, ms);
    return () => window.clearInterval(id);
  },
};

/**
 * FR-3.6 AC-05: while a session runs, tell the server every few seconds that the game is on screen
 * (ACTIVE), and right away when the page is hidden (PAUSED) or shown again. The server measures the
 * interaction time from this rhythm; nothing is measured on the device. Returns a stop function.
 */
export function startPresence(send: (state: PlayPresence) => void, page: PresencePage = browserPage) {
  let last: PlayPresence | null = null;
  const report = (state: PlayPresence) => {
    // Hidden pages repeat nothing: one PAUSED is enough until the page comes back.
    if (state === "PAUSED" && last === "PAUSED") return;
    last = state;
    send(state);
  };
  const current = (): PlayPresence => (page.isHidden() ? "PAUSED" : "ACTIVE");
  if (page.isHidden()) report("PAUSED");
  const stopVisibility = page.onVisibilityChange(() => report(current()));
  const stopTimer = page.setInterval(() => report(current()), PRESENCE_HEARTBEAT_SECONDS * 1000);
  return () => {
    stopVisibility();
    stopTimer();
  };
}
