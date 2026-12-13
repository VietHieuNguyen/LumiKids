import { Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { aiErrorCodes } from '@lumikids/ai-client';
import type { AiErrorCode } from '@lumikids/ai-client';
import type aiConfig from '../../common/config/ai.config.js';
import { TokenUsageService } from '../token-usage/token-usage.service.js';
import { LessonAiCallError } from './lesson-ai.writer.js';
import type { LessonAiCall, LessonAiWriter, LessonDraftPayload, LessonRewritePayload } from './lesson-ai.writer.js';

type Usage = Parameters<TokenUsageService['record']>[3];
interface Reply {
  promptVersion?:string;
  content?: unknown;
  usage?: Usage;
  model?: string;
  modelVersion?: string;
  error?: { code?: string; retryable?: boolean; usage?: Usage; model?: string; modelVersion?: string };
}

/** Calls the internal AI service (services/ai) with its bearer token. The browser never calls it. */
export class HttpLessonAiWriter implements LessonAiWriter {
  private readonly logger = new Logger(HttpLessonAiWriter.name);
  constructor(
    private readonly config: ConfigType<typeof aiConfig>,
    private readonly usage: TokenUsageService,
  ) {}

  draft(payload: LessonDraftPayload, call: LessonAiCall) {
    return this.post('/v1/lesson-plan-drafts', 'LESSON_PLAN_DRAFT', payload, call);
  }
  rewrite(payload: LessonRewritePayload, call: LessonAiCall) {
    return this.post('/v1/lesson-section-rewrites', 'LESSON_PLAN_REWRITE', payload, call);
  }

  private async post(path: string, task: string, payload: object, call: LessonAiCall): Promise<unknown> {
    // No stand-in text here: a template shown under the AI label would mislead the teacher.
    if (!this.config.url || !this.config.token) throw new LessonAiCallError('AI_NOT_CONFIGURED', false);
    const started = Date.now();
    const record = async (status: string, reply: Pick<Reply, 'usage' | 'model' | 'modelVersion'|'promptVersion'> = {}) => {
      try {
        await this.usage.record(
          call.userId,
          { requestId: call.requestId, attempt: call.attempt, gameType: task,...(reply.promptVersion?{promptVersion:reply.promptVersion}:{}) },
          status,
          reply.usage ?? null,
          reply.modelVersion ?? reply.model,
          Date.now() - started,
          reply.model,
        );
      } catch {
        this.logger.warn(`AI usage was not recorded: requestId=${call.requestId} status=${status}`);
      }
    };

    let response: Response;
    let body: Reply;
    try {
      response = await fetch(new URL(path, this.config.url), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.config.token}` },
        body: JSON.stringify({ requestId: call.requestId, attempt: call.attempt, ...payload }),
        signal: AbortSignal.timeout(Math.min(this.config.timeoutMs, call.timeoutMs)),
      });
      body = (await response.json()) as Reply;
    } catch (error) {
      const code: AiErrorCode =
        error instanceof DOMException && error.name === 'TimeoutError'
          ? 'AI_TIMEOUT'
          : error instanceof SyntaxError
            ? 'AI_CONTRACT_INVALID'
            : 'AI_SERVICE_UNAVAILABLE';
      await record(code);
      throw new LessonAiCallError(code, code !== 'AI_CONTRACT_INVALID');
    }
    if (!response.ok || body.content === undefined) {
      const code = aiErrorCodes.find((known) => known === body.error?.code) ?? 'AI_PROVIDER_ERROR';
      await record(code, body.error);
      throw new LessonAiCallError(code, body.error?.retryable === true);
    }
    await record('OK', body);
    return body.content;
  }
}
