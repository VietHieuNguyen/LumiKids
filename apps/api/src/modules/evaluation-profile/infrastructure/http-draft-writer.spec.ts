import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpDraftWriter } from './http-draft-writer.js';
import type { DraftWriteInput } from '../domain/assessment-draft-writer.js';

const input: DraftWriteInput = {
  level: 'LEVEL_2',
  criterionLabel: 'Chỉ số 46',
  scoreCS: 50,
  evidenceSessionCount: 3,
  evidenceDayCount: 2,
  evidenceTaskCount: 15,
  periodStart: '2026-11-10',
  periodEnd: '2026-12-09',
  ruleVersion: 'ce-score-v3',
  trend: { direction: 'UNKNOWN' as const, previousScoreCS: null },
  ageGroup: '5-6',
  userId: '11111111-1111-4111-8111-111111111111',
  requestId: '22222222-2222-4222-8222-222222222222',
  attempt: 1,
};
const config = { url: 'http://127.0.0.1:8000', token: 'x'.repeat(40), timeoutMs: 25000 } as never;

afterEach(() => vi.unstubAllGlobals());

describe('HttpDraftWriter', () => {
  it('sends only level, label and age group, and records the usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      draft: { opener: 'Bé tham gia.', hint: 'Chơi thêm.', promptVersion: 'assessment-draft-v1' },
      usage: { inputTokens: 1, outputTokens: 2, totalTokens: 3 },
      model: 'gemini-test',
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const usage = { record: vi.fn().mockResolvedValue(undefined) };
    const result = await new HttpDraftWriter(config, usage as never).write(input);

    expect(result).toEqual({ opener: 'Bé tham gia.', hint: 'Chơi thêm.', promptVersion: 'assessment-draft-v1' });
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(sent).toEqual({ requestId: input.requestId, attempt: 1, evidence: { level: 'LEVEL_2', criterionLabel: 'Chỉ số 46', ageGroup: '5-6' } });
    expect(JSON.stringify(sent)).not.toContain('periodStart');
    expect(usage.record).toHaveBeenCalledWith(input.userId, expect.objectContaining({ gameType: 'ASSESSMENT_DRAFT',promptVersion:'assessment-draft-v1' }), 'OK', expect.anything(), 'gemini-test', expect.any(Number), 'gemini-test');
  });

  it('records the shared deadline once even during response parsing',async()=>{
    const controller=new AbortController();
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>{controller.abort(); throw new Error('aborted');}}));
    const usage={record:vi.fn()};
    await expect(new HttpDraftWriter(config,usage as never).write({...input,signal:controller.signal})).rejects.toThrow('AI_TIMEOUT');
    expect(usage.record).toHaveBeenCalledTimes(1);
    expect(usage.record.mock.calls[0][2]).toBe('AI_TIMEOUT');
  });

  it('throws and records the provider code when the service rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'AI_QUOTA_EXCEEDED' } }), { status: 429 })));
    const usage = { record: vi.fn().mockResolvedValue(undefined) };
    await expect(new HttpDraftWriter(config, usage as never).write(input)).rejects.toThrow('AI_QUOTA_EXCEEDED');
    expect(usage.record).toHaveBeenCalledWith(input.userId, expect.anything(), 'AI_QUOTA_EXCEEDED', null, undefined, expect.any(Number), undefined);
  });
});
