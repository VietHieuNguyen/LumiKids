-- Add CLASS_TRANSFERRED to NotificationType: guardians are told when the school moves their child to another class.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CLASS_TRANSFERRED';
