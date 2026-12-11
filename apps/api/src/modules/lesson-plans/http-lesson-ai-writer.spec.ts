import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TokenUsageService } from '../token-usage/token-usage.service.js';
import { HttpLessonAiWriter } from './http-lesson-ai-writer.js';

const config = { url: 'http://127.0.0.1:8000', token: 'x'.repeat(40), timeoutMs: 25000 } as never;
const call = { userId: 'user', requestId: '22222222-2222-4222-8222-222222222222', attempt: 1, timeoutMs: 5000 };
const payload = {
  section: 'objectives' as const, text: 'a', instruction: '', title: 't', topic: '', ageGroup: null, skill: null, activityTitle: '',
};
const usage = { record: vi.fn((..._args: unknown[]) => Promise.resolve()) };
const writer = (settings: never = config) => new HttpLessonAiWriter(settings, usage as unknown as TokenUsageService);
const reply = (body: object, status = 200) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

afterEach(() => {
  vi.unstubAllGlobals();
  usage.record.mockClear();
});

describe('HttpLessonAiWriter', () => {
  it('returns the content and records the call', async () => {
    reply({ requestId: call.requestId, content: { text: 'b' }, usage: null, model: 'm', modelVersion: 'm-1' });
    await expect(writer().rewrite(payload, call)).resolves.toEqual({ text: 'b' });
    expect(usage.record.mock.calls[0].slice(0, 3)).toEqual([
      'user', { requestId: call.requestId, attempt: 1, gameType: 'LESSON_PLAN_REWRITE' }, 'OK',
    ]);
  });

  it('keeps the provider code and its retry flag', async () => {
    reply({ error: { code: 'AI_QUOTA_EXCEEDED', retryable: false } }, 429);
    await expect(writer().rewrite(payload, call)).rejects.toMatchObject({ code: 'AI_QUOTA_EXCEEDED', retryable: false });
    expect(usage.record.mock.calls[0][2]).toBe('AI_QUOTA_EXCEEDED');
  });

  it('hides an unknown code behind a provider error', async () => {
    reply({ error: { code: 'SECRET_DETAIL', retryable: true } }, 500);
    await expect(writer().rewrite(payload, call)).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR' });
  });

  it('tells a timeout from a refused connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('late', 'TimeoutError')));
    await expect(writer().rewrite(payload, call)).rejects.toMatchObject({ code: 'AI_TIMEOUT' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('refused')));
    await expect(writer().rewrite(payload, call)).rejects.toMatchObject({ code: 'AI_SERVICE_UNAVAILABLE' });
  });

  it('still answers when the usage row cannot be written', async () => {
    usage.record.mockRejectedValueOnce(new Error('db'));
    reply({ content: { text: 'b' } });
    await expect(writer().rewrite(payload, call)).resolves.toEqual({ text: 'b' });
  });

  it('never invents text when the AI service is not configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(writer({ timeoutMs: 25000 } as never).rewrite(payload, call)).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
