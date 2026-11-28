"use client";
import type { AssessmentProfileResponse } from "@lumikids/shared";
import { ErrorBanner, Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import { AssessmentProfileContent } from "./assessment-profile-content";

export function AssessmentProfilePanel({ childId, load }: {
  childId: string;
  load: (signal: AbortSignal) => Promise<AssessmentProfileResponse>;
}) {
  const profile = useResource(load, childId);
  return (
    <Panel title="Hồ sơ đánh giá Nhận thức">
      {profile.error ? <ErrorBanner message={profile.error} onRetry={profile.reload} /> :
        profile.data?.childId === childId ? <AssessmentProfileContent data={profile.data} /> :
          <p className="text-sm text-ink-soft" role="status">Đang tải hồ sơ đánh giá…</p>}
    </Panel>
  );
}
