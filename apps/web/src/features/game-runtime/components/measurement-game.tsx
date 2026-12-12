"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { createPortal } from "react-dom";
import type { CSSProperties, PointerEvent } from "react";
import { createPouringState, pourCup, undoPour, resetPours, waterLevel, inspectBlockMeasurement } from "@lumikids/shared";
import type { MeasurementContent, MeasurementState, MeasurementStage } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { GamePicture } from "./game-picture";
import { MeasurementIcon } from "./measurement-icons";
import { adjustBlocks, blockConfirmation, pixelToBlock, pourConfirmation, snapMeasurementBlock, nextMeasurementBlock, measurementBoardGeometry, visibleAspect } from "../model/measurement-layout";
import type { BlockDraft } from "../model/measurement-layout";

type Props = RendererCommonProps & { content: MeasurementContent; state: MeasurementState };
const notices = { EMPTY: "Con lấy khối để bắt đầu nhé!", OFF_AXIS: "Có khối lệch khỏi đường đo.", NOT_AT_START: "Khối đầu chưa sát mép bắt đầu.", OVERLAP: "Có khối đang chồng lên nhau.", GAP: "Còn khoảng hở giữa các khối.", CONTINUOUS: "Các khối đang liền mạch. Con chọn số rồi xác nhận nhé!" };

export function MeasurementPicture({ assetId, label, assetUrls, assetBounds, assetRevisions, onAssetError }: Pick<RendererCommonProps, "assetUrls" | "assetBounds" | "assetRevisions" | "onAssetError"> & { assetId: string; label: string }) {
  const bounds = assetBounds?.[assetId];
  const style: CSSProperties = bounds ? { position: "absolute", width: `${100 / (bounds.right - bounds.left)}%`, height: `${100 / (bounds.bottom - bounds.top)}%`, left: `${-100 * bounds.left / (bounds.right - bounds.left)}%`, top: `${-100 * bounds.top / (bounds.bottom - bounds.top)}%` } : { position: "absolute", inset: 0 };
  return <div className="measurement-picture" role="img" aria-label={label}>
    <div style={style}><GamePicture assetId={assetId} label={label} assetUrls={assetUrls} assetRevisions={assetRevisions} onAssetError={onAssetError} className="h-full w-full" fit={bounds ? "fill" : "contain"} /></div>
  </div>;
}

export function MeasurementGame(props: Props) {
  const stage = props.content.stages.find((entry) => !props.state.solvedStageIds.includes(entry.id));
  return stage ? <MeasurementStageBoard key={stage.id} {...props} stage={stage} /> :
    <div role="status" className="measurement-finish" aria-label="Con đã đo xong tất cả các màn"><MeasurementIcon name="star" /><span className="sr-only">Con đã đo xong tất cả các màn!</span></div>;
}

