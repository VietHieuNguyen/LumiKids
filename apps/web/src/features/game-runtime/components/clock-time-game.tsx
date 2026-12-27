"use client";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { currentClockQuestion } from "@lumikids/shared";
import type { ClockTimeContent, ClockTimeState, ClockQuestion } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { MeasurementIcon } from "./measurement-icons";
import { angleToClockPosition, pointerClockAngle, createClockDraft, adjustClockHand, clockConfirmation } from "../model/clock-hands";
import type { ClockHand } from "../model/clock-hands";

type Props = RendererCommonProps & { content: ClockTimeContent; state: ClockTimeState };
export function ClockTimeGame({ content, state, onAction, onDisplayedQuestion }: Props) {
  const current = currentClockQuestion(content, state);
  const last = state.lastInteraction?.actionType === "SET_CLOCK" ? state.lastInteraction : null;
  const [settledId, setSettledId] = useState<string | null>(null);
  const celebrating = last?.result === "CORRECT" && settledId !== last.eventId;
  const question = celebrating ? content.questions.find((entry) => entry.id === last.sourceId) ?? current : current;
  useEffect(() => {
    if (!celebrating || !last) return;
    const timer = window.setTimeout(() => setSettledId(last.eventId), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 550);
    return () => window.clearTimeout(timer);
  }, [celebrating, last]);
  const questionId = question?.id;
  useEffect(() => { if (questionId) onDisplayedQuestion?.(questionId); }, [questionId, onDisplayedQuestion]);
  if (!question) return <div className="clock-finish" role="status"><MeasurementIcon name="star" /><span className="sr-only">Bé đã chỉnh đúng tất cả các giờ!</span></div>;
  return <ClockQuestionBoard key={question.id} content={content} state={state} onAction={onAction} question={question} celebrating={Boolean(celebrating)} />;
}

