-- FR-1.6: Admin curriculum catalog management (status, versioning, domain code, and topics).
CREATE TYPE "CatalogStatus" AS ENUM ('ACTIVE', 'INACTIVE');

ALTER TABLE "Skill"
  ADD COLUMN "domainCode" VARCHAR(30) NOT NULL DEFAULT 'COGNITIVE',
  ADD COLUMN "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "AssessmentCriterion"
  ADD COLUMN "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "CatalogTopic" (
  "topicId" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500) NOT NULL DEFAULT '',
  "domainCode" VARCHAR(30) NOT NULL DEFAULT 'COGNITIVE',
  "status" "CatalogStatus" NOT NULL DEFAULT 'ACTIVE',
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CatalogTopic_pkey" PRIMARY KEY ("topicId")
);

CREATE UNIQUE INDEX "CatalogTopic_code_key" ON "CatalogTopic" ("code");

-- Seed initial cognitive topics idempotently.
INSERT INTO "CatalogTopic" ("code", "name", "description", "domainCode", "status", "displayOrder")
VALUES
  ('ANIMALS', 'Thế giới động vật', 'Nhận biết, phân loại và ghép cặp các loài động vật quen thuộc.', 'COGNITIVE', 'ACTIVE', 1),
  ('FRUITS_PLANTS', 'Trái cây & Thực vật', 'Đếm, tách gộp, so sánh số lượng với hoa quả gần gũi.', 'COGNITIVE', 'ACTIVE', 2),
  ('SHAPES_OBJECTS', 'Hình khối & Đồ vật', 'Nhận biết hình phẳng, hình khối và đo lường đồ vật quanh bé.', 'COGNITIVE', 'ACTIVE', 3),
  ('TIME_CALENDAR', 'Thời gian & Lịch trình', 'Xem giờ đúng và sắp xếp thứ tự các ngày, hoạt động trong tuần.', 'COGNITIVE', 'ACTIVE', 4),
  ('SPACE_POSITION', 'Định hướng không gian', 'Xác định vị trí trên/dưới, trước/sau, trái/phải theo vật chuẩn.', 'COGNITIVE', 'ACTIVE', 5)
ON CONFLICT ("code") DO NOTHING;
