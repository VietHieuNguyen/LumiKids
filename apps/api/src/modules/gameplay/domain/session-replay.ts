import {
  MAX_INTERACTIONS_PER_SESSION,
  applyGameAction,
  createInitialState,
} from '@lumikids/shared';
import type {
  GameAction,
  GameContent,
  GameInteraction,
  GameState,
  PlaySessionStatus,
} from '@lumikids/shared';

export type GameplayRuleCode =
  | 'PLAY_SESSION_CLOSED'
  | 'INTERACTION_OUT_OF_ORDER'
  | 'INTERACTION_INVALID'
  | 'INTERACTION_RESULT_MISMATCH'
  | 'INTERACTION_ID_CONFLICT'
  | 'INTERACTION_LIMIT';

export class GameplayRuleError extends Error {
  constructor(readonly code: GameplayRuleCode) {
    super(code);
  }
}

export interface AppendInput {
  content: GameContent;
  status: PlaySessionStatus;
  existing: readonly GameInteraction[];
  incoming: readonly GameInteraction[];
}
export interface AppendResult {
  accepted: GameInteraction[];
  duplicates: number;
  completed: boolean;
  nextAttemptIndex: number;
}

function toAction(event: GameInteraction): GameAction {
  switch (event.actionType) {
    case 'CONFIRM_MEASUREMENT':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        selectedAnswer: event.selectedAnswer,
        blocks: event.blocks,
        pours: event.pours,
        adjustmentCount: event.adjustmentCount,
      };
    case 'CONFIRM_QUANTITY_CHANGE':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        count: event.count,
      };
    case 'SELECT_CHOICE':
    case 'REQUEST_HINT':
      return { actionType: event.actionType, sourceId: event.sourceId };
    case 'CONFIRM_SPATIAL_POSITION':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        zoneId: event.zoneId,
      };
    case 'SET_CLOCK':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        hands: event.hands,
        adjustmentCount: event.adjustmentCount,
      };
    case 'CONFIRM_TIME_SEQUENCE':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        placements: event.placements,
      };
    case 'CONFIRM_QUANTITY_BASKET':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        itemIds: event.itemIds,
      };
    case 'SELECT_SHAPE':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        targetId: event.targetId,
      };
    case 'COMPARE_QUANTITIES':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        targetId: event.targetId,
      };
    case 'MATCH_DROP':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        targetId: event.targetId,
        ...(event.path ? { path: event.path } : {}),
      };
    case 'CLASSIFY_DROP':
    case 'QUANTITY_DROP':
    case 'FILL_PATTERN':
      return {
        actionType: event.actionType,
        sourceId: event.sourceId,
        targetId: event.targetId,
      };
  }
}

const resultOf = (event: GameInteraction) =>
  'result' in event ? event.result : null;

/** The payload of a confirmation (measurement: blocks, pours, choice; clock: hands; adjustments); empty otherwise. */
const measurementOf = (event: GameInteraction) =>
  event.actionType === 'CONFIRM_MEASUREMENT'
    ? JSON.stringify([
        event.selectedAnswer,
        event.blocks ?? null,
        event.pours ?? null,
        event.adjustmentCount,
      ])
    : event.actionType === 'SET_CLOCK'
      ? JSON.stringify([
          event.hands.hour,
          event.hands.minute,
          event.adjustmentCount,
        ])
      : event.actionType === 'CONFIRM_TIME_SEQUENCE'
        ? JSON.stringify(event.placements.map((p) => [p.slotId, p.cardId]))
        : event.actionType === 'CONFIRM_QUANTITY_BASKET'
          ? JSON.stringify(event.itemIds)
          : event.actionType === 'MATCH_DROP'
            ? JSON.stringify(event.path ?? null)
            : '';

function samePayload(a: GameInteraction, b: GameInteraction): boolean {
  return (
    a.actionType === b.actionType &&
    a.sourceId === b.sourceId &&
    ('targetId' in a ? a.targetId : undefined) ===
      ('targetId' in b ? b.targetId : undefined) &&
    ('count' in a ? a.count : undefined) ===
      ('count' in b ? b.count : undefined) &&
    ('zoneId' in a ? a.zoneId : undefined) ===
      ('zoneId' in b ? b.zoneId : undefined) &&
    measurementOf(a) === measurementOf(b) &&
    a.attemptIndex === b.attemptIndex &&
    resultOf(a) === resultOf(b) &&
    Date.parse(a.timestamp) === Date.parse(b.timestamp)
  );
}

/** Applies one event through the shared engine; the server result is authoritative. */
function step(
  content: GameContent,
  state: GameState,
  event: GameInteraction,
): GameState {
  if (state.completed) throw new GameplayRuleError('PLAY_SESSION_CLOSED');
  if (event.attemptIndex !== state.attemptCount + 1)
    throw new GameplayRuleError('INTERACTION_OUT_OF_ORDER');
  const transition = applyGameAction(content, state, toAction(event), {
    eventId: event.eventId,
    timestamp: event.timestamp,
  });
  if (!transition.interaction)
    throw new GameplayRuleError('INTERACTION_INVALID');
  // A hint has no result; an answer must carry the result the engine computes.
  if (resultOf(transition.interaction) !== resultOf(event))
    throw new GameplayRuleError('INTERACTION_RESULT_MISMATCH');
  return transition.state;
}

export function replaySession(
  content: GameContent,
  events: readonly GameInteraction[],
): GameState {
  return events.reduce(
    (state, event) => step(content, state, event),
    createInitialState(content),
  );
}

/** Idempotent append: known eventIds with the same payload are duplicates, never re-applied. */
export function appendInteractions(input: AppendInput): AppendResult {
  let state = replaySession(input.content, input.existing);
  const known = new Map(input.existing.map((event) => [event.eventId, event]));
  const accepted: GameInteraction[] = [];
  let duplicates = 0;
  for (const event of input.incoming) {
    const previous = known.get(event.eventId);
    if (previous) {
      if (!samePayload(previous, event))
        throw new GameplayRuleError('INTERACTION_ID_CONFLICT');
      duplicates++;
      continue;
    }
    if (input.status !== 'IN_PROGRESS')
      throw new GameplayRuleError('PLAY_SESSION_CLOSED');
    if (input.existing.length + accepted.length >= MAX_INTERACTIONS_PER_SESSION)
      throw new GameplayRuleError('INTERACTION_LIMIT');
    state = step(input.content, state, event);
    known.set(event.eventId, event);
    accepted.push(event);
  }
  return {
    accepted,
    duplicates,
    completed: state.completed,
    nextAttemptIndex: state.attemptCount + 1,
  };
}
