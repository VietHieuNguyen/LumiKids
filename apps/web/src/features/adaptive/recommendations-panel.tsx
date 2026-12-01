"use client";
import type { ReactNode } from "react";
import type { Recommendation, RecommendationsResponse } from "@lumikids/shared";
import { Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import { RecommendationsContent } from "./recommendations-content";

/**
 * FR-4.2: up to three activities for the child's weakest criteria, each with a version at the
 * suggested difficulty. Nothing is assigned from here; `action` / `actionAll` lead the adult to the
 * adaptive assignment, which picks the version and asks for confirmation.
 */
export function RecommendationsPanel({ childId, load, action, actionAll, reloadKey = "", audience = "teacher" }: {
  childId: string;
  load: (signal: AbortSignal) => Promise<RecommendationsResponse>;
  action: (item: Recommendation) => ReactNode;
  actionAll?: (items: Recommendation[]) => ReactNode;
  reloadKey?: string;
  audience?: "teacher" | "guardian";
}) {
  const data = useResource(load, `recommendations:${childId}:${reloadKey}`);
  return (
    <Panel
      title="Gợi ý luyện tập"
      description="Hệ thống chọn hoạt động theo chỉ số cần luyện nhất; khi giao, hệ thống chọn phiên bản đúng độ khó của trẻ. Người lớn xác nhận trước khi trẻ chơi."
    >
      <RecommendationsContent data={data.data} action={action} actionAll={actionAll} audience={audience} loading={data.loading} error={data.error} onRetry={data.reload} />
    </Panel>
  );
}
