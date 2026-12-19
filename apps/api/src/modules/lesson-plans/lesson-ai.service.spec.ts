import { promptCases } from '../../../test/prompt-privacy.fixtures.js';
import { describe, expect, it, vi } from 'vitest';
import type { Principal } from '../../common/security/principal.js';
import { LessonAiCallError } from './lesson-ai.writer.js';
import type { LessonAiCall, LessonDraftPayload, LessonRewritePayload } from './lesson-ai.writer.js';
import { redactIdentifiers } from '../../common/security/prompt-privacy.js';
import { LessonAiService } from './lesson-ai.service.js';
import type { LessonPlansRepository } from './lesson-plans.repository.js';

const teacher = { userId: '11111111-1111-4111-8111-111111111111' } as Principal;
const planId = '22222222-2222-4222-8222-222222222222';
const input = { topic: 'Vật nuôi', ageGroupId: 'AGE_5_6', skillCode: '17' as const, durationMinutes: 30, notes: '' };
const content = {
  title: 'Phân loại vật nuôi',
  objectives: 'Trẻ phân loại được.',
  preparation: 'Tranh vật nuôi.',
  evaluation: 'Quan sát trẻ.',
  blocks: [
    { title: 'Trò chuyện', instruction: 'Hỏi trẻ.', durationMinutes: 10, gameType: null },
    { title: 'Chơi', instruction: 'Xếp nhóm.', durationMinutes: 30, gameType: 'CLASSIFICATION' },
  ],
};
const rewriteInput = {
  section: 'objectives' as const,
  text: 'Trẻ biết đếm.',
  instruction: '',
  title: 'Bé đếm',
  topic: '',
  ageGroupId: null,
  skillCode: null,
  activityTitle: '',
};
const problem = (code: string) => expect.objectContaining({ publicCode: code }) as Error;

function setup() {
  const repository = {
    find: vi.fn(() => Promise.resolve({ lessonPlanId: planId } as object | null)),
    promptLabels: vi.fn(() => Promise.resolve({ ageGroup: '5-6 tuổi' as string | null, skill: 'Khám phá khoa học' as string | null })),
    childNamesOfTeacher: vi.fn(() => Promise.resolve(['Nguyễn Minh An'])),
  };
  const writer = {
    draft: vi.fn((_payload: LessonDraftPayload, _call: LessonAiCall): Promise<unknown> => Promise.resolve(content)),
    rewrite: vi.fn((_payload: LessonRewritePayload, _call: LessonAiCall): Promise<unknown> => Promise.resolve({ text: 'Trẻ đếm đến mười.' })),
  };
  const service = new LessonAiService(repository as unknown as LessonPlansRepository, writer, { requestDeadlineMs: 30000 } as never, repository);
  return { service, repository, writer };
}

