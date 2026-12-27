import spatial from "../../../../../packages/shared/examples/game-content/spatial-position.v1.json";
import { gameContentSchema, practiceV1 } from "@lumikids/shared";
import counting from "../../../../../packages/shared/examples/game-content/counting.v1.json";
import matching from "../../../../../packages/shared/examples/game-content/matching.v1.json";
import classification from "../../../../../packages/shared/examples/game-content/classification.v1.json";
import pattern from "../../../../../packages/shared/examples/game-content/pattern.v1.json";
import type { ResolvedAssetUrls } from "./components/types";

// Local WebP copies of the catalog artwork keep the anonymous demo usable offline.
// Authenticated games resolve their own asset IDs through the signed URL reader.
const basketAssetId = "b7834e9f-3b1c-46d6-97e5-2a1e5d7b78d0";

export const demoContents = {
  SPATIAL_POSITION: gameContentSchema.parse(spatial),
  QUANTITY_COMPARISON_CHANGE: gameContentSchema.parse({schemaVersion:1,gameType:"QUANTITY_COMPARISON_CHANGE",instruction:"So sánh, thêm, bớt",items:[counting.items[0]],basketAssetId,questions:[{id:"compare",mode:"COMPARE",assetId:counting.items[0].assetId,initialCount:3,targetCount:5,instruction:"Bé hãy kéo dấu phù hợp vào ô nhé!"},{id:"add",mode:"ADD",assetId:counting.items[0].assetId,initialCount:2,targetCount:6,instruction:"Bé hãy thêm để có sáu đồ vật nhé!"},{id:"remove",mode:"REMOVE",assetId:counting.items[0].assetId,initialCount:7,targetCount:4,instruction:"Bé hãy bớt để còn bốn đồ vật nhé!"}],completionRule:"ALL_QUESTIONS_COMPLETED"}),
  QUANTITY: gameContentSchema.parse({schemaVersion:1,gameType:"QUANTITY",mode:"MERGE",basketAssetId,instruction:"Bé hãy đưa hai quả táo vào giỏ nhé!",items:counting.items.slice(0,2),baskets:[{id:"basket",label:"Giỏ",requirements:[{assetId:counting.items[0].assetId,count:2}]}],completionRule:"ALL_BASKETS_FILLED"}),
  COUNTING: practiceV1(gameContentSchema.parse(counting), "EASY"),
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
  // Chỉ số 48: a week train followed by a diary using existing local demo pictures.
  TIME_SEQUENCE: gameContentSchema.parse({
    schemaVersion: 1,
    gameType: "TIME_SEQUENCE",
    instruction: "Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!",
    stages: [
      { id: "s1", mode: "WEEK_TRAIN", missingDays: ["WEDNESDAY", "FRIDAY"], cards: ["MONDAY", "FRIDAY", "SUNDAY", "WEDNESDAY", "TUESDAY"], instruction: "Bé hãy tìm Thứ Tư và Thứ Sáu để hoàn thành chuyến tàu nhé!" },
      { id: "s2", mode: "DAILY_TIMELINE", cards: [{ id: "activity-ball", assetId: "8e180e94-9105-4be1-9fea-f6cf43144006" }, { id: "activity-apple", assetId: "8e180e94-9105-4be1-9fea-f6cf43144001" }, { id: "activity-cat", assetId: "8e180e94-9105-4be1-9fea-f6cf43144002" }], answer: { YESTERDAY: "activity-cat", TODAY: "activity-apple", TOMORROW: "activity-ball" }, instruction: "Hôm qua bé chơi với mèo. Hôm nay bé ăn táo. Ngày mai bé chơi bóng. Bé hãy đặt tranh vào đúng ô nhé!" },
    ],
    completionRule: "ALL_QUESTIONS_COMPLETED",
  }),
  // Development fixture for Chỉ số 49: no picture, the clock face is drawn by the runtime.
  CLOCK_TIME: gameContentSchema.parse({
    schemaVersion: 1,
    gameType: "CLOCK_TIME",
    instruction: "Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!",
    questions: [
      { id: "q1", hour: 3, minute: 0, start: { hour: 7, minute: 20 }, instruction: "Bé hãy quay kim giờ và kim phút để đồng hồ chỉ ba giờ đúng, rồi bấm xác nhận nhé!" },
      { id: "q2", hour: 9, minute: 30, start: { hour: 2, minute: 0 }, instruction: "Bé hãy quay kim giờ và kim phút để đồng hồ chỉ chín giờ ba mươi phút, rồi bấm xác nhận nhé!" },
    ],
    completionRule: "ALL_QUESTIONS_COMPLETED",
  }),
  // Development fixture for Chỉ số 45: one plane-shape and one solid question in one list.
  SHAPE_RECOGNITION: gameContentSchema.parse({
    schemaVersion: 1,
    gameType: "SHAPE_RECOGNITION",
    instruction: "Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!",
    mode: "MIXED",
    questions: [
      { id: "q1", questionMode: "FLAT_SHAPE", objectAssetId: "45a00000-0000-4000-8000-000000000001", options: [{ id: "q1-o1", shape: "TRIANGLE", assetId: "45a00000-0000-4000-8000-000000000011" }, { id: "q1-o2", shape: "CIRCLE", assetId: "45a00000-0000-4000-8000-000000000012" }, { id: "q1-o3", shape: "SQUARE", assetId: "45a00000-0000-4000-8000-000000000015" }], correctOptionId: "q1-o2", instruction: "Bé hãy chọn hình giống với đồng hồ nhé!" },
      { id: "q2", questionMode: "SOLID_SHAPE", objectAssetId: "8e180e94-9105-4be1-9fea-f6cf43144006", options: [{ id: "q2-o1", shape: "SPHERE", assetId: "45a00000-0000-4000-8000-000000000013" }, { id: "q2-o2", shape: "CUBE", assetId: "45a00000-0000-4000-8000-000000000014" }, { id: "q2-o3", shape: "CYLINDER", assetId: "44a00000-0000-4000-8000-000000000005" }], correctOptionId: "q2-o1", instruction: "Bé hãy chọn hình khối giống với quả bóng nhé!" },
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
  "45a00000-0000-4000-8000-000000000001": "/game-demo/clock.svg",
  "45a00000-0000-4000-8000-000000000011": "/game-demo/shape-triangle.svg",
  "45a00000-0000-4000-8000-000000000012": "/game-demo/shape-circle.svg",
  "45a00000-0000-4000-8000-000000000013": "/game-demo/shape-sphere.svg",
  "45a00000-0000-4000-8000-000000000014": "/game-demo/shape-cube.svg",
  "45a00000-0000-4000-8000-000000000015": "/game-demo/measure-block.svg",

  [basketAssetId]: "/game-demo/basket.webp",
  "8e180e94-9105-4be1-9fea-f6cf43144001": "/game-demo/apple.webp",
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
