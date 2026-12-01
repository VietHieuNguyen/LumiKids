import { PRESENCE_MAX_GAP_SECONDS } from '@lumikids/shared';
import type { DataCompleteness, PlayPresence } from '@lumikids/shared';

/**
 * Interaction time of a play session (FR-3.6 AC-05), measured on the server from the client's sync
 * rhythm: presence heartbeats and event batches. An interval counts only when the session was
 * ACTIVE (on screen) at its start and the next sync arrived within PRESENCE_MAX_GAP_SECONDS; paused
 * or hidden time is left out, and a longer silence while ACTIVE is a lost connection, recorded as a
 * sync gap so the session is marked INTERRUPTED.
 */
export interface ActivityClock {
  activeMs: number;
  syncGapCount: number;
  /** Last sync the server accepted; the session start before the first one. */
  lastSyncAt: Date;
  presence: PlayPresence;
}

const MAX_GAP_MS = PRESENCE_MAX_GAP_SECONDS * 1000;

/** The clock after a sync at `at` reporting `next` as the state from now on. */
export function advanceClock(
  clock: ActivityClock,
  at: Date,
  next: PlayPresence,
): ActivityClock {
  const elapsed = at.getTime() - clock.lastSyncAt.getTime();
  // A sync older than the last one (requests crossing) only updates the state.
  if (elapsed <= 0) return { ...clock, presence: next };
  if (clock.presence === 'PAUSED')
    return { ...clock, lastSyncAt: at, presence: next };
  if (elapsed <= MAX_GAP_MS)
    return {
      ...clock,
      activeMs: clock.activeMs + elapsed,
      lastSyncAt: at,
      presence: next,
    };
  return {
    ...clock,
    syncGapCount: clock.syncGapCount + 1,
    lastSyncAt: at,
    presence: next,
  };
}

/** Complete only when every ACTIVE interval kept the sync rhythm and the session ended normally. */
export function dataCompleteness(
  clock: ActivityClock,
  endedNormally: boolean,
): DataCompleteness {
  return endedNormally && clock.syncGapCount === 0 ? 'COMPLETE' : 'INTERRUPTED';
}

/** Whole seconds of interaction for display and reports. */
export function activeSeconds(clock: Pick<ActivityClock, 'activeMs'>): number {
  return Math.round(clock.activeMs / 1000);
}