function ClockQuestionBoard({ content, state, onAction, question, celebrating }: Pick<Props, "content" | "state" | "onAction"> & { question: ClockQuestion; celebrating: boolean }) {
  const [draft, setDraft] = useState(() => createClockDraft(question.start));
  const [selected, setSelected] = useState<ClockHand>("hour");
  const [preview, setPreview] = useState<{ hand: ClockHand; angle: number } | null>(null);
  const dial = useRef<SVGSVGElement>(null);
  const drag = useRef<{ hand: ClockHand; pointerId: number; angle: number } | null>(null);
  const last = state.lastInteraction?.actionType === "SET_CLOCK" ? state.lastInteraction : null;
  const wrong = last?.sourceId === question.id && last.result === "INCORRECT";
  function angleAt(event: PointerEvent<SVGGElement>) {
    const rect = dial.current!.getBoundingClientRect();
    return pointerClockAngle(event.clientX, event.clientY, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }
  function start(event: PointerEvent<SVGGElement>, hand: ClockHand) {
    if (celebrating || event.button !== 0) return;
    event.preventDefault();
    setSelected(hand);
    event.currentTarget.focus();
    const angle = angleAt(event);
    drag.current = { hand, pointerId: event.pointerId, angle };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<SVGGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    active.angle = angleAt(event);
    setPreview({ hand: active.hand, angle: active.angle });
  }
  function finish(event: PointerEvent<SVGGElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const angle = angleAt(event);
    setDraft((value) => adjustClockHand(value, active.hand, angleToClockPosition(angle, active.hand)));
    drag.current = null;
    setPreview(null);
  }
  function cancel() { drag.current = null; setPreview(null); }
  function step(hand: ClockHand, direction: number) {
    if (celebrating) return;
    setSelected(hand);
    setDraft((value) => adjustClockHand(value, hand, value.hands[hand] + direction * (hand === "hour" ? 1 : 5)));
  }
  function renderHand(hand: ClockHand) {
    const hour = hand === "hour";
    const angle = preview?.hand === hand ? preview.angle : draft.hands[hand] * (hour ? 30 : 6);
    const length = hour ? 112 : 168;
    const label = `${hour ? "Kim giờ" : "Kim phút"} chỉ số ${hour ? draft.hands.hour || 12 : draft.hands.minute / 5 || 12}`;
    return <g className={`clock-hand clock-hand-${hand} ${selected === hand ? "is-selected" : ""} ${preview?.hand === hand ? "is-dragging" : ""}`} transform={`rotate(${angle} 250 250)`} role="slider" tabIndex={celebrating ? -1 : 0} aria-label={label} aria-valuemin={0} aria-valuemax={hour ? 11 : 55} aria-valuenow={draft.hands[hand]} aria-valuetext={label} aria-disabled={celebrating} onFocus={() => setSelected(hand)} onPointerDown={(event) => start(event, hand)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={(event) => { if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(event.key)) { event.preventDefault(); step(hand, event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : -1); } }}>
      <line className="clock-hand-hit" x1="250" y1="250" x2="250" y2={250-length} stroke="transparent" strokeWidth="76" />
      <line className="clock-hand-ink" x1="250" y1="265" x2="250" y2={250-length} strokeWidth={hour ? 18 : 10} strokeLinecap="round" />
      <circle cx="250" cy={250-length} r={hour ? 11 : 8} className="clock-hand-tip" />
    </g>;
  }
  return <section className={`clock-game ${celebrating ? "is-celebrating" : ""}`} aria-label="Xem giờ">
    <p className="clock-progress">Câu {content.questions.findIndex((entry) => entry.id === question.id) + 1}/{content.questions.length}</p>
    <div className="clock-dial-wrap">
      <svg ref={dial} viewBox="0 0 500 500" className={`clock-dial ${wrong ? "is-incorrect" : ""}`} key={wrong ? last?.eventId : "dial"} role="group" aria-label={`Kim giờ chỉ số ${draft.hands.hour || 12}, kim phút chỉ số ${draft.hands.minute / 5 || 12}`}>
        <circle cx="250" cy="250" r="239" className="clock-rim" /><circle cx="250" cy="250" r="224" className="clock-face" />
        {Array.from({ length: 60 }, (_, index) => <line key={index} x1="250" y1="36" x2="250" y2={index % 5 === 0 ? 52 : 44} transform={`rotate(${index * 6} 250 250)`} className={index % 5 === 0 ? "clock-major-tick" : "clock-minor-tick"} />)}
        {Array.from({ length: 12 }, (_, index) => index + 1).map((number) => <text key={number} x={250 + 179 * Math.sin(number * Math.PI / 6)} y={250 - 179 * Math.cos(number * Math.PI / 6)} textAnchor="middle" dominantBaseline="central" className="clock-number">{number}</text>)}
        {renderHand("minute")}{renderHand("hour")}<circle cx="250" cy="250" r="18" className="clock-hub" pointerEvents="none" />
      </svg>
      {celebrating && <span className="clock-sparkle" aria-hidden="true">★</span>}
    </div>
    <div className="clock-controls">
      {(["hour", "minute"] as const).map((hand) => <div key={hand} className={`clock-stepper clock-stepper-${hand} ${selected === hand ? "is-selected" : ""}`} role="group" aria-label={hand === "hour" ? "Quay kim giờ" : "Quay kim phút"}>
        <span className="clock-hand-symbol" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="2"/><path d={hand === "hour" ? "M20 22V12" : "M20 25V5"} stroke="currentColor" strokeWidth={hand === "hour" ? 5 : 3} strokeLinecap="round"/></svg></span>
        {([-1, 1] as const).map((direction) => <button key={direction} type="button" disabled={celebrating} aria-label={`${hand === "hour" ? "Kim giờ" : "Kim phút"}: ${direction === 1 ? "tiến" : "lùi"} một nấc`} onClick={() => step(hand, direction)}><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path transform={direction === 1 ? undefined : "translate(24 0) scale(-1 1)"} d="M20 10a8 8 0 1 0-1 7M20 4v6h-6" />
          </svg></button>)}
      </div>)}
      <button type="button" className="clock-confirm" aria-label="Xác nhận giờ" disabled={celebrating || preview !== null} onClick={() => onAction(clockConfirmation(question.id, draft))}><MeasurementIcon name="confirm" /></button>
    </div>
    <span role="status" className="sr-only">{wrong ? "Bé thử quay kim lại nhé!" : celebrating ? "Đúng rồi!" : "Kéo kim hoặc dùng nút xoay, rồi xác nhận."}</span>
  </section>;
}
