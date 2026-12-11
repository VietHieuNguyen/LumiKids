import {
  MATCHING_COLOR_COUNT_BY_AGE,
  MATCHING_COLOR_GRID_BY_AGE,
  MATCHING_COLORS,
  matchingColorContentSchema,
  matchingColorOptionsSchema,
} from '@lumikids/shared';
import type {
  GameDifficulty,
  MatchingColorAgeGroupId,
  MatchingColorContent,
} from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import { drawBoard } from './matching-color-board.js';
import type { BoardRule } from './matching-color-board.js';
import { shuffleOrder } from './matching-pick-composition.js';

/**
 * What each level means on each board; see easeOf. EASY for the youngest is solved by the shortest
 * lines in any order; everywhere else some lines have to go around, more often from level to level.
 */
export const COLOR_BOARD_DIFFICULTY: Record<
  MatchingColorAgeGroupId,
  Record<GameDifficulty, Pick<BoardRule, 'freeCells' | 'ease'>>
> = {
  AGE_3_4: {
    EASY: { freeCells: 7, ease: [0.9, 1] },
    MEDIUM: { freeCells: 4, ease: [0.4, 0.65] },
    HARD: { freeCells: 1, ease: [0.1, 0.3] },
  },
  AGE_4_5: {
    EASY: { freeCells: 8, ease: [0.45, 0.7] },
    MEDIUM: { freeCells: 4, ease: [0.18, 0.38] },
    HARD: { freeCells: 0, ease: [0, 0.07] },
  },
  AGE_5_6: {
    EASY: { freeCells: 10, ease: [0.4, 0.6] },
    MEDIUM: { freeCells: 5, ease: [0.15, 0.3] },
    HARD: { freeCells: 0, ease: [0, 0.05] },
  },
};

/**
 * "Nối cùng màu": the age group sets the number of colours and the board size, the difficulty how
 * much planning it needs; the server draws a board that can be solved and keeps its solution with
 * the game. Never calls an LLM.
 */
export function composeMatchingColorGame(
  options: unknown,
  random: () => number,
): MatchingColorContent {
  const parsed = matchingColorOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('AGE_GROUP_INVALID');
  const { colorAgeGroupId: age, difficulty } = parsed.data;
  const count = MATCHING_COLOR_COUNT_BY_AGE[age];
  const gridSize = MATCHING_COLOR_GRID_BY_AGE[age];
  const lines = drawBoard(
    { size: gridSize, count, ...COLOR_BOARD_DIFFICULTY[age][difficulty] },
    random,
  );
  const balls = shuffleOrder(MATCHING_COLORS.slice(0, count), random).map(
    ({ color }, index) => ({ color, path: lines[index], number: index + 1 }),
  );
  return matchingColorContentSchema.parse({
    schemaVersion: 2,
    gameType: 'MATCHING',
    relation: 'COLOR',
    difficulty,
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
