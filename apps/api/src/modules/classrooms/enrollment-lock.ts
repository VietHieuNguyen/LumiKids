import type { Prisma } from '../../generated/prisma/client.js';
import { ApiProblem } from '../../common/http/api-problem.js';

// Always lock the destination before the child. Re-read membership after obtaining the row lock.
export async function lockClass(tx: Prisma.TransactionClient, classId: string) {
  const [row] = await tx.$queryRaw<
    { status: string }[]
  >`SELECT status::text FROM "Classroom" WHERE "classId" = ${classId}::uuid FOR UPDATE`;
  return row?.status;
}

export async function lockForEnrollment(tx: Prisma.TransactionClient, classId: string, childId?: string) {
  if ((await lockClass(tx, classId)) !== 'ACTIVE') throw new ApiProblem('CLASSROOM_ARCHIVED');
  if (!childId) return;
  const [child] = await tx.$queryRaw<
    { status: string }[]
  >`SELECT status::text FROM "Child" WHERE "childId" = ${childId}::uuid FOR UPDATE`;
  if (child?.status !== 'ACTIVE') throw new ApiProblem('CHILD_DISABLED');
}
