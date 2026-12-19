import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PromptRoster {
  constructor(private readonly prisma: PrismaService) {}

  /** Children now in this teacher's classes: their names must not reach the AI service (BR-08). */
  async childNamesOfTeacher(userId: string): Promise<string[]> {
    const rows = await this.prisma.classroomEnrollment.findMany({
      where: { endedAt: null, classroom: { teachers: { some: { userId } } } },
      select: { child: { select: { fullName: true } } },
    });
    return rows.map((row) => row.child.fullName);
  }
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PHONE = /(?<!\d)(?:(?:\+?84|0)(?:[\s.-]?\d){8,10}|\(0\d{2,3}\)(?:[\s.-]?\d){6,8})(?!\d)/g;
const BIRTH_DATE = /((?:ngày\s+sinh|sinh\s+ngày|dob)\s*:?\s*)(?:\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})(?!\d)/giu;
const normalize = (text: string) => text.replace(/[\u200B-\u200D\u2060\uFEFF]/gu, '').normalize('NFC');
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Removes what names a child directly before text leaves the system (BR-08). Only full names are
 * matched: a one-word name such as "An" is also an ordinary word, so the form asks not to type names.
 */
export function redactIdentifiers(text: string, names: readonly string[]): string {
  let result = normalize(text)
    .replace(EMAIL, '[đã ẩn]')
    .replace(BIRTH_DATE, '$1[đã ẩn]')
    .replace(PHONE, '[đã ẩn]');
  const full = [...new Set(names.map((name) => normalize(name).trim().replace(/\s+/g, ' ')))]
    .filter((name) => name.includes(' '))
    .sort((a, b) => b.length - a.length);
  for (const name of full)
    result = result.replace(
      new RegExp(`(?<![\\p{L}\\p{M}])${name.split(' ').map(escape).join('\\s+')}(?![\\p{L}\\p{M}])`, 'giu'),
      'bé',
    );
  return result;
}
