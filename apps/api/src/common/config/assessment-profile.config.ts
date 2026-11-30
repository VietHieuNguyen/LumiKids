import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const schema = z.object({
  /** Milliseconds between sweeps of sessions whose profile refresh failed; 0 disables it. */
  ASSESSMENT_PENDING_SWEEP_MS: z.coerce
    .number()
    .int()
    .min(0)
    .max(3_600_000)
    .optional(),
  VITEST: z.string().optional(),
});

/**
 * Retry of assessment profile refreshes (FR-3.6 AC-02, at most 5 minutes). Off under Vitest unless
 * a test sets the interval explicitly.
 */
export default registerAs('assessmentProfile', () => {
  const result = schema.safeParse(process.env);
  if (!result.success)
    throw new Error(
      'Invalid assessment profile configuration: ASSESSMENT_PENDING_SWEEP_MS.',
    );
  const { ASSESSMENT_PENDING_SWEEP_MS, VITEST } = result.data;
  return {
    pendingSweepMs: ASSESSMENT_PENDING_SWEEP_MS ?? (VITEST ? 0 : 60_000),
    /** A session is retried only after this grace period, so the inline refresh goes first. */
    pendingGraceMs: 60_000,
    pendingBatchSize: 50,
  };
});
