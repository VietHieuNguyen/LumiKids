ALTER TABLE "TeacherAssessment" ADD CONSTRAINT "TeacherAssessment_publishedBy_fkey"
  FOREIGN KEY ("publishedBy") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;
