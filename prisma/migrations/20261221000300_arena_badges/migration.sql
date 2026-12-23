-- CreateEnum
CREATE TYPE "ArenaBadgeCode" AS ENUM (
  'FIRST_FLAME',
  'SHARP_MIND',
  'UNSTOPPABLE',
  'CONCEPT_MASTER',
  'SUBJECT_SCHOLAR',
  'EXAM_CONQUEROR',
  'COMEBACK_HERO',
  'PHOENIX'
);

-- CreateTable
CREATE TABLE "arena_badge_awards" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "badge_code" "ArenaBadgeCode" NOT NULL,
  "awarded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "arena_badge_awards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "arena_badge_awards_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- CreateIndex
CREATE UNIQUE INDEX "arena_badge_awards_student_id_badge_code_key" ON "arena_badge_awards"("student_id", "badge_code");
CREATE INDEX "arena_badge_awards_student_id_awarded_at_idx" ON "arena_badge_awards"("student_id", "awarded_at" DESC);
