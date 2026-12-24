CREATE TABLE "student_profile_drafts" (
  "user_id" UUID NOT NULL,
  "university_id" UUID,
  "programme_id" UUID,
  "semester" INTEGER,
  "last_prompted_field" TEXT,
  "last_shown_at" TIMESTAMPTZ(3),
  "skipped_until" TIMESTAMPTZ(3),
  "skip_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_profile_drafts_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "student_profile_drafts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_profile_drafts_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "student_profile_drafts_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_profile_drafts_university_id_idx" ON "student_profile_drafts"("university_id");
CREATE INDEX "student_profile_drafts_programme_id_idx" ON "student_profile_drafts"("programme_id");
ALTER TABLE "attempts" ALTER COLUMN "programme_id_at_start" DROP NOT NULL;
ALTER TABLE "attempts" ALTER COLUMN "university_at_start" DROP NOT NULL;
ALTER TABLE "attempts" ALTER COLUMN "semester_at_start" DROP NOT NULL;
