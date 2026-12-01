import { z } from "zod";
import type { GameType } from "./game-content/common.js";

/**
 * The built-in Activities: one conceptual activity per game type, each assessing exactly one
 * criterion. Saved games are versions of these (ActivityVersion); the ids are fixed so the
 * migration seed, the API and the tests agree.
 */
export const ACTIVITY_CATALOG = [
  { activityId: "a0000000-0000-4000-8000-000000000001", gameType: "COUNTING", criterionCode: "42", name: "Đếm số lượng" },
  { activityId: "a0000000-0000-4000-8000-000000000002", gameType: "QUANTITY", criterionCode: "42", name: "Tách, gộp số lượng" },
  { activityId: "a0000000-0000-4000-8000-000000000003", gameType: "QUANTITY_COMPARISON_CHANGE", criterionCode: "43", name: "So sánh, thêm, bớt" },
  { activityId: "a0000000-0000-4000-8000-000000000004", gameType: "NON_STANDARD_MEASUREMENT", criterionCode: "44", name: "Đo lường" },
  { activityId: "a0000000-0000-4000-8000-000000000005", gameType: "SHAPE_RECOGNITION", criterionCode: "45", name: "Nhận biết hình" },
  { activityId: "a0000000-0000-4000-8000-000000000006", gameType: "PATTERN", criterionCode: "46", name: "Sắp xếp theo quy tắc" },
  { activityId: "a0000000-0000-4000-8000-000000000007", gameType: "TIME_SEQUENCE", criterionCode: "48", name: "Thứ tự thời gian" },
  { activityId: "a0000000-0000-4000-8000-000000000008", gameType: "CLOCK_TIME", criterionCode: "49", name: "Xem giờ" },
  { activityId: "a0000000-0000-4000-8000-000000000009", gameType: "MATCHING", criterionCode: "51", name: "Ghép đôi" },
  { activityId: "a0000000-0000-4000-8000-00000000000a", gameType: "CLASSIFICATION", criterionCode: "51", name: "Phân loại" },
  { activityId: "a0000000-0000-4000-8000-00000000000b", gameType: "SPATIAL_POSITION", criterionCode: "47", name: "Vị trí trong không gian" },
] as const satisfies readonly {
  activityId: string;
  gameType: GameType;
  criterionCode: string;
  name: string;
}[];

export type CatalogActivity = (typeof ACTIVITY_CATALOG)[number];

/** The single criterion each game type assesses. */
export const GAME_TYPE_CRITERION = Object.fromEntries(
  ACTIVITY_CATALOG.map((activity) => [activity.gameType, activity.criterionCode]),
) as Record<GameType, string>;

export function catalogActivity(gameType: GameType): CatalogActivity {
  const activity = ACTIVITY_CATALOG.find((entry) => entry.gameType === gameType);
  if (!activity) throw new Error(`No activity for game type ${gameType}`);
  return activity;
}

/** "Xem giờ (v3)": the base name of the activity and the version number. */
export function versionLabel(activityName: string, versionNumber: number): string {
  return `${activityName} (v${versionNumber})`;
}

export const activitySummarySchema = z.object({
  activityId: z.uuid(),
  name: z.string(),
  gameType: z.string(),
  criterionCode: z.string(),
  /** Active versions per difficulty (all age groups). */
  versionCounts: z.object({ EASY: z.number().int(), MEDIUM: z.number().int(), HARD: z.number().int() }),
});
export type ActivitySummary = z.infer<typeof activitySummarySchema>;
