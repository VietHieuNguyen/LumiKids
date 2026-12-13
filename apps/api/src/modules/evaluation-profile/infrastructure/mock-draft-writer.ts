import { Injectable } from '@nestjs/common';
import { templateFields } from '../domain/assessment-draft-text.js';
import type { DraftWriteInput, DraftWriter } from '../domain/assessment-draft-writer.js';

/** Deterministic stand-in for Gemini until a live call is approved (CLAUDE.md: no real model calls). */
@Injectable()
export class MockDraftWriter implements DraftWriter {
  readonly source = 'MOCK' as const;
  async write(input: DraftWriteInput): Promise<unknown> {
    return templateFields(input.level);
  }
}
