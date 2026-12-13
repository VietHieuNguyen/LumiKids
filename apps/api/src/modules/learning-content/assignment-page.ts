import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';

const schema = z
  .object({
    after: z.uuid().optional(),
    replay: z.literal('pending').optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    schoolYearId: z.uuid().optional(),
    state: z.enum(['UPCOMING', 'OPEN', 'CLOSED', 'CANCELLED']).optional(),
  })
  .strict();

export type AssignmentPage = z.infer<typeof schema>;

export function parsePage(input: unknown) {
  const result = schema.safeParse(input);
  if (
    !result.success ||
    (result.data.from && result.data.to && Date.parse(result.data.from) > Date.parse(result.data.to))
  )
    throw new BadRequestException('Bộ lọc bài giao không hợp lệ.');
  return result.data;
}

export function pageArgs(page?: AssignmentPage) {
  if (!page) return {};
  return { take: page.limit, ...(page.after ? { cursor: { assignmentId: page.after }, skip: 1 } : {}) };
}

export function pageFilter(
  page?: AssignmentPage,
  childId?: string,
  now = new Date(),
): Prisma.ActivityAssignmentWhereInput {
  if (!page) return {};
  const filter: Prisma.ActivityAssignmentWhereInput = {};
  if (page.from || page.to) filter.opensAt = { gte: page.from, lte: page.to };
  if (page.schoolYearId) filter.classroom = { schoolYearId: page.schoolYearId };
  if (!page.state) return filter;
  if (page.state === 'CANCELLED') return { ...filter, status: 'CANCELLED' };
  const expired: Prisma.ActivityAssignmentWhereInput = {
    dueAt: { lt: now },
    ...(childId ? { recipients: { none: { childId, extendedUntil: { gte: now } } } } : {}),
  };
  const state: Prisma.ActivityAssignmentWhereInput =
    page.state === 'UPCOMING'
      ? { opensAt: { gt: now } }
      : {
          opensAt: { lte: now },
          ...(page.state === 'CLOSED' ? expired : { OR: [{ dueAt: null }, { NOT: expired }] }),
        };
  return { AND: [filter, { status: 'ACTIVE' }, state] };
}
