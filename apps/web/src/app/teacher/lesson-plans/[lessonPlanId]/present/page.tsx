import { LessonPlanPresentPage } from "@/features/lesson-plans/lesson-plan-present";

export default async function Page({ params }: { params: Promise<{ lessonPlanId: string }> }) {
  const { lessonPlanId } = await params;
  return <LessonPlanPresentPage lessonPlanId={lessonPlanId} />;
}
