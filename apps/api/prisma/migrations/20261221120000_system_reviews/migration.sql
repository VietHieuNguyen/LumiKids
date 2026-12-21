CREATE TABLE "SystemReview" (
    "userId" UUID PRIMARY KEY REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    "role" "RoleCode" NOT NULL CHECK ("role" IN ('ROLE_TEACHER', 'ROLE_GUARDIAN')),
    "rating" SMALLINT NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
    "comment" VARCHAR(1000) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL
);

CREATE INDEX "SystemReview_updatedAt_userId_idx" ON "SystemReview"("updatedAt", "userId");
