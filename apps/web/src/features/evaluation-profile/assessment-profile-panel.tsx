"use client";
import { useState } from "react";
import type { AssessmentProfileResponse, AssessmentTrendResponse } from "@lumikids/shared";
import { ErrorBanner, Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { AssessmentProfileContent, type ProfileAudience } from "./assessment-profile-content";
import { AssessmentTrend } from "./assessment-trend";
import { CompetencyScoreChart } from "./competency-score-chart";

export function AssessmentProfilePanel({ childId, load, loadTrend, audience = "staff", libraryApi }: {
  childId: string;
  load: (signal: AbortSignal) => Promise<AssessmentProfileResponse>;
  /** FR-4.1 AC-03: the profile over time (adults only). */
  loadTrend?: (signal: AbortSignal) => Promise<AssessmentTrendResponse>;
  audience?: ProfileAudience;
  libraryApi?: GameLibraryApi | null;
}) {
  const profile = useResource(load, childId);
  const trend = useResource(loadTrend ?? null, `trend:${childId}`);
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const loadedProfile = profile.data?.childId === childId ? profile.data : null;
  const activeProfile = loadedProfile
    ? (loadedProfile.profiles.find((item) => item.ageGroup === selectedAge) ?? loadedProfile.profiles[0] ?? null)
    : null;
  return (
    <Panel title="Hồ sơ đánh giá Nhận thức">
      {profile.error ? <ErrorBanner message={profile.error} onRetry={profile.reload} /> :
        loadedProfile ? (
          <AssessmentProfileContent
            data={loadedProfile}
            selectedAge={selectedAge}
            onSelectAge={setSelectedAge}
            audience={audience}
            libraryApi={libraryApi}
          />
        ) : (
          <p className="text-sm text-ink-soft" role="status">Đang tải hồ sơ đánh giá…</p>
        )}
      {loadedProfile && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">Biểu đồ năng lực theo chỉ số</h3>
          <CompetencyScoreChart profile={activeProfile} audience={audience} />
        </div>
      )}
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
