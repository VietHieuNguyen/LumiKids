// Run from apps/web with a JSONL export of public library content (one {content, difficulty} per line).
import { currentVoiceInstruction, withLegacyInstruction, practiceV1, practiceV2, gameContentSchema } from "@lumikids/shared";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
const manifest = {};
mkdirSync("public/audio/vi", { recursive: true });
for (const line of [...lines].sort()) {
  const id = createHash("sha256").update(line).digest("hex").slice(0, 16);
  manifest[line] = id;
  if (existsSync("public/audio/vi/" + id + ".mp3")) continue;
  const wav = execFileSync("espeak-ng", ["-v", "vi", "-s", "140", "--stdin", "--stdout"], { input: line, maxBuffer: 4000000 });
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", "pipe:0", "-ac", "1", "-b:a", "40k", "public/audio/vi/" + id + ".mp3"], { input: wav });
}
writeFileSync("src/lib/game-voices.ts", "const voices = " + JSON.stringify(manifest, null, 2) + ";\nexport default voices;\n");
