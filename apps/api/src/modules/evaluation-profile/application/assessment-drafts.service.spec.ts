import { describe, expect, it, vi } from 'vitest';
import { AssessmentDraftsService } from './assessment-drafts.service.js';

const teacher = { userId: '11111111-1111-4111-8111-111111111111' } as never;
const classId = '22222222-2222-4222-8222-222222222222';
const childId = '33333333-3333-4333-8333-333333333333';

function criterion(code: string, overrides: Record<string, unknown> = {}) {
  return {
    criterionCode: code,
    ruleVersion: 'ce-score-v3',
    level: 'LEVEL_2',
    windowEnd: '2026-12-09',
    insufficientEvidenceReasons: [],
    lastSufficient: null,
    computedAt: '2026-12-09T00:00:00.000Z',
    scopeVersion: 'cognitive-games-v3',
    scoreCS: 50,
    evidenceSessionCount: 3,
    evidenceDayCount: 2,
    evidenceContentSetCount: 1,
    evidenceTaskCount: 15,
    evidenceExclusionReasons: [],
    evidenceBreakdown: { context: { SCHOOL: 3, HOME: 0 }, difficulty: { EASY: 3, MEDIUM: 0, HARD: 0 } },
    evidenceGames: [],
    ...overrides,
  };
}

/** The draft text passed to notes.create (argument index 3). */
function savedContent(call: unknown[] | undefined): string {
  return (call?.[3] as { content: string }).content;
}

function setup(criteria: unknown[], existing: unknown[] = []) {
  const profiles = { read: vi.fn().mockResolvedValue({ profiles: [{ ageGroup: '5-6', criteria }] }) };
  const notes = {
    list: vi.fn().mockResolvedValue(existing),
    create: vi.fn(
      async (
        _t: unknown,
        _c: unknown,
        _ch: unknown,
        input: { scope?: string; skillCode?: string | null; criterionCode?: string | null; content: string },
      ) => ({
        scope: input.scope ?? 'CRITERION',
        skillCode: input.skillCode ?? null,
        criterionCode: input.criterionCode ?? null,
        content: input.content,
      }),
    ),
  };
  const writer = { write: vi.fn().mockResolvedValue({ opener: 'Bé làm tốt hoạt động này.', hint: 'Cho bé chơi thêm.' }) };
  const service = new AssessmentDraftsService(profiles as never, notes as never, writer as never);
  return { service, profiles, notes, writer };
}

describe('AssessmentDraftsService', () => {
  it('creates one draft per criterion with evidence, over the shared 30-day period ending today', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T05:00:00Z'));
    const { service, notes } = setup([criterion('42')]);
    const result = await service.createDrafts(teacher, classId, childId, '5-6');
    vi.useRealTimers();
    expect(result.created).toHaveLength(1);
    expect(notes.create).toHaveBeenCalledWith(
      teacher,
      classId,
      childId,
      expect.objectContaining({ criterionCode: '42', periodEnd: '2026-12-09', periodStart: '2026-11-10' }),
    );
  });

  it('skips LEVEL_0 and criteria with no evidence, with a reason each', async () => {
    const { service, notes } = setup([
      criterion('43', { level: 'LEVEL_0' }),
      criterion('44', { evidenceSessionCount: 0 }),
      criterion('45', { windowEnd: null }),
    ]);
    const result = await service.createDrafts(teacher, classId, childId);
    expect(notes.create).not.toHaveBeenCalled();
    expect(result.skipped.map((s) => s.criterionCode)).toEqual(['43', '44', '45']);
  });

  it('does not duplicate a note already written for the same criterion and period', async () => {
    const existing = [{ criterionCode: '42', periodStart: '2026-11-10', periodEnd: '2026-12-09', status: 'DRAFT' }];
    const { service, notes } = setup([criterion('42')], existing);
    const result = await service.createDrafts(teacher, classId, childId);
    expect(notes.create).not.toHaveBeenCalled();
    expect(result.skipped[0]?.reason).toBe('Đã có nhận xét gần đúng cho kỳ này.');
  });

  it('uses the writer text when it passes the checks', async () => {
    const { service, notes } = setup([criterion('42')]);
    await service.createDrafts(teacher, classId, childId);
    expect(savedContent(notes.create.mock.calls[0])).toContain('Bé làm tốt hoạt động này.');
  });

  it('retries once after a rejected writer output, then uses it', async () => {
    const { service, notes, writer } = setup([criterion('42')]);
    writer.write
      .mockResolvedValueOnce({ opener: 'Bé xuất sắc!', hint: 'Tiếp tục.' })
      .mockResolvedValueOnce({ opener: 'Bé cố gắng.', hint: 'Chơi thêm.' });
    await service.createDrafts(teacher, classId, childId);
    expect(writer.write).toHaveBeenCalledTimes(2);
    expect(savedContent(notes.create.mock.calls[0])).toContain('Bé cố gắng.');
  });

  it('falls back to the template after two rejected outputs, never more than two calls', async () => {
    const { service, notes, writer } = setup([criterion('42')]);
    writer.write.mockResolvedValue({ opener: 'Bé 5 lần.', hint: 'Chơi thêm.' });
    await service.createDrafts(teacher, classId, childId);
    expect(writer.write).toHaveBeenCalledTimes(2);
    expect(savedContent(notes.create.mock.calls[0])).toContain('Gợi ý');
  });

  it('creates 1 OVERALL + 3 SKILL drafts in SUMMARY mode and explicitly notes missing criteria', async () => {
    const { service, notes } = setup([
      criterion('42', { level: 'LEVEL_4', scoreCS: 95 }),
      criterion('43', { level: 'LEVEL_3', scoreCS: 75 }),
      criterion('44', { level: 'LEVEL_0', scoreCS: null, evidenceSessionCount: 0 }),
      criterion('45', { level: 'LEVEL_3', scoreCS: 80 }),
    ]);
    const result = await service.createDrafts(teacher, classId, childId, '5-6', 'SUMMARY');
    expect(result.created).toHaveLength(4);
    const scopes = notes.create.mock.calls.map((c) => {
      const input = c[3];
      return input.skillCode ? `${input.scope}:${input.skillCode}` : input.scope;
    });
    expect(scopes).toEqual(['OVERALL', 'SKILL:15', 'SKILL:16', 'SKILL:17']);
    const overallText = savedContent(notes.create.mock.calls[0]);
    expect(overallText).toContain('Chỉ số còn thiếu bằng chứng');
    expect(overallText).toContain('CS 44');
    expect(overallText).toContain('CS 51');
    const skill15Text = savedContent(notes.create.mock.calls[1]);
    expect(skill15Text).toContain('CS 42');
    expect(skill15Text).toContain('CS 43');
    expect(skill15Text).toContain('CS 44');
    const skill17Text = savedContent(notes.create.mock.calls[3]);
    expect(skill17Text).toContain('CS 51');
    expect(skill17Text).toContain('CS 50, CS 52');
  });
});
