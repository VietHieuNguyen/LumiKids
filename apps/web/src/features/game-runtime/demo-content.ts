import { gameContentSchema } from "@lumikids/shared";
import counting from "../../../../../packages/shared/examples/game-content/counting.v1.json";
import matching from "../../../../../packages/shared/examples/game-content/matching.v1.json";
import classification from "../../../../../packages/shared/examples/game-content/classification.v1.json";
import pattern from "../../../../../packages/shared/examples/game-content/pattern.v1.json";
import type { ResolvedAssetUrls } from "./components/types";

export const demoContents = {
  QUANTITY_COMPARISON_CHANGE: gameContentSchema.parse({schemaVersion:1,gameType:"QUANTITY_COMPARISON_CHANGE",instruction:"So sánh, thêm, bớt",items:[counting.items[0]],basketAssetId:"00000000-0000-4000-8000-000000000001",questions:[{id:"compare",mode:"COMPARE",assetId:counting.items[0].assetId,initialCount:3,targetCount:5,instruction:"Bé hãy kéo dấu phù hợp vào ô nhé!"},{id:"add",mode:"ADD",assetId:counting.items[0].assetId,initialCount:2,targetCount:6,instruction:"Bé hãy thêm để có sáu đồ vật nhé!"},{id:"remove",mode:"REMOVE",assetId:counting.items[0].assetId,initialCount:7,targetCount:4,instruction:"Bé hãy bớt để còn bốn đồ vật nhé!"}],completionRule:"ALL_QUESTIONS_COMPLETED"}),
  QUANTITY: gameContentSchema.parse({schemaVersion:1,gameType:"QUANTITY",mode:"MERGE",instruction:"Bé hãy đưa hai quả táo vào giỏ nhé!",items:counting.items.slice(0,2),baskets:[{id:"basket",label:"Giỏ",requirements:[{assetId:counting.items[0].assetId,count:2}]}],completionRule:"ALL_BASKETS_FILLED"}),
  COUNTING: gameContentSchema.parse(counting),
  MATCHING: gameContentSchema.parse(matching),
  CLASSIFICATION: gameContentSchema.parse(classification),
  PATTERN: gameContentSchema.parse(pattern),
  // Development fixture for the measurement board; real games use role-tagged pictures.
  NON_STANDARD_MEASUREMENT: gameContentSchema.parse({
    schemaVersion: 1,
    gameType: "NON_STANDARD_MEASUREMENT",
    instruction: "Bé hãy dùng khối vuông hoặc cốc nước để đo rồi chọn kết quả nhé!",
    difficulty: "EASY",
    unitAssetId: "44a00000-0000-4000-8000-000000000001",
    stages: [
      { id: "stage-1", kind: "HORIZONTAL_LENGTH", instruction: "Bé hãy kéo các khối vuông xếp từ trái sang phải để đo chiều dài nhé!", label: "Xe tải", objectAssetId: "44a00000-0000-4000-8000-000000000002", units: 3, options: [2, 3, 4] },
      { id: "stage-2", kind: "VERTICAL_HEIGHT", instruction: "Bé hãy xếp các khối vuông từ dưới lên trên để đo chiều cao nhé!", label: "Cây xanh", objectAssetId: "44a00000-0000-4000-8000-000000000003", units: 4, options: [3, 4, 5] },
      { id: "stage-3", kind: "CAPACITY", instruction: "Bé hãy dùng cốc rót nước vào bình cho đến khi đầy, rồi chọn số cốc đã dùng nhé!", label: "Bình nước", containerAssetId: "44a00000-0000-4000-8000-000000000004", cupAssetId: "44a00000-0000-4000-8000-000000000005", capacityCups: 2, options: [2, 3, 4] },
    ],
    completionRule: "ALL_QUESTIONS_COMPLETED",
  }),
};
// Explicit local fixtures for the illustrative UUIDs from 4A. No MinIO URLs or upload.
export const demoAssetUrls: ResolvedAssetUrls = {
  "44a00000-0000-4000-8000-000000000001": "/game-demo/measure-block.svg",
  "44a00000-0000-4000-8000-000000000002": "/game-demo/measure-truck.svg",
  "44a00000-0000-4000-8000-000000000003": "/game-demo/measure-tree.svg",
  "44a00000-0000-4000-8000-000000000004": "/game-demo/measure-pitcher.svg",
  "44a00000-0000-4000-8000-000000000005": "/game-demo/measure-cup.svg",

  "8e180e94-9105-4be1-9fea-f6cf43144001": "/game-demo/apple.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144002": "/game-demo/cat.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144003": "/game-demo/dog.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144004": "/game-demo/dog-shadow.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144005": "/game-demo/cat-shadow.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144006": "/game-demo/ball-red.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144007": "/game-demo/ball-blue.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144008": "/game-demo/basket-red.svg",
  "8e180e94-9105-4be1-9fea-f6cf43144009": "/game-demo/basket-blue.svg",
  // PATTERN demo uses three pictures of the LUMI_PASTEL_01 pack.
  "7c1a9a10-0000-4000-8000-000000000001": "/game-demo/bunny.webp",
  "7c1a9a10-0000-4000-8000-000000000002": "/game-demo/chick.webp",
  "7c1a9a10-0000-4000-8000-000000000003": "/game-demo/pig.webp",
};
