import { ChildAssessmentProfilePage } from "@/features/evaluation-profile/child-assessment-profile-page";

export default async function Page({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  return <ChildAssessmentProfilePage childId={childId} />;
}
