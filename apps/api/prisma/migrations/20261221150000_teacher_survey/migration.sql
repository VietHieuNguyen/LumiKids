-- Existing invitations and responses used the original questions, including teachers' responses.
ALTER TABLE "ImprovementSurvey"
  ADD COLUMN "questionnaire" TEXT NOT NULL DEFAULT 'GENERAL',
  ADD CONSTRAINT "ImprovementSurvey_questionnaire_check" CHECK (
    "questionnaire" = 'GENERAL' OR ("questionnaire" = 'TEACHER' AND "role" = 'ROLE_TEACHER')
  );
