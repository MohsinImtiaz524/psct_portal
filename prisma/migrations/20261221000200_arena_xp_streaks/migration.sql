-- CreateEnum
CREATE TYPE "ArenaXpEventType" AS ENUM (
  'FIRST_ATTEMPT_CORRECT',
  'MISTAKE_FIXED',
  'TOPIC_SET_COMPLETED',
  'TOPIC_MASTERED',
  'MOCK_COMPLETED',
  'STREAK_7_DAY',
  'DAILY_QUEST_NEW',
  'DAILY_QUEST_FIX',
  'DAILY_QUEST_TOPIC',
  'DAILY_QUEST_ALL'
);

-- CreateTable
CREATE TABLE "arena_student_states" (
  "student_id" UUID NOT NULL,
  "total_xp" INTEGER NOT NULL DEFAULT 0,
  "current_streak" INTEGER NOT NULL DEFAULT 0,
  "best_streak" INTEGER NOT NULL DEFAULT 0,
  "shields" INTEGER NOT NULL DEFAULT 0,
  "last_counted_date" VARCHAR(10),
  "last_evaluated_date" VARCHAR(10),
  "rest_day_of_week" INTEGER,
  "pending_rest_day_of_week" INTEGER,
  "pending_rest_effective_week" VARCHAR(10),
  "spark_name" VARCHAR(24),
  "spark_color" VARCHAR(16),
  "exam_date" VARCHAR(10),
  "welcome_completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "arena_student_states_pkey" PRIMARY KEY ("student_id"),
  CONSTRAINT "arena_student_states_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- CreateTable
CREATE TABLE "arena_xp_awards" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "event_type" "ArenaXpEventType" NOT NULL,
  "xp" INTEGER NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "activity_date" VARCHAR(10) NOT NULL,
  "question_id" UUID,
  "topic_id" UUID,
  "attempt_id" UUID,
  "awarded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "arena_xp_awards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "arena_xp_awards_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- CreateTable
CREATE TABLE "arena_daily_progress" (
  "student_id" UUID NOT NULL,
  "activity_date" VARCHAR(10) NOT NULL,
  "answered_count" INTEGER NOT NULL DEFAULT 0,
  "new_answered_count" INTEGER NOT NULL DEFAULT 0,
  "correct_count" INTEGER NOT NULL DEFAULT 0,
  "mistakes_fixed_count" INTEGER NOT NULL DEFAULT 0,
  "topic_set_completed" BOOLEAN NOT NULL DEFAULT false,
  "use_fallback_new_quest" BOOLEAN NOT NULL DEFAULT false,
  "use_fallback_fix_quest" BOOLEAN NOT NULL DEFAULT false,
  "streak_counted" BOOLEAN NOT NULL DEFAULT false,
  "quest_new_awarded_at" TIMESTAMPTZ(3),
  "quest_fix_awarded_at" TIMESTAMPTZ(3),
  "quest_topic_awarded_at" TIMESTAMPTZ(3),
  "quest_all_awarded_at" TIMESTAMPTZ(3),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "arena_daily_progress_pkey" PRIMARY KEY ("student_id", "activity_date"),
  CONSTRAINT "arena_daily_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- CreateIndex
CREATE UNIQUE INDEX "arena_xp_awards_student_id_idempotency_key_key" ON "arena_xp_awards"("student_id", "idempotency_key");
CREATE INDEX "arena_xp_awards_student_id_activity_date_idx" ON "arena_xp_awards"("student_id", "activity_date");
CREATE INDEX "arena_xp_awards_student_id_awarded_at_idx" ON "arena_xp_awards"("student_id", "awarded_at" DESC);
