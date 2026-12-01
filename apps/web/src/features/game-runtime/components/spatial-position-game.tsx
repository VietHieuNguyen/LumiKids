"use client";

import { useEffect } from "react";
import { currentSpatialQuestion } from "@lumikids/shared";
import type { SpatialPositionContent, SpatialPositionState } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { SpatialScene } from "./spatial-scene";

export function SpatialPositionGame({ content, state, onDisplayedQuestion, onReadInstruction, ...props }: RendererCommonProps & { content: SpatialPositionContent; state: SpatialPositionState }) {
  const question = currentSpatialQuestion(content, state);
  const id = question?.id;
  useEffect(() => { if (id) onDisplayedQuestion?.(id); }, [id, onDisplayedQuestion]);
  if (!question) return <p role="status">Bé đã hoàn thành tất cả các câu hỏi!</p>;
  const last = state.lastInteraction;
  const feedback = last?.actionType === "CONFIRM_SPATIAL_POSITION" && last.sourceId === question.id && last.result === "INCORRECT" ? "Bé thử đặt lại con vật nhé!" : undefined;
  return <SpatialScene key={question.id} {...props} animal={question.animal} boxes={{ OPEN: content.boxes.OPEN.assetId, CLOSED: content.boxes.CLOSED.assetId }} frontPolygon={content.boxes.OPEN.frontPolygon} assetBounds={{ ...props.assetBounds, [content.boxes.OPEN.assetId]: content.boxes.OPEN.bounds, [content.boxes.CLOSED.assetId]: content.boxes.CLOSED.bounds }} referenceState={question.zoneId === "INSIDE" ? "OPEN" : "CLOSED"} instruction={question.instruction} progress={{ current: content.questions.indexOf(question) + 1, total: content.questions.length }} feedback={feedback} onReadInstruction={() => onReadInstruction?.()} onConfirm={(zoneId) => props.onAction({ actionType: "CONFIRM_SPATIAL_POSITION", sourceId: question.id, zoneId })} />;
}
