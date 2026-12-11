import { describe, expect, it } from 'vitest';
import {
  MATCHING_COLOR_COUNT_BY_AGE,
  MATCHING_COLOR_GRID_BY_AGE,
  areNeighbourCells,
} from '@lumikids/shared';
import type { MatchingColorAgeGroupId } from '@lumikids/shared';
import { generateGameSchema } from '@lumikids/ai-client';
import { easeOf } from './matching-color-board.js';
import {
  COLOR_BOARD_DIFFICULTY,
  composeMatchingColorGame,
} from './matching-color-composition.js';
import { seededRandom } from './measurement-composition.js';

describe('matching-color-composition', () => {
  it.each(Object.entries(MATCHING_COLOR_COUNT_BY_AGE))(
    'builds %s with %i different colours, every pair one colour',
    (colorAgeGroupId, count) => {
      const content = composeMatchingColorGame(
        { colorAgeGroupId },
        seededRandom('seed'),
      );
      expect(content.sourceItems).toHaveLength(count);
      const color = new Map(
        [...content.sourceItems, ...content.targetItems].map((item) => [
          item.id,
          item.color,
        ]),
      );
      expect(new Set(content.sourceItems.map((item) => item.color)).size).toBe(
        count,
      );
      for (const pair of content.pairs)
        expect(color.get(pair.sourceId)).toBe(color.get(pair.targetId));
    },
  );

  it.each(Object.keys(MATCHING_COLOR_GRID_BY_AGE) as MatchingColorAgeGroupId[])(
    'draws %s boards that can be solved and need planning',
    (colorAgeGroupId) => {
      const { ease, freeCells } = COLOR_BOARD_DIFFICULTY[colorAgeGroupId];
      const size = MATCHING_COLOR_GRID_BY_AGE[colorAgeGroupId];
      let total = 0;
      for (let seed = 0; seed < 40; seed++) {
        // The content schema already proves that the solution fits the board and never crosses.
        const { pairs } = composeMatchingColorGame(
          { colorAgeGroupId },
          seededRandom(`${colorAgeGroupId}-${seed}`),
        );
        const lines = pairs.map((pair) => pair.path);
        expect(lines.flat()).toHaveLength(size * size - freeCells);
        for (const line of lines)
          expect(areNeighbourCells(line[0], line.at(-1)!, size)).toBe(false);
        total += easeOf(lines, size, seededRandom(`check-${seed}`), 100);
      }
      expect(total / 40).toBeGreaterThanOrEqual(ease[0]);
      expect(total / 40).toBeLessThanOrEqual(ease[1] + 0.05);
    },
  );

  it('is repeatable for a seed and refuses an unknown age group', () => {
    const build = () =>
      composeMatchingColorGame(
        { colorAgeGroupId: 'AGE_3_4' },
        seededRandom('same'),
      );
    expect(build()).toEqual(build());
    expect(() =>
      composeMatchingColorGame({ colorAgeGroupId: 'AGE_9' }, seededRandom('x')),
    ).toThrow();
  });

  it('accepts either kind of matching options, never both', () => {
    const request = (matching: unknown) =>
      generateGameSchema.safeParse({
        gameType: 'MATCHING',
        prompt: 'Nối cùng màu',
        matching,
      }).success;
    expect(request({ colorAgeGroupId: 'AGE_4_5' })).toBe(true);
    expect(request({ colorAgeGroupId: 'AGE_4_5', sourceAssetIds: [] })).toBe(
      false,
    );
  });
});
