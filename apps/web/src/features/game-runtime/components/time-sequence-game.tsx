"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { currentTimeSequenceStage, timeSequenceSlots, WEEK_DAYS, WEEK_DAY_LABELS, TIME_SLOTS, TIME_SLOT_LABELS } from "@lumikids/shared";
import type { TimeSequenceContent, TimeSequenceState, TimeSequenceStage, WeekDay } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { ShapePicture } from "./shape-picture";
import { MeasurementIcon } from "./measurement-icons";
import { placeTimeCard, timeSequenceConfirmation } from "../model/time-sequence-placements";
import type { TimePlacements } from "../model/time-sequence-placements";

/** How a day is written for children who do not read words yet. */
const DAY_NUMBERS: Record<WeekDay, string> = { MONDAY: "2", TUESDAY: "3", WEDNESDAY: "4", THURSDAY: "5", FRIDAY: "6", SATURDAY: "7", SUNDAY: "CN" };

type Props = RendererCommonProps & { content: TimeSequenceContent; state: TimeSequenceState };

export function TimeSequenceGame({ content, state, onDisplayedQuestion, ...props }: Props) {
  const current = currentTimeSequenceStage(content, state);
  const last = state.lastInteraction?.actionType === "CONFIRM_TIME_SEQUENCE" ? state.lastInteraction : null;
  const [settled, setSettled] = useState<string | null>(null);
  const celebrating = last?.result === "CORRECT" && settled !== last.eventId;
  const stage = celebrating ? content.stages.find((entry) => entry.id === last.sourceId) ?? current : current;
  useEffect(() => {
    if (!celebrating || !last) return;
    const timer = window.setTimeout(() => setSettled(last.eventId), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 650);
    return () => window.clearTimeout(timer);
  }, [celebrating, last]);
  const stageId = stage?.id;
  useEffect(() => { if (stageId) onDisplayedQuestion?.(stageId); }, [stageId, onDisplayedQuestion]);
  if (!stage) return <div className="time-finish" role="status"><MeasurementIcon name="star" /><p>Bé đã hoàn thành tất cả các màn!</p></div>;
  return <section className={`time-game ${celebrating ? "is-celebrating" : ""}`} aria-label="Thứ tự thời gian">
    <p className="time-progress">Màn {content.stages.findIndex((entry) => entry.id === stage.id) + 1}/{content.stages.length}</p>
    <TimeStage key={stage.id} {...props} stage={stage} celebrating={celebrating} wrongEvent={last?.sourceId === stage.id && last.result === "INCORRECT" ? last.eventId : undefined} />
  </section>;
}

