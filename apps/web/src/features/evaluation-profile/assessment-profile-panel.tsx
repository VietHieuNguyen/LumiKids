"use client";
import type { AssessmentProfileResponse, AssessmentTrendResponse } from "@lumikids/shared";
import { ErrorBanner, Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import { AssessmentProfileContent } from "./assessment-profile-content";
import { AssessmentTrend } from "./assessment-trend";

export function AssessmentProfilePanel({ childId, load, loadTrend }: {
  childId: string;
  load: (signal: AbortSignal) => Promise<AssessmentProfileResponse>;
  /** FR-4.1 AC-03: the profile over time (adults only). */
  loadTrend?: (signal: AbortSignal) => Promise<AssessmentTrendResponse>;
}) {
  const profile = useResource(load, childId);
  const trend = useResource(loadTrend ?? null, `trend:${childId}`);
  return (
    <Panel title="Hồ sơ đánh giá Nhận thức">
      {profile.error ? <ErrorBanner message={profile.error} onRetry={profile.reload} /> :
        profile.data?.childId === childId ? <AssessmentProfileContent data={profile.data} /> :
          <p className="text-sm text-ink-soft" role="status">Đang tải hồ sơ đánh giá…</p>}
      {loadTrend && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">Xu hướng theo thời gian</h3>
          {trend.error ? <ErrorBanner message={trend.error} onRetry={trend.reload} /> :
            trend.data?.childId === childId ? <AssessmentTrend data={trend.data} /> :
              <p className="text-sm text-ink-soft" role="status">Đang tải xu hướng…</p>}
        </div>
      )}
    </Panel>
  );
}
