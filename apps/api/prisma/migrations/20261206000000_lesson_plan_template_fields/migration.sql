-- CTGDMN lesson template: learning domain, activity name and sub-topic on a lesson plan.
-- Existing plans get the defaults (COGNITIVE, empty text), so no data is rewritten.
ALTER TABLE "LessonPlan"
  ADD COLUMN "domainCode" VARCHAR(30) NOT NULL DEFAULT 'COGNITIVE',
  ADD COLUMN "activityName" VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN "subTopic" VARCHAR(200) NOT NULL DEFAULT '';
