import { isMatchingPath } from "../game-content/matching.schema.js";
import type { MatchingColorContent, MatchingContent } from "../game-content/matching.schema.js";
import type { MatchingState, GameAction, ActionEvaluation } from "./types.js";

export function evaluateMatching(
  content: MatchingContent,
  state: MatchingState,
  action: GameAction,
): ActionEvaluation | null {
  if (
    action.actionType !== "MATCH_DROP" ||
    !content.sourceItems.some((item) => item.id === action.sourceId) ||
    !content.targetItems.some((item) => item.id === action.targetId)
  )
    return null;
  if (content.schemaVersion === 2) return evaluateColorLine(content, state, action.sourceId, action.targetId, action.path);
  if (action.path) return null;
  if (
    state.matches.some(
      (pair) =>
        pair.sourceId === action.sourceId || pair.targetId === action.targetId,
    )
  )
    return null;
  const correct = content.pairs.some(
    (pair) =>
      pair.sourceId === action.sourceId && pair.targetId === action.targetId,
  );
  return {
    result: correct ? "CORRECT" : "INCORRECT",
    state: {
      ...state,
      matches: correct
        ? [
            ...state.matches,
            { sourceId: action.sourceId, targetId: action.targetId },
          ]
        : state.matches,
    },
  };
}

/**
 * A line on the colour board. It may pass any cell without a ball; the joined lines it crosses are
 * removed, as is an earlier line of its own colour. Reaching a ball of another colour is a wrong
 * answer; a line that could not be drawn at all is ignored.
 */
function evaluateColorLine(
  content: MatchingColorContent,
  state: MatchingState,
  sourceId: string,
  targetId: string,
  path: readonly number[] | undefined,
): ActionEvaluation | null {
  const left = content.pairs.find((pair) => pair.sourceId === sourceId);
  const reached = content.pairs.find((pair) => pair.targetId === targetId);
  if (!path || !left || !reached || !isMatchingPath(path, content.gridSize)) return null;
  const items = [...content.sourceItems, ...content.targetItems];
  const ballAt = (cell: number) => items.find((item) => item.cell === cell)?.id;
  const first = ballAt(path[0]);
  const last = ballAt(path[path.length - 1]);
  if (first !== left.sourceId && first !== left.targetId) return null;
  if (last !== reached.sourceId && last !== reached.targetId) return null;
  if (path.slice(1, -1).some((cell) => ballAt(cell))) return null;
  if (left !== reached) return { result: "INCORRECT", state };
  const kept = state.matches.filter(
    (pair) => pair.sourceId !== sourceId && !pair.path?.some((cell) => path.includes(cell)),
  );
  return { result: "CORRECT", state: { ...state, matches: [...kept, { sourceId, targetId, path: [...path] }] } };
}
