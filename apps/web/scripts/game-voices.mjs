// Run from apps/web with an approved public library JSONL export, or --existing.
import { currentVoiceInstruction, withLegacyInstruction, practiceV1, practiceV2, gameContentSchema } from "@lumikids/shared";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const lines = new Set(["Giỏi quá!", "Đúng rồi!", "Con làm tốt lắm!", "Con thử lại nhé!"]);
function addActivity(row) {
  const { content, difficulty } = JSON.parse(row);
  const original = gameContentSchema.parse(withLegacyInstruction(content));
  for (const game of [original, practiceV1(original, difficulty), practiceV2(original, difficulty)]) {
    const tasks = game.questions ?? game.stages ?? game.sequences ?? [];
    for (const task of [undefined, ...tasks]) lines.add(currentVoiceInstruction(game, task?.id).trim());
  }
}
if (process.argv[2] === "--existing") {
  const { default: voices } = await import("../src/lib/game-voices.ts");
  for (const line of Object.keys(voices)) lines.add(line);
} else {
  for (const row of readFileSync(process.argv[2], "utf8").trim().split("\n")) addActivity(row);
}
const manifest = JSON.parse(execFileSync("python3", ["scripts/render-voices.py"], {
  input: JSON.stringify([...lines].sort()),
  encoding: "utf8",
  stdio: ["pipe", "pipe", "inherit"],
}));
writeFileSync("src/lib/game-voices.ts", "const voices = " + JSON.stringify(manifest, null, 2) + ";\nexport default voices;\n");
