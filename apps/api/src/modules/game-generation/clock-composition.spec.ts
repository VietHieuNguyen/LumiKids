import { clockShowsTime, clockTimeSchema, dialDistance, gameContentSchema, getGameContentAssetIds } from '@lumikids/shared';
import { clockOptionsSchema, quantityRequestSchema } from '@lumikids/ai-client';
import { seededRandom } from './measurement-composition.js';
import { clockInstruction, clockStart, composeClock } from './clock-composition.js';

const seeds = Array.from({ length: 40 }, (_, i) => i.toString(16).padStart(8, '0'));
const everyTime = Array.from({ length: 12 }, (_, h) =>
  Array.from({ length: 12 }, (_, m) => ({ hour: h + 1, minute: m * 5 })),
).flat();

describe('composeClock', () => {
  it('keeps the typed times in order, one question each, no difficulty and no picture', () => {
    const times = [
      { hour: 1, minute: 0 },
      { hour: 1, minute: 50 },
      { hour: 2, minute: 30 },
    ];
    for (const seed of seeds) {
      const content = composeClock({ times }, seededRandom(seed));
      expect(gameContentSchema.safeParse(content).success).toBe(true);
      expect(content.questions.map(({ hour, minute }) => ({ hour, minute }))).toEqual(times);
      expect(content).not.toHaveProperty('difficulty');
      expect(getGameContentAssetIds(content)).toEqual([]);
    }
  });

  it('starts both hands away from the answer for every time on the dial', () => {
    for (const time of everyTime) {
      for (const seed of seeds.slice(0, 5)) {
        const start = clockStart(time, seededRandom(seed));
        expect(clockShowsTime(start, time.hour, time.minute)).toBe(false);
        expect(dialDistance(start.minute, time.minute, 60)).toBeGreaterThanOrEqual(15);
        expect(dialDistance(start.hour, time.hour, 12)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('reads the time in Vietnamese words; no digit is read as a number by the voice', () => {
    expect(clockInstruction({ hour: 3, minute: 0 })).toBe(
      'Bé hãy quay kim giờ và kim phút để đồng hồ chỉ ba giờ đúng, rồi bấm xác nhận nhé!',
    );
    expect(clockInstruction({ hour: 1, minute: 50 })).toContain('một giờ năm mươi phút');
    expect(clockInstruction({ hour: 12, minute: 5 })).toContain('mười hai giờ năm phút');
    for (const time of everyTime) expect(clockInstruction(time)).not.toMatch(/\d/);
  });

  it('is reproducible for the same seed', () => {
    const options = { times: [{ hour: 4, minute: 15 }, { hour: 9, minute: 0 }] };
    expect(composeClock(options, seededRandom('abcdef01'))).toEqual(composeClock(options, seededRandom('abcdef01')));
  });

  it('accepts 1–5 different times on 5-minute marks, only for CLOCK_TIME requests', () => {
    const time = (hour: number, minute = 0) => ({ hour, minute });
    expect(clockOptionsSchema.safeParse({ times: [] }).success).toBe(false);
    expect(clockOptionsSchema.safeParse({ times: [1, 2, 3, 4, 5, 6].map((h) => time(h)) }).success).toBe(false);
    expect(clockOptionsSchema.safeParse({ times: [time(2, 30), time(2, 30)] }).success).toBe(false);
    expect(clockOptionsSchema.safeParse({ times: [time(2, 32)] }).success).toBe(false);
    expect(clockOptionsSchema.safeParse({ times: [time(13)] }).success).toBe(false);
    expect(clockOptionsSchema.safeParse({ times: [time(2), time(2, 30)], difficulty: 'EASY' }).success).toBe(false);
    const request = { gameType: 'CLOCK_TIME', prompt: 'Xem giờ', clock: { times: [time(1), time(1, 50), time(2, 30)] } };
    expect(quantityRequestSchema.safeParse(request).success).toBe(true);
    expect(quantityRequestSchema.safeParse({ ...request, clock: undefined }).success).toBe(false);
    expect(quantityRequestSchema.safeParse({ ...request, gameType: 'COUNTING' }).success).toBe(false);
    expect(clockTimeSchema.safeParse(composeClock(request.clock, seededRandom('01'))).success).toBe(true);
  });
});
