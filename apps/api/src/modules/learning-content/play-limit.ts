import type { Prisma } from '../../generated/prisma/client.js';

export async function exhausted(
  tx: Prisma.TransactionClient,
  childId: string,
  assignmentId: string,
  versionId: string,
  max: number,
) {
  const completed = await tx.playSession.count({
    where: { childId, assignmentId, versionId, status: 'COMPLETED' },
  });
  if (completed < max) return false;
  const grants = await tx.replayRequest.aggregate({
    where: { recipient: { childId, assignmentId }, versionId, status: 'APPROVED' },
    _sum: { grantedPlays: true },
  });
  return completed >= max + (grants._sum.grantedPlays ?? 0);
}
