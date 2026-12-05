import { describe, expect, it } from 'vitest';
import { extractLessonImportText } from './lesson-import.js';

const file = (name: string, content: string | Buffer) => ({
  originalname: name,
  buffer: Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'),
});

describe('extractLessonImportText', () => {
  it('reads Markdown and plain text as UTF-8 with normalised line endings', async () => {
    const md = await extractLessonImportText(file('bai.md', '# Tiêu đề\r\n\r\n- Bước 1\r\n'));
    expect(md).toEqual({ text: '# Tiêu đề\n\n- Bước 1', format: 'md' });
    const txt = await extractLessonImportText(file('bai.txt', 'Mục tiêu: đếm'));
    expect(txt.format).toBe('txt');
  });

  it('rejects a file whose content does not match its extension', async () => {
    await expect(extractLessonImportText(file('bai.md', '%PDF-1.4 giả'))).rejects.toThrow();
    await expect(extractLessonImportText(file('bai.docx', 'plain text'))).rejects.toThrow();
  });

  it('rejects binary content in a text file and empty uploads', async () => {
    await expect(extractLessonImportText(file('bai.txt', Buffer.from([0x41, 0x00, 0x42])))).rejects.toThrow();
    await expect(extractLessonImportText(undefined)).rejects.toThrow();
  });

  it('rejects files over 10 MB and text over 50,000 characters', async () => {
    await expect(extractLessonImportText(file('bai.md', Buffer.alloc(10 * 1024 * 1024 + 1, 0x61)))).rejects.toThrow();
    await expect(extractLessonImportText(file('bai.txt', 'a'.repeat(50_001)))).rejects.toThrow();
  });

  it('rejects unsupported file types', async () => {
    await expect(extractLessonImportText(file('bai.exe', 'MZ'))).rejects.toThrow();
  });
});
