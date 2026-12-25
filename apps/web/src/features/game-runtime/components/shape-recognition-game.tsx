"use client";
import { useEffect, useState } from "react";
import { SHAPE_LABELS, shapeExample, currentShapeQuestion } from "@lumikids/shared";
import type { ShapeRecognitionContent, ShapeRecognitionState } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { ShapePicture } from "./shape-picture";
import { MeasurementIcon } from "./measurement-icons";

type Props = RendererCommonProps & { content: ShapeRecognitionContent; state: ShapeRecognitionState };

export function ShapeRecognitionGame({ content, state, onAction, onDisplayedQuestion, ...props }: Props) {
  const current = currentShapeQuestion(content, state);
  const [settledEventId, setSettledEventId] = useState<string | null>(null);
  const last = state.lastInteraction?.actionType === "SELECT_SHAPE" ? state.lastInteraction : null;
  const celebrating = last?.result === "CORRECT" && settledEventId !== last.eventId;
  const question = celebrating ? content.questions.find((entry) => entry.id === last.sourceId) ?? current : current;
  useEffect(() => {
    if (!celebrating || !last) return;
    const timer = window.setTimeout(() => setSettledEventId(last.eventId), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 550);
    return () => window.clearTimeout(timer);
  }, [celebrating, last]);
  const questionId = question?.id;
  useEffect(() => {
    if (questionId) onDisplayedQuestion?.(questionId);
  }, [questionId, onDisplayedQuestion]);
  if (!question) return <div role="status" className="shape-finish"><MeasurementIcon name="star" /><p>Bé đã nhận biết xong tất cả các hình!</p></div>;
  const example = shapeExample(question);
  const index = content.questions.findIndex((entry) => entry.id === question.id);
  const wrong = last?.sourceId === question.id && last.result === "INCORRECT";
  return <section className={`shape-game ${celebrating ? "is-celebrating" : ""}`} aria-label="Nhận biết hình">
    <p className="shape-progress">Câu {index + 1}/{content.questions.length}</p>
    <div className="shape-object" key={question.id}>
      {example ? (
        <span className="grid h-full place-items-center text-[clamp(60px,14vmin,140px)] leading-none" aria-hidden="true">{example}</span>
      ) : <ShapePicture {...props} assetId={question.objectAssetId} label="Đồ vật cần quan sát" />}
      {celebrating && <span className="shape-sparkle" aria-hidden="true">★</span>}
    </div>
    {question.focus && <p className="shape-focus">{question.focus}</p>}
    <div className="shape-options" role="group" aria-label="Chọn hình" style={{ "--shape-count": question.options.length } as React.CSSProperties}>
      {question.options.map((option) => {
        const wasPicked = last?.sourceId === question.id && last.targetId === option.id;
        return <button key={option.id} type="button" disabled={celebrating} aria-label={SHAPE_LABELS[option.shape]} className={`shape-option ${wasPicked && wrong ? "is-incorrect" : ""} ${wasPicked && celebrating ? "is-correct" : ""}`} onClick={() => onAction({ actionType: "SELECT_SHAPE", sourceId: question.id, targetId: option.id })}>
          <span className="shape-option-picture"><ShapePicture {...props} assetId={option.assetId} label={SHAPE_LABELS[option.shape]} /></span>
          <span className="shape-option-name">{SHAPE_LABELS[option.shape]}</span>
          {wasPicked && <span key={last.eventId} className={`shape-option-mark ${wrong ? "shape-wrong-mark" : ""}`} aria-hidden="true">{wrong ? "↻" : "✓"}</span>}
        </button>;
      })}
    </div>
    <p role="status" className="sr-only">{wrong ? "Bé thử chọn lại nhé!" : celebrating ? "Đúng rồi!" : "Chọn hình giống với đồ vật."}</p>
  </section>;
}
