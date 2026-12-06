import { Prisma } from '../../generated/prisma/client.js';

export function adminWordFilters(
  query: string,
  columns: Prisma.Sql,
): Prisma.Sql[] {
  const words = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd')
    .split(/\s+/)
    .filter(Boolean);
  const text = Prisma.sql`translate(lower(normalize(${columns}, NFD)), ${'đ\u0300\u0301\u0303\u0309\u0323\u0302\u0306\u031b'}, 'd')`;
  return words.map((word) => Prisma.sql`strpos(${text}, ${word}) > 0`);
}
