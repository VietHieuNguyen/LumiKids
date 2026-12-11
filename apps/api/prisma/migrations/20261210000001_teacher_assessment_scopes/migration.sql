-- Support OVERALL, SKILL (standard 15-18), and CRITERION (42-52) scopes for TeacherAssessment.
CREATE TYPE "TeacherAssessmentScope" AS ENUM ('CRITERION', 'SKILL', 'OVERALL');

ALTER TABLE "TeacherAssessment"
  ADD COLUMN "scope" "TeacherAssessmentScope" NOT NULL DEFAULT 'CRITERION',
  ADD COLUMN "skillCode" VARCHAR(4),
  ALTER COLUMN "criterionCode" DROP NOT NULL;
