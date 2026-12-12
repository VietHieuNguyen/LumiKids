import { describe, expect, it } from 'vitest';
import { checkAiDraftFields } from './assessment-draft-validator.js';
import type { DraftEvidence } from './assessment-draft-text.js';

const low: DraftEvidence = {
  criterionLabel: 'Chỉ số 46',
  level: 'LEVEL_1',
  scoreCS: 30,
  evidenceSessionCount: 3,
  evidenceDayCount: 2,
  evidenceTaskCount: 15,
  periodStart: '2026-11-10',
  periodEnd: '2026-12-09',
  ruleVersion: 'ce-score-v3',
  trend: { direction: 'UNKNOWN' as const, previousScoreCS: null },
};

describe('checkAiDraftFields', () => {
  it('accepts a neutral opener and hint at a low level', () => {
    expect(checkAiDraftFields({ opener: 'Bé đã tham gia hoạt động.', hint: 'Cho bé chơi lại ở mức dễ.' }, low)).toEqual({ ok: true });
  });

  it.each(['Bé hào hứng cùng các bạn.', 'Bé đã tiến bộ.'])('rejects unsupported opener %s', (opener) => {
    expect(checkAiDraftFields({ opener, hint: 'Cho bé chơi lại.' }, low).ok).toBe(false);
  });

  it('rejects strong praise at LEVEL_1 or LEVEL_2', () => {
    const result = checkAiDraftFields({ opener: 'Bé rất giỏi!', hint: 'Tiếp tục nhé.' }, low);
    expect(result.ok).toBe(false);
  });

  it('rejects missing fields, digits written by the model, and overlong text', () => {
    expect(checkAiDraftFields({ opener: 'Bé cố gắng.' }, low).ok).toBe(false);
    expect(checkAiDraftFields({ opener: 'Bé làm 5 lượt.', hint: 'Chơi lại.' }, low).ok).toBe(false);
    expect(checkAiDraftFields({ opener: 'a'.repeat(301), hint: 'Chơi lại.' }, low).ok).toBe(false);
    expect(checkAiDraftFields(null, low).ok).toBe(false);
  });
});
