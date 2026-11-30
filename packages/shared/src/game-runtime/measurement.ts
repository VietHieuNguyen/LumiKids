import type { MeasurementBlock, MeasurementPours } from "../game-content/interaction.schema.js";
import {
  MEASUREMENT_MAX,
  measurementAnswer,
  type MeasurementContent,
  type MeasurementStage,
} from "../game-content/measurement.schema.js";
import type { ActionEvaluation, GameAction, MeasurementState } from "./types.js";

/**
 * Pure measurement rules shared by the runtime (feedback, animation) and the server (scoring).
 * Positions are in unit space: 1 = one block. A touch-friendly tolerance absorbs small misplacements.
 */
export const MEASUREMENT_TOLERANCE = {
  /** Along the axis: start edge, block-to-block step and end edge. */
  along: 0.3,
  /** Across the axis: how far a block centre may sit from the measuring line. */
  across: 0.5,
} as const;

export type BlockLayoutStatus = "EMPTY" | "OFF_AXIS" | "NOT_AT_START" | "OVERLAP" | "GAP" | "CONTINUOUS";

export interface BlockLayout {
  status: BlockLayoutStatus;
  blockCount: number;
  /** Far edge of the last block, in units from the start edge (0 when empty). */
  extent: number;
}

/**
 * Describes how the blocks are laid out WITHOUT using the answer, so the UI may show it to the child
 * ("bé đặt khối đầu tiên sát mép nhé", "các khối đang chồng lên nhau"). Order of checks: off the
 * measuring line, not starting at the object's start edge, overlapping, then gaps.
 */
export function inspectBlockMeasurement(blocks: readonly MeasurementBlock[]): BlockLayout {
  if (blocks.length === 0) return { status: "EMPTY", blockCount: 0, extent: 0 };
  const sorted = [...blocks].sort((a, b) => a.along - b.along);
  const extent = sorted[sorted.length - 1].along + 1;
  const layout = (status: BlockLayoutStatus): BlockLayout => ({ status, blockCount: blocks.length, extent });
  if (sorted.some((block) => Math.abs(block.across) > MEASUREMENT_TOLERANCE.across)) return layout("OFF_AXIS");
  if (Math.abs(sorted[0].along) > MEASUREMENT_TOLERANCE.along) return layout("NOT_AT_START");
  for (let index = 1; index < sorted.length; index++) {
    const step = sorted[index].along - sorted[index - 1].along;
    if (step < 1 - MEASUREMENT_TOLERANCE.along) return layout("OVERLAP");
    if (step > 1 + MEASUREMENT_TOLERANCE.along) return layout("GAP");
  }
  return layout("CONTINUOUS");
}

/** A valid measurement: one continuous row from the start edge that ends at the object's end edge. */
export function isBlockMeasurementExact(blocks: readonly MeasurementBlock[], units: number): boolean {
  const layout = inspectBlockMeasurement(blocks);
  return (
    layout.status === "CONTINUOUS" &&
    layout.blockCount === units &&
    Math.abs(layout.extent - units) <= MEASUREMENT_TOLERANCE.along
  );
}

// ---------- Capacity: pouring cups into a container ----------

export type PourEvent = "POURED" | "FULL" | "OVERFLOW" | "UNDONE" | "RESET";

/** Local UI state of a capacity stage until the child confirms. Kept separate from the answer. */
export interface PouringState {
  /** The container's real capacity in cups (from the stage, never from the picture). */
  capacityCups: number;
  /** Cups that went into the container; never above capacityCups. */
  pouredCups: number;
  overflowCount: number;
  resetCount: number;
  adjustmentCount: number;
  /** What the last action did, for sound and animation (OVERFLOW = water spills). */
  lastEvent: PourEvent | null;
}

export function createPouringState(capacityCups: number): PouringState {
  return { capacityCups, pouredCups: 0, overflowCount: 0, resetCount: 0, adjustmentCount: 0, lastEvent: null };
}

/** One cup poured. Once full, a pour only overflows: the water level and the counted cups stay put. */
export function pourCup(state: PouringState): PouringState {
  const adjustmentCount = state.adjustmentCount + 1;
  if (state.pouredCups >= state.capacityCups)
    return { ...state, overflowCount: state.overflowCount + 1, adjustmentCount, lastEvent: "OVERFLOW" };
  const pouredCups = Math.min(state.pouredCups + 1, MEASUREMENT_MAX);
  return {
    ...state,
    pouredCups,
    adjustmentCount,
    lastEvent: pouredCups === state.capacityCups ? "FULL" : "POURED",
  };
}

/** Takes the last counted cup back out (a correction). */
export function undoPour(state: PouringState): PouringState {
  if (state.pouredCups === 0) return state;
  return { ...state, pouredCups: state.pouredCups - 1, adjustmentCount: state.adjustmentCount + 1, lastEvent: "UNDONE" };
}

/** Empties the container to start again. */
export function resetPours(state: PouringState): PouringState {
  return {
    ...state,
    pouredCups: 0,
    resetCount: state.resetCount + 1,
    adjustmentCount: state.adjustmentCount + 1,
    lastEvent: "RESET",
  };
}

/** 0 → empty, 1 → full; never above 1, whatever was poured. */
export function waterLevel(state: Pick<PouringState, "pouredCups" | "capacityCups">): number {
  return state.capacityCups <= 0 ? 0 : Math.min(state.pouredCups / state.capacityCups, 1);
}

/** The pours payload of CONFIRM_MEASUREMENT. */
export function pouringSummary(state: PouringState): MeasurementPours {
  return { pouredCups: state.pouredCups, overflowCount: state.overflowCount, resetCount: state.resetCount };
}

// ---------- Engine ----------

export function currentMeasurementStage(
  content: MeasurementContent,
  state: MeasurementState,
): MeasurementStage | null {
  return content.stages.find((stage) => !state.solvedStageIds.includes(stage.id)) ?? null;
}

/**
 * Scores one confirmation of the current stage. CORRECT needs a valid measurement AND the right
 * selected amount: a continuous row of exactly `units` blocks, or the container filled with exactly
 * `capacityCups` cups (earlier overflows are recorded only). A malformed payload is ignored.
 */
export function evaluateMeasurement(
  content: MeasurementContent,
  state: MeasurementState,
  action: GameAction,
): ActionEvaluation | null {
  const stage = currentMeasurementStage(content, state);
  if (!stage || action.actionType !== "CONFIRM_MEASUREMENT" || action.sourceId !== stage.id) return null;
  if (!Number.isInteger(action.selectedAnswer) || action.selectedAnswer < 1 || action.selectedAnswer > MEASUREMENT_MAX)
    return null;
  let measured: boolean;
  if (stage.kind === "CAPACITY") {
    if (!action.pours || action.blocks || action.pours.pouredCups > stage.capacityCups) return null;
    measured = action.pours.pouredCups === stage.capacityCups;
  } else {
    if (!action.blocks || action.pours) return null;
    measured = isBlockMeasurementExact(action.blocks, stage.units);
  }
  const correct = measured && action.selectedAnswer === measurementAnswer(stage);
  return {
    state: correct ? { ...state, solvedStageIds: [...state.solvedStageIds, stage.id] } : state,
    result: correct ? "CORRECT" : "INCORRECT",
  };
}
