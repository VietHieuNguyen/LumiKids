import type { GameContent } from "./game-content.schema.js";
import type { GameType } from "./common.js";

/** Describes controls only; never derives a hint from answer keys. */
export const GAME_INSTRUCTIONS: Record<GameType, string> = {
  NON_STANDARD_MEASUREMENT: "Bé hãy dùng khối vuông hoặc cốc nước để đo rồi chọn kết quả nhé!",
  SHAPE_RECOGNITION: "Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!",
  SPATIAL_POSITION: "Bé hãy kéo con vật tới vị trí được yêu cầu rồi bấm Hoàn thành nhé!",
  CLOCK_TIME: "Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!",
  TIME_SEQUENCE: "Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!",
  QUANTITY_COMPARISON_CHANGE: "Bé hãy so sánh, thêm và bớt đồ vật qua ba màn chơi nhé!",
  QUANTITY: "Bé hãy kéo từng quả vào giỏ theo số lượng được yêu cầu rồi bấm xác nhận nhé!",
  COUNTING: "Bé hãy quan sát các hình, đếm rồi chạm vào số bé chọn nhé!",
  MATCHING: "Bé hãy chọn một hình rồi chạm hoặc kéo đến hình phù hợp để ghép cặp nhé!",
  CLASSIFICATION: "Bé hãy chọn một hình rồi chạm hoặc kéo vào nhóm phù hợp nhé!",
  PATTERN: "Bé hãy quan sát dãy hình rồi chạm hoặc kéo hình bé chọn vào ô trống nhé!",
};

/** Read-only legacy adapter: repair missing prose, never repair task/answer structures. */
export function withLegacyInstruction(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const row = value as Record<string, unknown>;
  if (row.instruction !== undefined && row.instruction !== null && row.instruction !== "") return value;
  if (typeof row.gameType !== "string" || !Object.hasOwn(GAME_INSTRUCTIONS, row.gameType)) return value;
  return { ...row, instruction: GAME_INSTRUCTIONS[row.gameType as GameType] };
}

/** Convert small standalone numerals in legacy prose; new generated prose uses words. */
export function voiceInstructionText(text: string): string {
  const units = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  return text.replace(/\b\d{1,2}\b/g, (token) => {
    const number = Number(token);
    if (number < 10) return units[number];
    const tens = Math.floor(number / 10);
    const unit = number % 10;
    return `${tens === 1 ? "mười" : `${units[tens]} mươi`}${unit === 0 ? "" : ` ${unit === 1 && tens > 1 ? "mốt" : unit === 5 ? "lăm" : units[unit]}`}`;
  });
}

export function currentVoiceInstruction(content: GameContent, sequenceId?: string | null): string {
  if(content.gameType==="QUANTITY_COMPARISON_CHANGE") return voiceInstructionText(content.questions.find(q=>q.id===sequenceId)?.instruction??content.questions[0].instruction);
  // Each measuring stage has its own instruction; sequenceId names the current stage.
  if (content.gameType === "NON_STANDARD_MEASUREMENT")
    return voiceInstructionText(
      content.stages.find((stage) => stage.id === sequenceId)?.instruction ?? content.stages[0].instruction,
    );
  // Each time stage (week train, three-day diary) has its own instruction.
  if (content.gameType === "TIME_SEQUENCE")
    return voiceInstructionText(
      content.stages.find((stage) => stage.id === sequenceId)?.instruction ?? content.stages[0].instruction,
    );
  // Each clock or shape question has its own instruction; sequenceId names the current question.
  if (content.gameType === "SPATIAL_POSITION" || content.gameType === "CLOCK_TIME" || content.gameType === "SHAPE_RECOGNITION")
    return voiceInstructionText(
      content.questions.find((question) => question.id === sequenceId)?.instruction ??
        content.questions[0].instruction,
    );
  const sequence = content.gameType === "PATTERN"
    ? content.sequences.find((entry) => entry.id === sequenceId)
    : undefined;
  return voiceInstructionText(sequence?.instruction ?? content.instruction ?? content.instructions ?? GAME_INSTRUCTIONS[content.gameType]);
}
