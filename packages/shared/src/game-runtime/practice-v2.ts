import type { GameContent } from "../game-content/game-content.schema.js";
import {
  MEASUREMENT_RANGE,
  measurementAnswer,
  measurementStageSchema,
  type MeasurementContent,
} from "../game-content/measurement.schema.js";
import {
  WEEK_DAYS,
  timeSequenceSchema,
  type TimeSequenceContent,
} from "../game-content/time-sequence.schema.js";
import { quantityContentSchema, type QuantityContent } from "../game-content/quantity.schema.js";
import { practiceV1 } from "./practice.js";

function uniqueId(ids: Set<string>) {
  let n = ids.size;
  while (ids.has("round-" + n)) n++;
  const id = "round-" + n;
  ids.add(id);
  return id;
}

// Each measured object stays within the original difficulty and uses the same equipment.
function measure(content: MeasurementContent): MeasurementContent {
  if (content.stages.length >= 3) return content;
  const stages = [...content.stages];
  const ids = new Set(stages.map((s) => s.id));
  const { min, max } = MEASUREMENT_RANGE[content.difficulty];
  const original = stages[0];
  for (let amount = min; amount <= max && stages.length < 3; amount++) {
    if (amount === measurementAnswer(original)) continue;
    const options = [min, min + 1, max];
    if (stages.length === 1) options.reverse();
    const stage =
      original.kind === "CAPACITY"
        ? {
            ...original,
            capacityCups: amount,
            instruction: "Con đong đầy bình rồi chọn số cốc nước đã dùng nhé!",
          }
        : {
            ...original,
            units: amount,
            instruction:
              original.kind === "VERTICAL_HEIGHT"
                ? "Con xếp khối từ dưới lên rồi chọn số khối đo được nhé!"
                : "Con xếp khối từ trái sang phải rồi chọn số khối đo được nhé!",
          };
    stages.push(measurementStageSchema.parse({ ...stage, id: uniqueId(ids), options }));
  }
  return { ...content, stages };
}

function sequence(content: TimeSequenceContent, size: number): TimeSequenceContent {
  if (content.stages.length >= 3) return content;
  const stages = [...content.stages];
  const ids = new Set(
    stages.flatMap((s) => (s.mode === "WEEK_TRAIN" ? [s.id] : [s.id, ...s.cards.map((c) => c.id)])),
  );
  // Keep the narrated diary unchanged. Follow it with calendar exercises under the same criterion.
  for (let offset = 0; stages.length < size && offset < 7; offset++) {
    const count = Math.min(stages.length, 4);
    const missingDays = WEEK_DAYS.filter((_, i) => (i + 7 - offset) % 7 < count);
    if (stages.some((s) => s.mode === "WEEK_TRAIN" && s.missingDays.join() === missingDays.join())) continue;
    const cards = [WEEK_DAYS[(offset + count + 1) % 7], ...missingDays.slice().reverse()];
    stages.push({
      id: uniqueId(ids),
      mode: "WEEK_TRAIN",
      missingDays,
      cards,
      instruction: "Con đặt các thẻ thứ còn thiếu lên đoàn tàu theo thứ tự trong tuần nhé!",
    });
  }
  return timeSequenceSchema.parse({ ...content, stages });
}

// MERGE boards are played sequentially. SPLIT baskets must remain on the same screen.
function merge(content: QuantityContent, size: number): QuantityContent {
  if (content.mode !== "MERGE") return content;
  const ids = new Set([...content.items, ...content.baskets].map((x) => x.id));
  const baskets = [...content.baskets];
  const base = baskets[0];
  const items = [...content.items];
  const first = base.requirements[0];
  const sample = items.find((i) => i.assetId === first.assetId)!;
  // Fill spare slots with the target fruit, then vary how many are needed.
  const available = items.filter((i) => i.assetId === first.assetId).length;
  for (let n = available; n < size && items.length < 10; n++) items.push({ ...sample, id: uniqueId(ids) });
  const candidates = base.requirements.map((r) => items.filter((i) => i.assetId === r.assetId).length);
  const seen = new Set([JSON.stringify(base.requirements)]);
  function add(requirements: typeof base.requirements) {
    const key = JSON.stringify(requirements);
    if (seen.has(key) || baskets.length >= size) return;
    seen.add(key);
    baskets.push({ id: uniqueId(ids), label: "Giỏ của bé", requirements });
  }
  for (let count = 1; count <= 10 && baskets.length < size; count++) {
    for (const [index, requirement] of base.requirements.entries()) {
      if (count > candidates[index]) continue;
      add(base.requirements.map((r, i) => (i === index ? { ...requirement, count } : r)));
    }
  }
  // A full board may have only one of each requested fruit. Use smaller subsets.
  for (const r of base.requirements) add([r]);
  // A full tray can also contain many copies of just one distractor.
  const counts = new Map<string, number>();
  for (const item of items) {
    const count = (counts.get(item.assetId) ?? 0) + 1;
    counts.set(item.assetId, count);
    add([{ assetId: item.assetId, count }]);
  }
  return { ...content, items, baskets, instruction: "Con nhìn mẫu rồi kéo đúng số lượng vào giỏ nhé!" };
}

export function quantityBoard(content: QuantityContent, solved: number): QuantityContent {
  if (content.mode !== "MERGE" || content.baskets.length === 1) return content;
  return quantityContentSchema.parse({
    ...content,
    baskets: [content.baskets[Math.min(solved, content.baskets.length - 1)]],
  });
}

/** Expand only after validating authored content. Never persist generated boards as authored versions. */
export function practiceV2(content: GameContent, difficulty: string): GameContent {
  const size = difficulty === "HARD" ? 5 : difficulty === "MEDIUM" ? 4 : 3;
  switch (content.gameType) {
    case "QUANTITY":
      return merge(content, size);
    case "NON_STANDARD_MEASUREMENT":
      return measure(content);
    case "TIME_SEQUENCE":
      return sequence(content, size);
    default:
      return practiceV1(content, difficulty);
  }
}
