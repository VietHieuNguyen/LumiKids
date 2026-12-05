"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { LessonPlan } from "@lumikids/shared";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { ErrorBanner, Notice } from "../classrooms/classroom-shell";
import { LessonPlanApi } from "./api";

/** Full-screen slides built from the same lesson data: a cover, then one slide per step. No separate storage. */
export function LessonPlanPresentPage({ lessonPlanId }: { lessonPlanId: string }) {
  const { session, loading, api, allowed } = useClassroomSession("MANAGE_LESSON_PLANS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed) return <Notice>Tài khoản này chưa soạn được giáo án.</Notice>;
  return <Loader key={`${session.user.userId}:${lessonPlanId}`} api={api} lessonPlanId={lessonPlanId} />;
}

function Loader({ api, lessonPlanId }: { api: NonNullable<ReturnType<typeof useClassroomSession>["api"]>; lessonPlanId: string }) {
  const plans = useMemo(() => new LessonPlanApi(api), [api]);
  const plan = useResource((signal) => plans.detail(lessonPlanId, signal), lessonPlanId);
  if (!plan.data)
    return plan.error ? <div className="p-8"><ErrorBanner message={plan.error} onRetry={plan.reload} /></div> : <Notice>Đang tải giáo án…</Notice>;
  return <Slides plan={plan.data} />;
}

function Slides({ plan }: { plan: LessonPlan }) {
  const total = plan.blocks.length + 1;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowRight" || event.key === " " || event.key === "PageDown") setIndex((i) => Math.min(i + 1, total - 1));
      if (event.key === "ArrowLeft" || event.key === "PageUp") setIndex((i) => Math.max(i - 1, 0));
      if (event.key === "Home") setIndex(0);
      if (event.key === "End") setIndex(total - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  const block = index > 0 ? plan.blocks[index - 1] : null;
  const meta = [plan.ageGroupName, plan.domainCode === "COGNITIVE" ? "Phát triển nhận thức" : plan.domainCode, plan.durationMinutes ? `${plan.durationMinutes} phút` : null].filter(Boolean);

  return (
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="flex items-center justify-between gap-4 px-6 py-3 text-sm text-ink-soft">
        <span className="truncate">{plan.title}</span>
        <Link href={`/teacher/lesson-plans/${plan.lessonPlanId}`} className="asset-text-button">Thoát (Esc)</Link>
      </header>

      <section className="flex flex-1 flex-col justify-center px-8 pb-8 md:px-20" aria-live="polite">
        {block === null ? (
          <div className="space-y-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink-soft">{meta.join(" · ")}</p>
            <h1 className="text-5xl font-bold leading-tight md:text-6xl">{plan.title}</h1>
            {(plan.activityName || plan.topic || plan.subTopic) && (
              <p className="text-2xl text-ink-soft">{[plan.activityName, plan.topic, plan.subTopic].filter(Boolean).join(" · ")}</p>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink-soft">Bước {index} / {plan.blocks.length}{block.durationMinutes ? ` · ${block.durationMinutes} phút` : ""}</p>
            <h2 className="text-4xl font-bold leading-tight md:text-5xl">{block.title}</h2>
            {block.instruction && <p className="whitespace-pre-wrap text-2xl leading-relaxed">{block.instruction}</p>}
            {block.game?.available && (
              <a className="asset-button-primary inline-flex text-lg" href={`/teacher/games/${block.game.versionId}`} target="_blank" rel="noreferrer">
                Mở trò chơi: {block.game.name}
              </a>
            )}
            {block.game && !block.game.available && <p className="text-lg text-[#805b13]">Trò chơi đã gỡ khỏi kho; chọn trò khác trong phần soạn.</p>}
          </div>
        )}
      </section>

      <footer className="flex items-center justify-between gap-4 border-t border-line px-6 py-4">
        <button type="button" className="asset-button-secondary" onClick={() => setIndex((i) => Math.max(i - 1, 0))} disabled={index === 0}>← Trước</button>
        <div className="flex items-center gap-1.5" aria-label={`Trang ${index + 1} / ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={i === 0 ? "Trang bìa" : `Bước ${i}`}
              aria-current={i === index ? "step" : undefined}
              className={`h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-leaf" : "w-2.5 bg-cream"}`}
            />
          ))}
        </div>
        <button type="button" className="lumi-button-sun" onClick={() => setIndex((i) => Math.min(i + 1, total - 1))} disabled={index === total - 1}>Tiếp →</button>
      </footer>
    </main>
  );
}
