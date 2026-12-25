import { gameContentSchema, type GameContent } from "../game-content/game-content.schema.js";
import { getCountedItemIds, type CountingContent } from "../game-content/counting.schema.js";

import { shapeAnswer } from "../game-content/shape-recognition.schema.js";
import type {
  ShapeValue,
  ShapeRecognitionContent,
  ShapeQuestion,
} from "../game-content/shape-recognition.schema.js";

// Only derived rounds carry an example. The authored questions and asset references remain intact.
const examples: Record<ShapeValue, [string, string][]> = {
  CIRCLE: [
    ["🕒", "Mặt đồng hồ"],
    ["🪙", "Mặt đồng xu"],
  ],
  SQUARE: [
    ["🟩", "Viên gạch lát nền"],
    ["⬜", "Ô bàn cờ"],
  ],
  RECTANGLE: [
    ["🚪", "Cánh cửa"],
    ["✉️", "Mặt phong bì"],
  ],
  TRIANGLE: [
    ["⚠️", "Biển cảnh báo"],
    ["📐", "Mặt thước ê ke"],
  ],
  SPHERE: [
    ["⚽", "Quả bóng"],
    ["🌍", "Quả địa cầu"],
  ],
  CUBE: [
    ["🎲", "Viên xúc xắc"],
    ["🧊", "Viên đá"],
  ],
  CYLINDER: [
    ["🥫", "Lon đồ hộp"],
    ["🛢️", "Thùng dầu"],
  ],
  CONE: [
    ["🍦", "Phần bánh ốc quế"],
    ["🎉", "Phần ống pháo giấy"],
  ],
  RECTANGULAR_PRISM: [
    ["🧱", "Viên gạch"],
    ["📕", "Quyển sách đóng lại"],
  ],
};

function shapePractice(content: ShapeRecognitionContent, size: number): ShapeRecognitionContent {
  if (content.questions.length >= 3) return content;
  const questions = [...content.questions];
  const ids = new Set(questions.flatMap((q) => [q.id, ...q.options.map((o) => o.id)]));
  let n = 0;
  function nextId() {
    while (ids.has("example-" + ++n)) continue;
    return "example-" + n;
  }
  const base = questions[0];
  const choices = base.options.filter((o) => o.id !== base.correctOptionId);
  choices.push(base.options.find((o) => o.id === base.correctOptionId)!);
  for (let i = 0; questions.length < size; i++) {
    const target = choices[i % choices.length];
    const practiceExample = (i >= choices.length ? 1 : 0) as 0 | 1;
    const [, focus] = examples[target.shape][practiceExample];
    const options = base.options.map((o) => ({ ...o, id: nextId() }));
    const correctOptionId = options.find((o) => o.shape === target.shape)!.id;
    const question = {
      ...base,
      id: nextId(),
      practiceExample,
      focus,
      options,
      correctOptionId,
      instruction: focus + " giống hình nào trong các hình bên dưới?",
    };
    questions.push(question);
  }
  return { ...content, questions };
}

export function shapeExample(question: ShapeQuestion) {
  return question.practiceExample === undefined ? null : examples[shapeAnswer(question)][question.practiceExample][0];
}

