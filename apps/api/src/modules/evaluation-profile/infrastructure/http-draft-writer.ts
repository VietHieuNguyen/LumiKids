import type { ConfigType } from '@nestjs/config';
import type aiConfig from '../../../common/config/ai.config.js';
import { TokenUsageService } from '../../token-usage/token-usage.service.js';
import type { DraftWriteInput, DraftWriter } from '../domain/assessment-draft-writer.js';

/** Calls the internal AI service (services/ai) with its bearer token. Web and browsers never call it. */
export class HttpDraftWriter implements DraftWriter {
  readonly source = 'AI' as const;
  constructor(
    private readonly config: ConfigType<typeof aiConfig>,
    private readonly usage: TokenUsageService,
  ) {}

  async write(input: DraftWriteInput): Promise<unknown> {
    const started = Date.now();
    const key = {
      requestId: input.requestId,
      attempt: input.attempt,
      gameType: 'ASSESSMENT_DRAFT',
      promptVersion: undefined as string | undefined,
    };
    const timeoutMs = Math.min(this.config.timeoutMs, 10000); // FR-3.2 AC-01: answer within 10 s
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
    let response: Response;
    let result: unknown;
    try {
      response = await fetch(`${this.config.url}/v1/assessment-drafts`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.config.token}`,
        },
        body: JSON.stringify({
          requestId: input.requestId,
          attempt: input.attempt,
          evidence: { level: input.level, criterionLabel: input.criterionLabel, ageGroup: input.ageGroup },
        }),
        signal,
      });
      result = await response.json().catch((error) => {
        if (signal.aborted) throw error;
        return {};
      });
      signal.throwIfAborted();
    } catch {
      const code = signal.aborted ? 'AI_TIMEOUT' : 'AI_SERVICE_UNAVAILABLE';
      await this.usage.record(input.userId, key, code, null, undefined, Date.now() - started);
      throw new Error(code);
    }
    const body = (result ?? {}) as {
      draft?: unknown;
      usage?: Parameters<TokenUsageService['record']>[3];
      model?: string;
      modelVersion?: string;
      error?: { code?: string };
    };
    if (
      body.draft &&
      typeof body.draft === 'object' &&
      'promptVersion' in body.draft &&
      typeof body.draft.promptVersion === 'string'
    )
      key.promptVersion = body.draft.promptVersion.slice(0, 100);
    if (!response.ok || !body.draft) {
      const code = body.error?.code ?? 'AI_PROVIDER_ERROR';
      await this.usage.record(
        input.userId,
        key,
        code,
        body.usage ?? null,
        body.modelVersion ?? body.model,
        Date.now() - started,
        body.model,
      );
      throw new Error(code);
    }
    await this.usage.record(
      input.userId,
      key,
      'OK',
      body.usage ?? null,
      body.modelVersion ?? body.model,
      Date.now() - started,
      body.model,
    );
    return body.draft;
  }
}
