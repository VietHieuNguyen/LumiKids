-- Add TEACHER_ASSESSMENT_PUBLISHED to NotificationType enum for guardian notifications when teachers publish notes.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'TEACHER_ASSESSMENT_PUBLISHED';
