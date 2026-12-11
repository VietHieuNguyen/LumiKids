import type { GameContent } from "./game-content.schema.js";

/** Projection supplied by the Backend's GameAsset service, not a duplicate Prisma model. */
export interface GameAssetAvailability {
  id: string;
  status: "ACTIVE" | "INACTIVE";
}
export interface GameContentAssetIssue {
  assetId: string;
  code: "ASSET_NOT_FOUND" | "ASSET_INACTIVE";
}

export function getGameContentAssetIds(content: GameContent): string[] {
  switch (content.gameType) {
    case "COUNTING":
      return [...new Set(content.items.map((item) => item.assetId))];
    case "MATCHING":
      // Colours are drawn by the runtime: no picture.
      if (content.schemaVersion === 2) return [];
      return [
        ...new Set(
          [...content.sourceItems, ...content.targetItems].map(
            (item) => item.assetId,
          ),
        ),
      ];
    case "CLASSIFICATION":
      return [
        ...new Set([
          ...content.items.map((item) => item.assetId),
          ...content.groups.flatMap((group) =>
            group.assetId ? [group.assetId] : [],
          ),
        ]),
      ];
    case "QUANTITY_COMPARISON_CHANGE":
    case "QUANTITY":
      return [...new Set([...content.items.map(i=>i.assetId),...(content.basketAssetId?[content.basketAssetId]:[])])];
    case "PATTERN":
      return [...new Set(content.items.map((item) => item.assetId))];
    case "NON_STANDARD_MEASUREMENT":
      return [
        ...new Set([
          content.unitAssetId,
          ...content.stages.flatMap((stage) =>
            stage.kind === "CAPACITY" ? [stage.containerAssetId, stage.cupAssetId] : [stage.objectAssetId],
          ),
        ]),
      ];
    case "SPATIAL_POSITION":
      return [...new Set([content.boxes.OPEN.assetId, content.boxes.CLOSED.assetId, ...content.questions.map((question) => question.animal.assetId)])];
    case "CLOCK_TIME":
      // The clock face is drawn by the runtime: no picture.
      return [];
    case "TIME_SEQUENCE":
      // Day cards and train cars are drawn by the runtime; only activity pictures are assets.
      return [
        ...new Set(
          content.stages.flatMap((stage) => (stage.mode === "DAILY_TIMELINE" ? stage.cards.map((card) => card.assetId) : [])),
        ),
      ];
    case "SHAPE_RECOGNITION":
      return [
        ...new Set(
          content.questions.flatMap((question) => [
            question.objectAssetId,
            ...question.options.map((option) => option.assetId),
          ]),
        ),
      ];
  }
}

/** Authoring validation only. Backend fetches the records; this pure helper never queries storage. */
export function getGameContentAssetIssues(
  content: GameContent,
  assets: readonly GameAssetAvailability[],
): GameContentAssetIssue[] {
  const available = new Map(assets.map((asset) => [asset.id, asset.status]));
  return getGameContentAssetIds(content).flatMap(
    (assetId): GameContentAssetIssue[] => {
      const status = available.get(assetId);
      if (!status) return [{ assetId, code: "ASSET_NOT_FOUND" }];
      if (status !== "ACTIVE") return [{ assetId, code: "ASSET_INACTIVE" }];
      return [];
    },
  );
}
