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

/** seededRandom reads the first 8 hex digits only: any other text gives the same board again. */
const hexSeed = (seed: number) =>
  (seed * 2654435 + 1).toString(16).padStart(8, '0');

describe('matching-color-composition', () => {
  it.each(Object.entries(MATCHING_COLOR_COUNT_BY_AGE))(
    'builds %s with %i different colours, every pair one colour',
    (colorAgeGroupId, count) => {
      const content = composeMatchingColorGame(
        { colorAgeGroupId, difficulty: 'MEDIUM' },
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
    'draws clearly different easy, medium and hard boards for %s',
    (colorAgeGroupId) => {
      const size = MATCHING_COLOR_GRID_BY_AGE[colorAgeGroupId];
      const average = (['EASY', 'MEDIUM', 'HARD'] as const).map((difficulty) => {
        const { freeCells, ease } = COLOR_BOARD_DIFFICULTY[colorAgeGroupId][difficulty];
        let total = 0;
        for (let seed = 0; seed < 15; seed++) {
          // The content schema already proves that the solution fits the board and never crosses.
          const content = composeMatchingColorGame(
            { colorAgeGroupId, difficulty },
            seededRandom(hexSeed(seed)),
          );
          expect(content.difficulty).toBe(difficulty);
          const lines = content.pairs.map((pair) => pair.path);
          expect(lines.flat()).toHaveLength(size * size - freeCells);
          for (const line of lines)
            expect(areNeighbourCells(line[0], line.at(-1)!, size)).toBe(false);
          // Measured again with other draws, so allow for the noise of sampling.
          const measured = easeOf(lines, size, seededRandom(hexSeed(99)), 400);
          expect(measured).toBeGreaterThan(ease[0] - 0.15);
          expect(measured).toBeLessThan(ease[1] + 0.15);
          total += measured;
        }
        return total / 15;
      });
      expect(average[0] - average[1]).toBeGreaterThan(0.15);
      expect(average[1] - average[2]).toBeGreaterThan(0.1);
    },
    30_000,
  );

  it('is repeatable for a seed and refuses an unknown age group', () => {
    const build = () =>
      composeMatchingColorGame(
        { colorAgeGroupId: 'AGE_3_4', difficulty: 'EASY' },
        seededRandom('same'),
      );
    expect(build()).toEqual(build());
    expect(() =>
      composeMatchingColorGame({ colorAgeGroupId: 'AGE_9', difficulty: 'EASY' }, seededRandom('x')),
    ).toThrow();
  });

  it('accepts either kind of matching options, never both', () => {
    const request = (matching: unknown) =>
      generateGameSchema.safeParse({
        gameType: 'MATCHING',
        prompt: 'Nối cùng màu',
        matching,
      }).success;
    expect(request({ colorAgeGroupId: 'AGE_4_5', difficulty: 'EASY' })).toBe(true);
    expect(request({
        colorAgeGroupId: 'AGE_4_5',
        difficulty: 'EASY',
        sourceAssetIds: [],
      })).toBe(
      false,
    );
  });
});
