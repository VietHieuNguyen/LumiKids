import {
  MATCHING_COLOR_COUNT_BY_AGE,
  MATCHING_COLOR_GRID_BY_AGE,
  MATCHING_COLORS,
  matchingColorContentSchema,
  matchingColorOptionsSchema,
} from '@lumikids/shared';
import type {
  MatchingColorAgeGroupId,
  MatchingColorContent,
} from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import { drawBoard } from './matching-color-board.js';
import type { BoardRule } from './matching-color-board.js';
import { shuffleOrder } from './matching-pick-composition.js';

/** Younger children get free cells and boards where the shortest lines often work; see easeOf. */
export const COLOR_BOARD_DIFFICULTY: Record<
  MatchingColorAgeGroupId,
  Pick<BoardRule, 'freeCells' | 'ease'>
> = {
  AGE_3_4: { freeCells: 4, ease: [0.5, 0.9] },
  AGE_4_5: { freeCells: 3, ease: [0.2, 0.5] },
  AGE_5_6: { freeCells: 0, ease: [0, 0.2] },
};

/**
 * "Nối cùng màu": the age group sets the number of colours and the board; the server draws a board
 * that can be solved and keeps its solution with the game. Never calls an LLM.
 */
export function composeMatchingColorGame(
  options: unknown,
  random: () => number,
): MatchingColorContent {
  const parsed = matchingColorOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('AGE_GROUP_INVALID');
  const age = parsed.data.colorAgeGroupId;
  const count = MATCHING_COLOR_COUNT_BY_AGE[age];
  const gridSize = MATCHING_COLOR_GRID_BY_AGE[age];
  const lines = drawBoard(
    { size: gridSize, count, ...COLOR_BOARD_DIFFICULTY[age] },
    random,
  );
  const balls = shuffleOrder(MATCHING_COLORS.slice(0, count), random).map(
    ({ color }, index) => ({ color, path: lines[index], number: index + 1 }),
  );
  return matchingColorContentSchema.parse({
    schemaVersion: 2,
    gameType: 'MATCHING',
    relation: 'COLOR',
    gridSize,
    instruction: 'Bé hãy nối hai màu giống nhau, đừng để các dây cắt nhau nhé!',
    sourceItems: balls.map(({ color, path, number }) => ({
      id: `source-${number}`,
      color,
      cell: path[0],
    })),
    targetItems: balls.map(({ color, path, number }) => ({
      id: `target-${number}`,
      color,
      cell: path[path.length - 1],
    })),
    pairs: balls.map(({ path, number }) => ({
      sourceId: `source-${number}`,
      targetId: `target-${number}`,
      path,
    })),
    completionRule: 'ALL_PAIRS_CORRECT',
  });
}
