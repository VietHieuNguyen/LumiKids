import { pouringSummary } from "@lumikids/shared";
import type { GameAction, MeasurementBlock, PouringState, VisualBounds } from "@lumikids/shared";

export interface BlockDraft { blocks: MeasurementBlock[]; adjustmentCount: number }
export function pixelToBlock(x: number, y: number, origin: { x: number; y: number }, unitPx: number, vertical: boolean): MeasurementBlock {
  if (!(unitPx > 0)) throw new Error("Invalid unit size");
  const clamp = (value: number) => Math.max(-20, Math.min(20, value));
  return vertical
    ? { along: clamp((origin.y - y) / unitPx - 0.5), across: clamp((x - origin.x) / unitPx) }
    : { along: clamp((x - origin.x) / unitPx - 0.5), across: clamp((y - origin.y) / unitPx) };
}
export function adjustBlocks(draft: BlockDraft, index: number | null, block: MeasurementBlock | null): BlockDraft {
  if (index === null && (!block || draft.blocks.length >= 15)) return draft;
  if (index !== null && !draft.blocks[index]) return draft;
  const blocks = [...draft.blocks];
  if (index === null && block) blocks.push(block);
  else if (index !== null && block) blocks[index] = block;
  else if (index !== null) blocks.splice(index, 1);
  return { blocks, adjustmentCount: Math.min(1000, draft.adjustmentCount + 1) };
}

/** Align a single user-placed block to the measuring axis, without reading the answer. */
export function snapMeasurementBlock(block: MeasurementBlock, blocks: readonly MeasurementBlock[], movingIndex: number | null = null, slotsAvailable = 15): MeasurementBlock {
  const occupied = new Set(blocks.flatMap((entry, index) => index === movingIndex ? [] : [Math.round(entry.along)]));
  const preferred = Math.max(0, Math.min(slotsAvailable - 1, Math.round(block.along)));
  const slots = Array.from({ length: slotsAvailable }, (_, index) => index)
    .filter((slot) => !occupied.has(slot))
    .sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || a - b);
  return { along: slots[0] ?? preferred, across: 0 };
}

export function nextMeasurementBlock(blocks: readonly MeasurementBlock[]): MeasurementBlock {
  return snapMeasurementBlock({ along: 0, across: 0 }, blocks);
}

export interface MeasurementBoardGeometry {
  unit: number;
  slots: number;
  origin: { x: number; y: number };
  object: { left: number; top: number; width: number; height: number };
}

/**
 * Width ÷ height of the visible part of a picture (its `visualBounds`, or the whole image when the
 * bounds are unknown). Null until the image's natural size is known or when the numbers are unusable.
 */
export function visibleAspect(
  natural: { width: number; height: number } | null,
  bounds: VisualBounds | null | undefined,
): number | null {
  if (!natural || !(natural.width > 0) || !(natural.height > 0)) return null;
  const box = bounds ?? { left: 0, top: 0, right: 1, bottom: 1 };
  const aspect = ((box.right - box.left) * natural.width) / ((box.bottom - box.top) * natural.height);
  return Number.isFinite(aspect) && aspect > 0 ? aspect : null;
}

/** Typical shapes used until the real picture has loaded (a long vehicle, a tall tree). */
const FALLBACK_ASPECT = { horizontal: 2.2, vertical: 0.75 } as const;

/**
 * Shared by drawing and pointer conversion, including on viewport resize. The measured side of the
 * object is exactly `units × unit`; the other side follows the picture's aspect, so nothing is
 * stretched. When the picture would not fit, the block size shrinks instead. The object and the
 * measuring line are centred on the board.
 */
export function measurementBoardGeometry(
  width: number,
  height: number,
  units: number,
  vertical: boolean,
  aspect: number | null = null,
  occupiedExtent = 0,
): MeasurementBoardGeometry {
  const padding = Math.min(width < 500 ? 20 : 36, height * 0.09);
  // Keep existing placements visible on rotation, even after a drop near the far edge.
  const span = Math.max(units + 1, occupiedExtent);
  const slotCount = (length: number, unit: number) => Math.min(15, Math.floor(length / unit + 1e-6));
  const ratio = Math.min(10, Math.max(0.1, aspect ?? (vertical ? FALLBACK_ASPECT.vertical : FALLBACK_ASPECT.horizontal)));
  if (vertical) {
    // Side by side: the object, a small gap, then the column of blocks (one block wide).
    const unit = Math.max(8, Math.min(88, (height - padding * 2) / Math.max(5, span), (width - padding * 2) / (units * ratio + 1.05)));
    const objectWidth = units * unit * ratio;
    const left = Math.max(padding, (width - (objectWidth + 1.05 * unit)) / 2);
    const origin = { x: left + objectWidth + 0.55 * unit, y: height - padding };
    return { unit, slots: slotCount(origin.y - padding, unit), origin, object: { left, top: origin.y - units * unit, width: objectWidth, height: units * unit } };
  }
  // Stacked: the object, a small gap, then the row of blocks (one block tall), with one spare slot.
  const unit = Math.max(8, Math.min(104, (width - padding * 2) / Math.max(4, span), (height - padding * 2) / (units / ratio + 1.15)));
  const objectHeight = (units * unit) / ratio;
  const top = Math.max(padding, (height - (objectHeight + 1.15 * unit)) / 2);
  const origin = { x: Math.max(padding, (width - span * unit) / 2), y: top + objectHeight + 0.65 * unit };
  return { unit, slots: slotCount(width - padding - origin.x, unit), origin, object: { left: origin.x, top, width: units * unit, height: objectHeight } };
}
export function blockConfirmation(sourceId: string, selectedAnswer: number, draft: BlockDraft): GameAction {
  return { actionType: "CONFIRM_MEASUREMENT", sourceId, selectedAnswer, blocks: draft.blocks.map((block) => ({ ...block })), adjustmentCount: draft.adjustmentCount };
}
export function pourConfirmation(sourceId: string, selectedAnswer: number, state: PouringState): GameAction {
  return { actionType: "CONFIRM_MEASUREMENT", sourceId, selectedAnswer, pours: pouringSummary(state), adjustmentCount: state.adjustmentCount };
}