function MeasurementStageBoard({ stage, ...props }: Props & { stage: MeasurementStage }) {
  const { content, state, onAction, onDisplayedQuestion } = props;
  const [draft, setDraft] = useState<BlockDraft>({ blocks: [], adjustmentCount: 0 });
  const [pouring, setPouring] = useState(() => createPouringState(stage.kind === "CAPACITY" ? stage.capacityCups : 1));
  const [answer, setAnswer] = useState<number | null>(null);
  const [submittedAnswer, setSubmittedAnswer] = useState<number | null>(null);
  const [needsAnswer, setNeedsAnswer] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [size, setSize] = useState({ width: 920, height: 440 });
  const board = useRef<HTMLDivElement>(null);
  const cup = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = cup.current;
    if (!element || !["POURED", "FULL", "OVERFLOW"].includes(pouring.lastEvent ?? "")) return;
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.to(element, { xPercent: 14, rotation: 26, duration: 0.22, ease: "sine.inOut", yoyo: true, repeat: 1 });
    });
    return () => motion.revert();
  }, [pouring]);
  const container = useRef<HTMLDivElement>(null);
  const trash = useRef<HTMLButtonElement>(null);
  const answers = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number | null; pointerId: number; x: number; y: number; moved: boolean; offsetX: number; offsetY: number } | null>(null);
  const suppressClick = useRef(false);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const [trashHover, setTrashHover] = useState(false);
  const vertical = stage.kind === "VERTICAL_HEIGHT";
  const objectId = stage.kind === "CAPACITY" ? null : stage.objectAssetId;
  const objectUrl = objectId ? props.assetUrls[objectId] : undefined;
  const [natural, setNatural] = useState<{ url: string; width: number; height: number } | null>(null);
  useEffect(() => {
    if (!objectUrl) return;
    // Natural size only: the visible aspect keeps the object unstretched at its measured length.
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.onload = () => setNatural({ url: objectUrl, width: image.naturalWidth, height: image.naturalHeight });
    image.src = objectUrl;
    return () => { image.onload = null; };
  }, [objectUrl]);
  const aspect = visibleAspect(natural && natural.url === objectUrl ? natural : null, objectId ? props.assetBounds?.[objectId] : null);
  const geometry = measurementBoardGeometry(size.width, size.height, stage.kind === "CAPACITY" ? 1 : stage.units, vertical, aspect, Math.max(0, ...draft.blocks.map((block) => block.along + 1)));
  const { unit, origin, slots } = geometry;
  useEffect(() => { onDisplayedQuestion?.(stage.id); }, [stage.id, onDisplayedQuestion]);
  useEffect(() => {
    const element = board.current;
    if (!element) return;
    const update = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, []);
  function inside(element: Element | null, x: number, y: number) {
    const rect = element?.getBoundingClientRect();
    return Boolean(rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
  }
  function startDrag(event: PointerEvent<HTMLButtonElement>, index: number | null) {
    if (!event.isPrimary || event.button !== 0 || event.currentTarget.disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    suppressClick.current = false;
    drag.current = { index, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false,
      offsetX: index === null ? 0 : rect.left + rect.width / 2 - event.clientX,
      offsetY: index === null ? 0 : rect.top + rect.height / 2 - event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (index !== null) setSelected(index);
  }
  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - active.x, event.clientY - active.y) > (event.pointerType === "touch" ? 10 : 5)) active.moved = true;
    if (active.moved) {
      setGhost({ x: event.clientX + active.offsetX, y: event.clientY + active.offsetY });
      setTrashHover(inside(trash.current, event.clientX, event.clientY));
    }
  }
  function cancelDrag() { drag.current = null; setGhost(null); setTrashHover(false); }
  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointerId === event.pointerId) cancelDrag();
  }
  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    cancelDrag();
    if (!active.moved) return;
    suppressClick.current = true;
    if (inside(trash.current, event.clientX, event.clientY)) {
      if (stage.kind === "CAPACITY") setPouring((value) => undoPour(value));
      else if (active.index !== null) { setDraft((value) => adjustBlocks(value, active.index, null)); setSelected(null); }
      return;
    }
    if (stage.kind === "CAPACITY") {
      if (inside(container.current, event.clientX, event.clientY)) setPouring((value) => pourCup(value));
      return;
    }
    const element = board.current;
    if (!element || !inside(element, event.clientX, event.clientY)) return;
    const rect = element.getBoundingClientRect();
    const block = pixelToBlock(event.clientX + active.offsetX - rect.left - element.clientLeft, event.clientY + active.offsetY - rect.top - element.clientTop, origin, unit, vertical);
    setDraft((value) => adjustBlocks(value, active.index, snapMeasurementBlock(block, value.blocks, active.index, slots)));
  }
  function clickAction(detail: number, action: () => void) {
    if (detail && suppressClick.current) { suppressClick.current = false; return; }
    action();
  }
  function addBlock() {
    setSelected(null);
    setDraft((value) => value.blocks.length >= slots ? value : adjustBlocks(value, null, nextMeasurementBlock(value.blocks)));
  }
  function removeBlock(index: number | null = selected) {
    setDraft((value) => adjustBlocks(value, index ?? value.blocks.length - 1, null));
    setSelected(null);
  }
  function moveBlock(key: string, index: number) {
    if (key === "Delete" || key === "Backspace") { removeBlock(index); return; }
    const direction = vertical ? ({ ArrowUp: 1, ArrowDown: -1 }[key]) : ({ ArrowRight: 1, ArrowLeft: -1 }[key]);
    if (!direction) return;
    setDraft((value) => {
      const block = value.blocks[index];
      const next = snapMeasurementBlock({ along: block.along + direction, across: 0 }, value.blocks, index, slots);
      return next.along === block.along ? value : adjustBlocks(value, index, next);
    });
  }
  function confirm() {
    if (answer === null) {
      setNeedsAnswer(true);
      answers.current?.querySelector<HTMLButtonElement>("button")?.focus();
      return;
    }
    setNeedsAnswer(false);
    setSubmittedAnswer(answer);
    onAction(stage.kind === "CAPACITY" ? pourConfirmation(stage.id, answer, pouring) : blockConfirmation(stage.id, answer, draft));
  }
  const picture = (assetId: string, label: string) => <MeasurementPicture {...props} assetId={assetId} label={label} />;
  const pointerProps = { onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: cancelPointer, onLostPointerCapture: cancelPointer };
  const nextSlot = nextMeasurementBlock(draft.blocks).along;
  const previous = state.lastInteraction;
  const incorrect = submittedAnswer === answer && previous?.actionType === "CONFIRM_MEASUREMENT" && previous.sourceId === stage.id && previous.result === "INCORRECT" && previous.adjustmentCount === (stage.kind === "CAPACITY" ? pouring.adjustmentCount : draft.adjustmentCount);
  return <section className={`measurement-game ${vertical ? "measurement-vertical" : ""}`} aria-label={stage.kind === "CAPACITY" ? "Đong dung tích" : vertical ? "Đo chiều cao" : "Đo chiều dài"}>
    <span className="sr-only">Màn {content.stages.findIndex((item) => item.id === stage.id) + 1}/{content.stages.length}. {stage.instruction}</span>
    <div className="measurement-surface" ref={board}>
      <div className="measurement-stage-marker"><MeasurementIcon name={stage.kind === "CAPACITY" ? "pour" : vertical ? "vertical" : "horizontal"} /></div>
      {stage.kind === "CAPACITY" ? <div className="measurement-capacity">
        <button type="button" ref={cup} className="measurement-cup" aria-label="Cốc đong: kéo vào bình hoặc chạm để rót" {...pointerProps} onPointerDown={(event) => startDrag(event, null)} onClick={(event) => clickAction(event.detail, () => setPouring((value) => pourCup(value)))}>{picture(stage.cupAssetId, "Cốc đong")}</button>
        <svg className="measurement-pour-direction" viewBox="0 0 40 32" aria-hidden="true">
          <path d="M4 16h30M22 5l12 11-12 11" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div ref={container} className="measurement-container" aria-label="Bình nước" role="img">
          {picture(stage.containerAssetId, stage.label ?? "Bình nước")}
          <div className="measurement-water" style={{ height: `${waterLevel(pouring) * 100}%` }} />
          {pouring.lastEvent === "OVERFLOW" && <span key={pouring.overflowCount} className="measurement-overflow" aria-hidden="true"><span /><span /><span /></span>}
        </div>
        <span className="measurement-cup-count" aria-label={`Đã rót ${pouring.pouredCups} cốc`}>{pouring.pouredCups}</span>
      </div> : <>
        <div className="measurement-object" style={geometry.object}>{picture(stage.objectAssetId, stage.label ?? "Vật cần đo")}</div>
        <div className="measurement-axis" style={vertical
          ? { left: origin.x - unit / 2, top: origin.y - slots * unit, width: unit, height: slots * unit }
          : { left: origin.x, top: origin.y - unit / 2, width: slots * unit, height: unit }} aria-hidden="true" />
        {draft.blocks.length < slots && (
          <button type="button" className="measurement-next" aria-label="Thêm một khối" onClick={addBlock}
            style={{ width: unit, height: unit, left: vertical ? origin.x - unit / 2 : origin.x + nextSlot * unit,
              top: vertical ? origin.y - (nextSlot + 1) * unit : origin.y - unit / 2 }}>
            <MeasurementIcon name="add" />
          </button>
        )}
        {draft.blocks.map((block, index) => <button key={index} type="button" className={`measurement-block ${selected === index ? "is-selected" : ""}`} aria-label={`Khối ${index + 1}. Kéo vào thùng rác để bỏ.`} aria-pressed={selected === index} onFocus={() => setSelected(index)} onClick={(event) => clickAction(event.detail, () => setSelected(index))} onKeyDown={(event) => { if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Delete", "Backspace"].includes(event.key)) { event.preventDefault(); moveBlock(event.key, index); } }} onPointerDown={(event) => startDrag(event, index)} {...pointerProps} style={{ width: Math.max(44, unit), height: Math.max(44, unit), left: (vertical ? origin.x : origin.x + (block.along + 0.5) * unit) - Math.max(44, unit) / 2, top: (vertical ? origin.y - (block.along + 0.5) * unit : origin.y) - Math.max(44, unit) / 2 }}>
          <span style={{ width: unit, height: unit }}>{picture(content.unitAssetId, "Khối vuông")}</span>
        </button>)}
      </>}
    </div>
    <div className="measurement-footer">
      <div className="measurement-tools">
        {stage.kind === "CAPACITY" ? <>
          <button type="button" className="measurement-tool" aria-label="Rót một cốc" onClick={() => setPouring((value) => pourCup(value))}><MeasurementIcon name="pour" /></button>
          <button type="button" className="measurement-tool" disabled={!pouring.pouredCups} aria-label="Đổ hết nước" onClick={() => setPouring((value) => resetPours(value))}><MeasurementIcon name="reset" /></button>
        </> : <>
          <button type="button" aria-label="Lấy một khối: kéo vào bảng hoặc chạm để thêm" className="measurement-depot measurement-tool" disabled={draft.blocks.length >= slots} onPointerDown={(event) => startDrag(event, null)} {...pointerProps} onClick={(event) => clickAction(event.detail, addBlock)}>{picture(content.unitAssetId, "Khối vuông")}<MeasurementIcon name="add" /></button>
        </>}
      </div>
      <div className={`measurement-answer-bar ${needsAnswer ? "needs-answer" : ""}`}>
        <div ref={answers} className="measurement-answers" role="group" aria-label="Chọn số đo">
          {stage.options.map((option) => <button type="button" key={option} aria-label={`Chọn số ${option}`} aria-pressed={answer === option} className={answer === option ? "is-selected" : ""} onClick={() => { setAnswer(option); setNeedsAnswer(false); }}>{option}</button>)}
        </div>
        <button className={`measurement-confirm ${incorrect ? "is-retry" : answer !== null ? "is-ready" : ""}`} type="button" aria-label="Xác nhận số đo" onClick={confirm}><MeasurementIcon name={incorrect ? "retry" : "confirm"} /></button>
      </div>
      <button ref={trash} type="button" disabled={stage.kind === "CAPACITY" ? !pouring.pouredCups : !draft.blocks.length} aria-label={stage.kind === "CAPACITY" ? "Bớt một cốc nước" : "Thùng rác: kéo khối vào để bỏ, hoặc bấm để bỏ khối đã chọn"} className={`measurement-trash measurement-tool ${trashHover ? "is-hovered" : ""}`} onClick={() => stage.kind === "CAPACITY" ? setPouring((value) => undoPour(value)) : removeBlock()}><MeasurementIcon name={stage.kind === "CAPACITY" ? "undo" : "trash"} /></button>
    </div>
    <span className="sr-only" role="status" aria-live="polite">{needsAnswer ? "Con chọn một số trước khi xác nhận nhé!" : incorrect ? "Con thử điều chỉnh rồi xác nhận lại nhé!" : stage.kind === "CAPACITY" ? `Đã rót ${pouring.pouredCups} cốc${pouring.lastEvent === "OVERFLOW" ? ", nước tràn ra ngoài" : ""}` : notices[inspectBlockMeasurement(draft.blocks).status]}</span>
    {ghost && createPortal(<div className="measurement-ghost" style={{ left: ghost.x - Math.max(48, unit) / 2, top: ghost.y - Math.max(48, unit) / 2, width: Math.max(48, unit), height: Math.max(48, unit) }}>{picture(stage.kind === "CAPACITY" ? stage.cupAssetId : content.unitAssetId, stage.kind === "CAPACITY" ? "Cốc đong" : "Khối vuông")}</div>, document.fullscreenElement ?? document.body)}
  </section>;
}
