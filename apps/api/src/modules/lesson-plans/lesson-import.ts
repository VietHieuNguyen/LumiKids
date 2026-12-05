import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import { MAX_LESSON_IMPORT_CHARS } from '@lumikids/shared';

/** Largest accepted upload (UC-AI-07 AC-01: DOCX up to 10 MB). */
export const LESSON_IMPORT_MAX_BYTES = 10 * 1024 * 1024;

export type LessonImportFormat = 'pdf' | 'docx' | 'md' | 'txt';

export interface LessonImportFile {
  originalname: string;
  buffer: Buffer;
}

/**
 * Reads plain text from a teacher's upload. Format is decided by the file's first bytes, not its name
 * alone. No macros, scripts or links inside the file are run or fetched (UC-AI-07 AC-02).
 */
export async function extractLessonImportText(file: LessonImportFile | undefined): Promise<{ text: string; format: LessonImportFormat }> {
  if (!file || file.buffer.length === 0) throw new BadRequestException('Hãy chọn một file giáo án.');
  if (file.buffer.length > LESSON_IMPORT_MAX_BYTES) throw new PayloadTooLargeException('File vượt quá 10 MB.');
  const name = file.originalname.toLowerCase();
  const head = file.buffer.subarray(0, 5).toString('latin1');
  let text: string;
  let format: LessonImportFormat;

  if (head.startsWith('%PDF-')) {
    if (!name.endsWith('.pdf')) throw new UnsupportedMediaTypeException('Nội dung file không khớp đuôi .pdf.');
    format = 'pdf';
    const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
    const result = await extractText(pdf, { mergePages: true });
    text = result.text;
  } else if (file.buffer[0] === 0x50 && file.buffer[1] === 0x4b) {
    if (!name.endsWith('.docx')) throw new UnsupportedMediaTypeException('Chỉ nhận file .docx, .pdf, .md hoặc .txt.');
    format = 'docx';
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result.value;
  } else if (name.endsWith('.md') || name.endsWith('.txt')) {
    format = name.endsWith('.md') ? 'md' : 'txt';
    if (file.buffer.includes(0)) throw new UnsupportedMediaTypeException('File không phải văn bản thuần.');
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
    } catch {
      throw new UnsupportedMediaTypeException('File không phải UTF-8.');
    }
  } else {
    throw new UnsupportedMediaTypeException('Chỉ nhận file .docx, .pdf, .md hoặc .txt.');
  }

  text = text.replace(/\r\n?/g, '\n').trim();
  if (!text) throw new BadRequestException('Không đọc được chữ trong file (có thể là PDF scan dạng ảnh).');
  if (text.length > MAX_LESSON_IMPORT_CHARS) throw new PayloadTooLargeException('Nội dung vượt quá 50.000 ký tự.');
  return { text, format };
}
