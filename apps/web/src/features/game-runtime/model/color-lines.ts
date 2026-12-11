import { areNeighbourCells } from "@lumikids/shared";
import type { MatchingColorContent, MatchingState } from "@lumikids/shared";

/** The line being drawn: cells from the ball it left to its free end. */
export type ColorLine = readonly number[];

export const ballsOf = (content: MatchingColorContent) => [...content.sourceItems, ...content.targetItems];

export function pairAt(content: MatchingColorContent, cell: number) {
  const ball = ballsOf(content).find((item) => item.cell === cell);
  return ball && content.pairs.find((pair) => pair.sourceId === ball.id || pair.targetId === ball.id);
}

const tipOf = (line: ColorLine) => line[line.length - 1];
/** The line has reached the other ball of its colour. */
export const isJoined = (content: MatchingColorContent, line: ColorLine) =>
  line.length > 1 && pairAt(content, tipOf(line)) === pairAt(content, line[0]);

/** Finger down: start on a ball, or go on with the line left unfinished. Null: nothing to draw here. */
export function pressCell(content: MatchingColorContent, line: ColorLine | null, cell: number): ColorLine | null {
  if (line) {
    const at = line.indexOf(cell);
    if (at >= 0) return line.slice(0, at + 1);
    const pair = pairAt(content, cell);
    if (areNeighbourCells(tipOf(line), cell, content.gridSize) && (!pair || pair === pairAt(content, line[0]))) return [...line, cell];
  }
  return pairAt(content, cell) ? [cell] : null;
}

/**
 * The line after the finger moved to a cell. A fast finger skips cells, so the line walks there one
 * neighbour at a time; it stops at balls of other colours and ends at its own.
 */
export function moveTo(content: MatchingColorContent, line: ColorLine, cell: number): ColorLine {
  const at = line.indexOf(cell);
  if (at >= 0) return line.slice(0, at + 1);
  const size = content.gridSize;
  const own = pairAt(content, line[0]);
  const next = [...line];
  while (tipOf(next) !== cell && !isJoined(content, next)) {
    const tip = tipOf(next);
    const down = Math.floor(cell / size) - Math.floor(tip / size);
    const across = (cell % size) - (tip % size);
    const steps = [
      { distance: Math.abs(down), cell: tip + Math.sign(down) * size },
      { distance: Math.abs(across), cell: tip + Math.sign(across) },
    ]
      .filter((step) => step.distance > 0)
      .sort((a, b) => b.distance - a.distance);
    const step = steps.find(({ cell: to }) => {
      const pair = pairAt(content, to);
      return !next.includes(to) && (!pair || pair === own);
    });
    if (!step) break;
    next.push(step.cell);
  }
  return next;
}

/** The answer a line gives when it ends on a ball: the colour it left and the colour it reached. */
export function lineAnswer(content: MatchingColorContent, line: ColorLine) {
  const left = pairAt(content, line[0]);
  const reached = pairAt(content, tipOf(line));
  return line.length > 1 && left && reached ? { sourceId: left.sourceId, targetId: reached.targetId } : null;
}

/** Joined lines that this line would replace: those it crosses and an earlier one of its colour. */
export function crossedIds(content: MatchingColorContent, state: MatchingState, line: ColorLine): Set<string> {
  const own = pairAt(content, line[0])?.sourceId;
  return new Set(
    state.matches
      .filter((pair) => pair.sourceId === own || pair.path?.some((cell) => line.includes(cell)))
      .map((pair) => pair.sourceId),
  );
}

/** Finger up before the end: keep what was drawn, up to the first joined line in the way. */
export function liftFinger(content: MatchingColorContent, state: MatchingState, line: ColorLine): ColorLine | null {
  const own = pairAt(content, line[0])?.sourceId;
  if (state.matches.some((pair) => pair.sourceId === own)) return null;
  const blocked = line.findIndex((cell) => state.matches.some((pair) => pair.path?.includes(cell)));
  return blocked < 0 ? line : line.slice(0, blocked);
}