describe('LessonAiService draft (UC-AI-01)', () => {
  it.each(promptCases)('filters draft and rewrite fields for %s', async (raw, expected) => {
    const { service, writer } = setup();
    await service.draft(teacher, { ...input, topic: raw, notes: raw });
    expect(writer.draft.mock.calls[0][0]).toMatchObject({ topic: expected, notes: expected });
    await service.rewrite(teacher, planId, {
      ...rewriteInput, text: raw, instruction: raw, title: raw, topic: raw, activityTitle: raw,
    });
    expect(writer.rewrite.mock.calls[0][0]).toMatchObject({
      text: expected, instruction: expected, title: expected, topic: expected, activityTitle: expected,
    });
  });

  it('returns four sections whose minutes fit the lesson, without saving anything', async () => {
    const { service, writer } = setup();
    const draft = await service.draft(teacher, input);
    expect(draft).toMatchObject({ objectives: content.objectives, preparation: content.preparation, evaluation: content.evaluation });
    expect(draft.blocks.reduce((sum, block) => sum + block.durationMinutes, 0)).toBe(30);
    expect(writer.draft.mock.calls[0][0].games.map((game) => game.gameType).sort()).toEqual(['CLASSIFICATION', 'MATCHING']);
    expect(writer.draft.mock.calls[0][1]).toMatchObject({ userId: teacher.userId, requestId: draft.requestId, attempt: 1 });
  });

  it('retries once when the output lacks a section, then reports it', async () => {
    const { service, writer } = setup();
    writer.draft.mockResolvedValueOnce({ ...content, evaluation: '' });
    await service.draft(teacher, input);
    expect(writer.draft).toHaveBeenCalledTimes(2);
    writer.draft.mockClear();
    writer.draft.mockResolvedValue({ ...content, blocks: [] });
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('LESSON_AI_OUTPUT_INVALID'));
    expect(writer.draft).toHaveBeenCalledTimes(2);
  });

  it('rejects a game type that does not assess the chosen skill', async () => {
    const { service, writer } = setup();
    writer.draft.mockResolvedValue({ ...content, blocks: [{ ...content.blocks[1], gameType: 'COUNTING' }] });
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('LESSON_AI_OUTPUT_INVALID'));
  });

  it('does not retry quota, key or configuration failures', async () => {
    const { service, writer } = setup();
    for (const code of ['AI_QUOTA_EXCEEDED', 'AI_PROVIDER_AUTH_ERROR', 'AI_NOT_CONFIGURED'] as const) {
      writer.draft.mockClear();
      writer.draft.mockRejectedValue(new LessonAiCallError(code, false));
      await expect(service.draft(teacher, input)).rejects.toEqual(problem(code));
      expect(writer.draft).toHaveBeenCalledTimes(1);
    }
  });

  it('never calls the model for an unknown age group or skill', async () => {
    const { service, writer, repository } = setup();
    repository.promptLabels.mockResolvedValue({ ageGroup: null, skill: 'x' });
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('AGE_GROUP_INVALID'));
    expect(writer.draft).not.toHaveBeenCalled();
  });

  it('allows one request at a time per teacher and frees the slot after a failure', async () => {
    const { service, writer } = setup();
    let finish: (value: unknown) => void = () => undefined;
    writer.draft.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const first = service.draft(teacher, input);
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('LESSON_AI_BUSY'));
    finish(content);
    await first;
    writer.draft.mockRejectedValueOnce(new LessonAiCallError('AI_QUOTA_EXCEEDED', false));
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('AI_QUOTA_EXCEEDED'));
    await expect(service.draft(teacher, input)).resolves.toBeTruthy();
  });

  it('stops at the request deadline instead of starting another call', async () => {
    const { service, writer } = setup();
    const now = vi.spyOn(Date, 'now').mockReturnValue(0);
    writer.draft.mockImplementation(() => {
      now.mockReturnValue(29500);
      return Promise.reject(new LessonAiCallError('AI_TIMEOUT', true));
    });
    await expect(service.draft(teacher, input)).rejects.toEqual(problem('AI_TIMEOUT'));
    expect(writer.draft).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });

  it('removes the names of the children in the teacher classes, emails and phone numbers (BR-08)', async () => {
    const { service, writer } = setup();
    await service.draft(teacher, { ...input, notes: 'nguyễn minh an còn nhút nhát, gọi 0901 234 567 hoặc me@example.test' });
    const notes = writer.draft.mock.calls[0][0].notes;
    expect(notes).not.toMatch(/minh an|0901|example/i);
    expect(notes).toContain('còn nhút nhát');
  });
});

describe('LessonAiService rewrite (UC-AI-02 AC-02, AC-03)', () => {
  it('returns only the new text of the requested section', async () => {
    const { service, writer } = setup();
    const result = await service.rewrite(teacher, planId, rewriteInput);
    expect(result.text).toBe('Trẻ đếm đến mười.');
    expect(Object.keys(result).sort()).toEqual(['requestId', 'text']);
    expect(writer.rewrite.mock.calls[0][0].section).toBe('objectives');
  });

  it('refuses a plan of another teacher before calling the model', async () => {
    const { service, writer, repository } = setup();
    repository.find.mockResolvedValue(null);
    await expect(service.rewrite(teacher, planId, rewriteInput)).rejects.toEqual(problem('LESSON_PLAN_NOT_FOUND'));
    expect(writer.rewrite).not.toHaveBeenCalled();
  });
});

describe('redactIdentifiers', () => {
  it('matches whole names only and keeps lesson numbers', () => {
    expect(redactIdentifiers('Bé An đếm 10 con. Anh An Bình.', ['An Bình'])).toBe('Bé An đếm 10 con. Anh bé.');
    expect(redactIdentifiers('Lan Anhh chơi', ['Lan Anh'])).toBe('Lan Anhh chơi');
  });
});
