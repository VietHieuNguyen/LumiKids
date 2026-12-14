import type { ChildAssignment } from "@lumikids/shared";
import type { GameplayApi } from "./api";

export function replayDelay(round: number, random = Math.random()) {
  const floor = Math.min(80, 20 * 2 ** Math.min(round, 2));
  return Math.round((floor + random * Math.min(40, floor)) * 1000);
}

export function requestsOf(item: ChildAssignment) {
  return item.replayRequests ?? (item.replayRequest ? [item.replayRequest] : []);
}

function replayKey(assignmentId: string, request: { versionId?: string | null }) {
  return assignmentId + "/" + (request.versionId ?? "time");
}

export function watchReplays(
  api: Pick<GameplayApi, "pendingReplays" | "assignments">,
  items: ChildAssignment[],
  update: (items: ChildAssignment[]) => void,
  status: (message: string) => void,
) {
  const pending = new Map(items.flatMap(item => requestsOf(item)
    .filter(request => request.status === "PENDING")
    .map(request => [replayKey(item.assignmentId, request), request.requestId ?? request.requestedAt] as const)));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AbortController | undefined;
  let round = 0;
  let lastCheck = -Infinity;
  let stopped = !pending.size;

  function visible() {
    return !stopped && !document.hidden && navigator.onLine;
  }

  function schedule() {
    clearTimeout(timer);
    if (visible()) timer = setTimeout(() => void check(), replayDelay(round++));
  }

  async function check(manual = false) {
    if (!visible() || active) return;
    if (manual && Date.now() - lastCheck < 3000) return;
    lastCheck = Date.now();
    clearTimeout(timer);
    const controller = new AbortController();
    active = controller;
    const { signal } = controller;
    if (manual) status("Đang kiểm tra…");
    try {
      const result = await api.pendingReplays(signal);
      if (signal.aborted) return;
      if (pending.size === result.length &&
          result.every(row => pending.get(replayKey(row.assignmentId, row)) === (row.requestId ?? row.requestedAt))) {
        status(manual ? "Cô chưa trả lời. Con chờ thêm nhé!" : "");
        return;
      }
      const next = await api.assignments(signal);
      if (signal.aborted) return;
      const approved = next.some(item => requestsOf(item).some(request =>
        request.status === "APPROVED" &&
        pending.get(replayKey(item.assignmentId, request)) === (request.requestId ?? request.requestedAt)));
      status(approved ? "Cô đã đồng ý cho con chơi tiếp!" : "Bài của con đã được cập nhật.");
      update(next);
      stopped = true;
    } catch {
      if (!signal.aborted) status("Chưa kiểm tra được. Hệ thống sẽ thử lại.");
    } finally {
      if (active === controller) {
        active = undefined;
        schedule();
      }
    }
  }

  function pause() {
    clearTimeout(timer);
    active?.abort();
    active = undefined;
  }

  function resume() {
    if (visible()) void check();
    else pause();
  }

  if (!stopped) {
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", pause);
    schedule();
  }
  return {
    check: () => void check(true),
    stop() {
      stopped = true;
      pause();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", pause);
    },
  };
}
