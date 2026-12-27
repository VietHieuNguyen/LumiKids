// Run from apps/web with a JSONL export of public library content (one {content, difficulty} per line).
import { currentVoiceInstruction, withLegacyInstruction, practiceV1, practiceV2, gameContentSchema } from "@lumikids/shared";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const lines = new Set(["Giỏi quá!", "Đúng rồi!", "Con làm tốt lắm!", "Con thử lại nhé!"]);
for (const row of readFileSync(process.argv[2], "utf8").trim().split("\n")) {
  const { content, difficulty } = JSON.parse(row);
  const original = gameContentSchema.parse(withLegacyInstruction(content));
  for (const game of [original, practiceV1(original, difficulty), practiceV2(original, difficulty)]) {
    const tasks = game.questions ?? game.stages ?? game.sequences ?? [];
    for (const task of [undefined, ...tasks]) lines.add(currentVoiceInstruction(game, task?.id).trim());
  }
}
const manifest = JSON.parse(execFileSync("python3", ["scripts/render-voices.py", process.argv[3]], {
  input: JSON.stringify([...lines].sort()),
  encoding: "utf8",
}));
writeFileSync("src/lib/game-voices.ts", "const voices = " + JSON.stringify(manifest, null, 2) + ";\nexport default voices;\n");
