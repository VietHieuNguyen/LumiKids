import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { assessmentProfileResponseSchema } from "@lumikids/shared";
import { AssessmentProfileContent } from "../src/features/evaluation-profile/assessment-profile-content.tsx";

export function renderAssessmentProfile(data) {
  const profile = assessmentProfileResponseSchema.parse(data);
  return renderToStaticMarkup(createElement(AssessmentProfileContent, { data: profile }));
}
