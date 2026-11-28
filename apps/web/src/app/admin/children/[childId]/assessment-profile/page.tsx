import { AdminAssessmentProfilePage } from "@/features/evaluation-profile/admin-assessment-profile-page";

export default async function Page({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  return <AdminAssessmentProfilePage childId={childId} />;
}
