import { FamilyChildPage } from "@/features/family/family-child-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ assignment?: string | string[]; note?: string | string[]; tab?: string | string[] }>;
}) {
  const [{ childId }, { assignment, note, tab }] = await Promise.all([params, searchParams]);
  const highlightAssignmentId = typeof assignment === "string" ? assignment : null;
  const highlightNoteId = typeof note === "string" ? note : null;
  return (
    <FamilyChildPage
      childId={childId}
      highlightAssignmentId={highlightAssignmentId}
      highlightNoteId={highlightNoteId}
      initialTab={typeof tab === "string" ? tab : null}
    />
  );
}
