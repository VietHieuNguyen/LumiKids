-- Child name and date of birth are stored sealed (AES-256-GCM, see common/crypto/child-data-cipher.ts).
-- Columns become text; existing plaintext is sealed afterwards by the explicit backfill script.
ALTER TABLE "Child" ALTER COLUMN "fullName" TYPE TEXT;
ALTER TABLE "Child" ALTER COLUMN "dob" TYPE TEXT USING to_char("dob", 'YYYY-MM-DD');
