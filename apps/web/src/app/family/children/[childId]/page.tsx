import { FamilyChildPage } from "@/features/family/family-child-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ assignment?: string | string[] }>;
}) {
  const [{ childId }, { assignment }] = await Promise.all([params, searchParams]);
  const highlightAssignmentId = typeof assignment === "string" ? assignment : null;
  return <FamilyChildPage childId={childId} highlightAssignmentId={highlightAssignmentId} />;
}