/** Both replay and rendering use the same deterministic rules. Keep v1 stable for saved sessions. */
export function practiceV1(content: GameContent, difficulty: string): GameContent {
  const size = difficulty === "HARD" ? 5 : difficulty === "MEDIUM" ? 4 : 3;
  if (content.gameType === "SHAPE_RECOGNITION") return shapePractice(content, size);
  if (content.gameType === "COUNTING") {
    const filtered = content.schemaVersion === 2 && content.countingRule.type !== "ALL";
    return {
      ...content,
      roundCount: size,
      instruction: filtered
        ? "Con đếm những hình giống mẫu rồi chọn số đúng nhé!"
        : "Con đếm tất cả các hình rồi chọn số đúng nhé!",
    };
  }
  if (
    content.gameType !== "CLOCK_TIME" &&
    content.gameType !== "SPATIAL_POSITION" &&
    content.gameType !== "QUANTITY_COMPARISON_CHANGE"
  )
    return content;
  if (content.questions.length >= 3) return content;
  const ids = new Set(content.questions.map((q) => q.id));
  if (content.gameType === "QUANTITY_COMPARISON_CHANGE") for (const item of content.items) ids.add(item.id);
  let serial = 0;
  function id() {
    while (ids.has("practice-" + ++serial)) continue;
    return "practice-" + serial;
  }
  const questions = [...content.questions];
  if (content.gameType === "CLOCK_TIME") {
    const { hour, minute } = content.questions[0];
    for (let i = 1; questions.length < size && i < 12; i++) {
      const next = ((hour + i - 1) % 12) + 1;
      if (content.questions.some((q) => q.hour === next && q.minute === minute)) continue;
      questions.push({
        id: id(),
        hour: next,
        minute,
        start: { hour: (next + 1) % 12, minute: 0 },
        instruction: `Con chỉnh đồng hồ đến ${next} giờ ${minute ? minute + " phút" : "đúng"} nhé!`,
      });
    }
  } else if (content.gameType === "SPATIAL_POSITION") {
    const positions = {
      TOP: "phía trên",
      BOTTOM: "phía dưới",
      INSIDE: "bên trong",
      LEFT: "bên trái",
      RIGHT: "bên phải",
      FRONT: "phía trước",
      BEHIND: "phía sau",
    };
    const animal = content.questions[0].animal;
    for (const zoneId of Object.keys(positions) as (keyof typeof positions)[]) {
      if (questions.length >= size) break;
      if (content.questions.some((q) => q.zoneId === zoneId)) continue;
      questions.push({
        id: id(),
        animal,
        zoneId,
        instruction: `Con đặt ${animal.label} ở ${positions[zoneId]} hộp nhé!`,
      });
    }
  } else {
    const base = content.questions[0];
    const max = Math.max(size, base.initialCount, base.targetCount);
    for (let n = 1; n <= max && questions.length < size; n++) {
      const initialCount = base.mode === "ADD" ? n - 1 : n;
      const targetCount = base.mode === "REMOVE" ? n - 1 : base.mode === "ADD" ? n : max - n;
      if (content.questions.some((q) => q.initialCount === initialCount && q.targetCount === targetCount))
        continue;
      const instruction =
        base.mode === "COMPARE"
          ? "Con đặt dấu so sánh số đồ vật ở giỏ bên trái với giỏ bên phải nhé!"
          : `Con ${base.mode === "ADD" ? "thêm" : "bớt"} để trong giỏ có ${targetCount} đồ vật nhé!`;
      questions.push({ ...base, id: id(), initialCount, targetCount, instruction });
    }
  }
  return gameContentSchema.parse({ ...content, questions });
}

export function countingRound(content: CountingContent, index: number): CountingContent {
  if (!content.roundCount) return content;
  const counted = new Set(getCountedItemIds(content));
  const targets = content.items.filter((item) => counted.has(item.id));
  const others = content.items.filter((item) => !counted.has(item.id));
  const limit = Math.max(targets.length, content.roundCount);
  const amount = ((targets.length - 1 - index + limit) % limit) + 1;
  const items = Array.from({ length: amount }, (_, i) => ({
    ...targets[i % targets.length],
    id: "item-" + i,
  }));
  const countedItemIds = items.map((item) => item.id);
  const visible = [
    ...items,
    ...others.slice(0, 20 - amount).map((item, i) => ({ ...item, id: "other-" + i })),
  ];
  // Keep distractors interleaved, and never provide a hint by the location of the correct number.
  if (others.length) visible.sort((a, b) => Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));
  const length = Math.max(3, content.choices.length);
  const low = Math.min(21 - length, Math.max(0, amount - ((index + targets.length) % length)));
  const choices = Array.from({ length }, (_, i) => ({ id: `q${index}-choice-${i}`, value: low + i }));
  const board = { items: visible, choices, correctChoiceId: choices[amount - low].id };
  return content.schemaVersion === 2 ? { ...content, ...board, countedItemIds } : { ...content, ...board };
}
