"use client";
import { useState } from "react";
import type { AssessmentProfileResponse, AssessmentTrendResponse } from "@lumikids/shared";
import { ErrorBanner, Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { AssessmentProfileContent, ProfileAgeSelect, type ProfileAudience } from "./assessment-profile-content";
import { AssessmentTrend } from "./assessment-trend";
import { CompetencyScoreChart } from "./competency-score-chart";

export type AssessmentView = "overview" | "trend" | "criteria";

/** One section of the child's assessment: the profile summary, its trend, or the score of each criterion. */
export function AssessmentProfilePanel({ childId, view = "overview", load, loadTrend, audience = "staff", libraryApi }: {
  childId: string;
  view?: AssessmentView;
  load: (signal: AbortSignal) => Promise<AssessmentProfileResponse>;
  /** FR-4.1 AC-03: the profile over time (adults only). */
  loadTrend?: (signal: AbortSignal) => Promise<AssessmentTrendResponse>;
  audience?: ProfileAudience;
  libraryApi?: GameLibraryApi | null;
}) {
  const profile = useResource(load, childId);
  const trend = useResource(view === "trend" && loadTrend ? loadTrend : null, `trend:${childId}`);
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const loadedProfile = profile.data?.childId === childId ? profile.data : null;
  const activeProfile = loadedProfile
    ? (loadedProfile.profiles.find((item) => item.ageGroup === selectedAge) ?? loadedProfile.profiles[0] ?? null)
    : null;

  if (view === "trend") {
    return (
      <Panel title="Xu hướng theo thời gian">
        {trend.error ? <ErrorBanner message={trend.error} onRetry={trend.reload} /> :
          trend.data?.childId === childId ? <AssessmentTrend data={trend.data} /> :
            <p className="text-sm text-ink-soft" role="status">Đang tải xu hướng…</p>}
      </Panel>
    );
  }

  if (view === "criteria") {
    return (
      <Panel title="Điểm từng chỉ số" description="Mỗi chỉ số hiển thị mức và điểm đã tổng hợp từ các lượt chơi.">
        {profile.error ? <ErrorBanner message={profile.error} onRetry={profile.reload} /> :
          loadedProfile ? (
            <div className="space-y-4">
              <ProfileAgeSelect data={loadedProfile} value={activeProfile?.ageGroup} onChange={setSelectedAge} />
              <CompetencyScoreChart profile={activeProfile} audience={audience} />
            </div>
          ) :
            <p className="text-sm text-ink-soft" role="status">Đang tải chỉ số…</p>}
      </Panel>
    );
  }

  return (
    <Panel title="Hồ sơ phát triển">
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
    </Panel>
  );
}
