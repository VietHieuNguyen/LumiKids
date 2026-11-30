"use client";
import type { ReactNode } from "react";
import type { Recommendation, RecommendationsResponse } from "@lumikids/shared";
import { Panel } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import { RecommendationsContent } from "./recommendations-content";

/**
 * FR-4.2: up to three saved games for the child's weakest criteria at the suggested difficulty.
 * Nothing is assigned from here; `action` leads the adult to the usual assign / pick flow.
 */
export function RecommendationsPanel({ childId, load, action, reloadKey = "", audience = "teacher" }: {
  childId: string;
  load: (signal: AbortSignal) => Promise<RecommendationsResponse>;
  action: (item: Recommendation) => ReactNode;
  reloadKey?: string;
  audience?: "teacher" | "guardian";
}) {
  const data = useResource(load, `recommendations:${childId}:${reloadKey}`);
  return (
    <Panel
      title="Gợi ý luyện tập"
      description="Hệ thống chọn trò theo chỉ số cần luyện nhất và độ khó phù hợp từ các lượt chơi trước. Người lớn xác nhận trước khi trẻ chơi."
    >
      <RecommendationsContent data={data.data} action={action} audience={audience} loading={data.loading} error={data.error} onRetry={data.reload} />
    </Panel>
  );
}
