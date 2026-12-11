import { gameTypeLabels } from "../game-library/labels";

/** Names of the AI calls recorded in usage: one per game type, plus the writing tasks. */
const taskLabels: Readonly<Record<string, string>> = {
  ...gameTypeLabels,
  ASSESSMENT_DRAFT: "Soạn nháp nhận xét",
  LESSON_PLAN_DRAFT: "Soạn nháp giáo án",
  LESSON_PLAN_REWRITE: "Viết lại giáo án",
};
export const aiTaskLabel = (key: string) => taskLabels[key] ?? key;