function TimeStage({ stage, celebrating, wrongEvent, ...props }: RendererCommonProps & { stage: TimeSequenceStage; celebrating: boolean; wrongEvent?: string }) {
  const [placements, setPlacements] = useState<TimePlacements>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ cardId: string; x: number; y: number } | null>(null);
  const [settledWrong, setSettledWrong] = useState<string | null>(null);
  const pointer = useRef<{ id: number; cardId: string; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const scope = useRef<HTMLDivElement>(null);
  const slots = timeSequenceSlots(stage);
  const cards = stage.mode === "WEEK_TRAIN" ? stage.cards : stage.cards.map((card) => card.id);
  const returningWrong = Boolean(wrongEvent && settledWrong !== wrongEvent);
  const locked = celebrating || returningWrong;
  useEffect(() => {
    if (!returningWrong || !wrongEvent) return;
    const timer = window.setTimeout(() => {
      setPlacements({});
      setSelected(null);
      setSettledWrong(wrongEvent);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 420);
    return () => window.clearTimeout(timer);
  }, [returningWrong, wrongEvent]);
  const label = (id: string) => stage.mode === "WEEK_TRAIN" ? WEEK_DAY_LABELS[id as WeekDay] : `Tranh hoạt động ${cards.indexOf(id) + 1}`;
  function moveCard(cardId: string, slotId: string | null) {
    if (locked) return;
    const next = placeTimeCard(placements, cardId, slotId);
    setPlacements(next);
    setSelected(null);
    if (slotId !== null) {
      const nextAction = timeSequenceConfirmation(stage, next);
      if (nextAction) props.onAction(nextAction);
    }
  }
  function start(event: PointerEvent<HTMLButtonElement>, cardId: string) {
    if (locked || event.button !== 0) return;
    suppressClick.current = false;
    pointer.current = { id: event.pointerId, cardId, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - active.x, event.clientY - active.y) > 8) active.moved = true;
    if (active.moved) setDrag({ cardId: active.cardId, x: event.clientX, y: event.clientY });
  }
  function end(event: PointerEvent<HTMLButtonElement>) {
    const active = pointer.current;
    pointer.current = null;
    setDrag(null);
    if (!active || !active.moved) return;
    suppressClick.current = true;
    const target = document.elementsFromPoint(event.clientX, event.clientY).map((element) => element.closest<HTMLElement>("[data-time-slot]")).find((element) => element && scope.current?.contains(element));
    moveCard(active.cardId, target?.dataset.timeSlot ?? null);
  }
  function picture(id: string) {
    // Children do not read yet: a day is shown by its number (Thứ Hai = 2 … Thứ Bảy = 7, Chủ Nhật = CN).
    if (stage.mode === "WEEK_TRAIN") return <span className="time-day-number">{DAY_NUMBERS[id as WeekDay]}</span>;
    const card = stage.cards.find((entry) => entry.id === id)!;
    return <ShapePicture {...props} assetId={card.assetId} label={label(id)} />;
  }
  function card(id: string) {
    return <button key={id} type="button" data-time-card={id} disabled={locked} aria-label={`Thẻ ${label(id)}`} aria-pressed={selected === id} className={`time-card ${selected === id ? "is-selected" : ""} ${drag?.cardId === id ? "is-dragging" : ""}`} onPointerDown={(event) => start(event, id)} onPointerMove={move} onPointerUp={end} onPointerCancel={() => { pointer.current = null; setDrag(null); }} onClick={(event) => { event.stopPropagation(); if (suppressClick.current) { suppressClick.current = false; return; } const occupied = Object.keys(placements).find((slot) => placements[slot] === id); if (selected && selected !== id && occupied) moveCard(selected, occupied); else setSelected((previous) => previous === id ? null : id); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); suppressClick.current = false; event.currentTarget.click(); } if (event.key === "Escape") setSelected(null); if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); moveCard(id, null); } }}>{picture(id)}</button>;
  }
  function slot(slotId: string, title: string, index: number) {
    const cardId = placements[slotId];
    return <div key={slotId} className="time-slot" data-time-slot={slotId}>
      <button type="button" className="time-slot-target" disabled={locked} aria-label={`${title}${cardId ? `, ${label(cardId)}` : ", ô trống"}`} onClick={() => { if (selected) moveCard(selected, slotId); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }}>{stage.mode === "WEEK_TRAIN" ? <span className="time-day-number" aria-hidden="true">{cardId ? null : "?"}</span> : <><span aria-hidden="true">{["☾", "☀", "✦"][index]}</span><span>{title}</span></>}</button>
      {cardId && <div className="time-placed">{card(cardId)}</div>}
    </div>;
  }
  return <div ref={scope} className={`time-stage ${stage.mode === "WEEK_TRAIN" ? "time-train-stage" : "time-diary-stage"}`} onKeyDown={(event) => { if (event.key === "Escape") setSelected(null); }}>
    <div key={wrongEvent ?? "ready"} className={`time-board ${returningWrong ? "is-incorrect" : ""}`}>
      {stage.mode === "WEEK_TRAIN" ? <><span className="time-train-engine" aria-hidden="true">🚂</span><div className="time-wagons">{WEEK_DAYS.map((day, index) => slots.includes(day) ? slot(day, `Toa ${index + 1}`, index) : <div className="time-wagon-fixed" key={day} role="img" aria-label={`Toa ${index + 1}: ${WEEK_DAY_LABELS[day]}`}><strong className="time-day-number" aria-hidden="true">{DAY_NUMBERS[day]}</strong></div>)}</div></> : <div className="time-diary">{TIME_SLOTS.map((day, index) => slot(day, TIME_SLOT_LABELS[day], index))}</div>}
      {celebrating && <span className="time-celebration" aria-hidden="true">★ ✓ ★</span>}
    </div>
    <div className="time-tray" aria-label="Khay thẻ">
      <button
        type="button"
        className="time-return"
        aria-label="Trả thẻ đã chọn về khay"
        disabled={!selected || locked}
        onClick={() => { if (selected) moveCard(selected, null); }}
      >
        <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30" fill="none"
          stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5 5 12l7 7" />
          <path d="M6 12h13a7 7 0 0 1 0 14h-6" />
        </svg>
      </button>
      {cards.filter((id) => !Object.values(placements).includes(id)).map(card)}
    </div>
    <p className="sr-only" role="status">{celebrating ? "Đúng rồi!" : wrongEvent ? "Bé thử xếp lại nhé!" : selected ? `Đã chọn ${label(selected)}. Chọn ô để đặt thẻ.` : "Chọn hoặc kéo thẻ vào ô trống."}</p>
    {drag && <div className="time-drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{picture(drag.cardId)}</div>}
  </div>;
}
