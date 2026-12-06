import { z } from "zod";

/** UC-AI-07 without AI: split pasted lesson text into the four plan sections (no model call). */
export const MAX_LESSON_IMPORT_CHARS = 50_000;

export type LessonImportSection = "objectives" | "preparation" | "progression" | "evaluation";

export interface LessonImportBlock {
  title: string;
  instruction: string;
}

export interface LessonImportResult {
  objectives: string;
  preparation: string;
  evaluation: string;
  blocks: LessonImportBlock[];
  /** Sections the text did not contain; shown to the teacher, never guessed. */
  missing: LessonImportSection[];
}

const roman = String.raw`(?:[IVX]+\.\s*)?`;
const headingPrefix = String.raw`^(?:#+\s*)?[*_]*\s*` + roman;
const headingEnd = String.raw`(?!\p{L})[^:\n]*[*_]*\s*:?\s*`;
const headings: { section: LessonImportSection; pattern: RegExp }[] = [
  { section: "objectives", pattern: new RegExp(headingPrefix + String.raw`(mục\s*tiêu|muc\s*tieu|mục\s*đích|muc\s*dich)` + headingEnd, "iu") },
  { section: "preparation", pattern: new RegExp(headingPrefix + String.raw`(chuẩn\s*bị|chuan\s*bi)` + headingEnd, "iu") },
  { section: "progression", pattern: new RegExp(headingPrefix + String.raw`(tiến\s*trình|tien\s*trinh|các\s*bước|cac\s*buoc|tổ\s*chức\s*hoạt\s*động|to\s*chuc\s*hoat\s*dong|cách\s*tiến\s*hành|cach\s*tien\s*hanh)` + headingEnd, "iu") },
  { section: "evaluation", pattern: new RegExp(headingPrefix + String.raw`(đánh\s*giá|danh\s*gia)` + headingEnd, "iu") },
];

const numberedPattern = /^\s*(?:\d+|[a-z])[.)]\s+/i;
/** A "(3 – 4 phút)" suffix on a step title: moved out of the title into the instruction. */
const durationSuffix = /\s*\(\s*(\d+\s*(?:[–-]\s*\d+)?\s*phút)\s*\)\s*$/iu;
const bulletPattern = /^\s*(?:[-*•]|\d+[.)]|[a-z][.)])\s+/i;

/** Splits progression lines into blocks: a numbered step ("1.", "2)") starts a block; other lines continue it. */
function toBlocks(lines: string[]): LessonImportBlock[] {
  const blocks: LessonImportBlock[] = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (numberedPattern.test(line) || blocks.length === 0) {
      const body = line.replace(bulletPattern, "").trim();
      const duration = durationSuffix.exec(body);
      const title = (duration ? body.slice(0, duration.index) : body).trim();
      blocks.push({
        title: title.slice(0, 200) || "Bước",
        instruction: duration ? `Thời lượng: ${duration[1]}` : "",
      });
    } else {
      const last = blocks[blocks.length - 1];
      last.instruction = last.instruction ? `${last.instruction}\n${line.trim()}` : line.trim();
    }
  }
  return blocks.map((block) => ({ title: block.title, instruction: block.instruction.slice(0, 4000) }));
}

export function parseLessonImportText(text: string): LessonImportResult {
  const bucket: Record<LessonImportSection, string[]> = { objectives: [], preparation: [], progression: [], evaluation: [] };
  let current: LessonImportSection | null = null;
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const heading = headings.find((item) => item.pattern.test(line.trim()));
    if (heading) {
      current = heading.section;
      const rest = line.trim().replace(heading.pattern, "").trim();
      if (rest) bucket[current].push(rest);
      continue;
    }
    if (current) bucket[current].push(line);
  }
  const join = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean).join("\n").slice(0, 4000);
  const objectives = join(bucket.objectives);
  const preparation = join(bucket.preparation);
  const evaluation = join(bucket.evaluation);
  const blocks = toBlocks(bucket.progression).slice(0, 30);
  const missing: LessonImportSection[] = [];
  if (!objectives) missing.push("objectives");
  if (!preparation) missing.push("preparation");
  if (blocks.length === 0) missing.push("progression");
  if (!evaluation) missing.push("evaluation");
  return { objectives, preparation, evaluation, blocks, missing };
}

/** Text the API reads from an uploaded file (PDF, DOCX, Markdown or plain text). */
export const lessonImportResultSchema = z.object({
  text: z.string().max(MAX_LESSON_IMPORT_CHARS),
  format: z.enum(["pdf", "docx", "md", "txt"]),
});
export type LessonImportFileResult = z.infer<typeof lessonImportResultSchema>;
