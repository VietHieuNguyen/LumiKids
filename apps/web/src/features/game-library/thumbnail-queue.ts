let active = 0;
const waiting = new Set<() => void>();
function drain() {
  for (const start of waiting) {
    if (active >= 4) break;
    waiting.delete(start);
    start();
  }
}

export function observeThumbnail(node: Element, load: (signal: AbortSignal) => Promise<void>) {
  const abort = new AbortController();
  let started = false;
  const start = () => {
    started = true;
    active++;
    void load(abort.signal)
      .catch(() => {
        // The cover retains its category symbol if the image is unavailable.
      })
      .finally(() => {
        active--;
        drain();
      });
  };
  const schedule = () => {
    if (!started && !abort.signal.aborted) {
      waiting.add(start);
      drain();
    }
  };
  const observer =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          ([entry]) => {
            if (entry?.isIntersecting) schedule();
            else waiting.delete(start);
          },
          { rootMargin: "120px" },
        );
  if (observer) observer.observe(node);
  else schedule();
  return () => {
    observer?.disconnect();
    waiting.delete(start);
    abort.abort();
  };
}
