CREATE TABLE "student_practice_days" (
  "student_id" UUID NOT NULL,
  "activity_date" DATE NOT NULL,
  "qualifying_attempt_count" INTEGER NOT NULL,
  "answered_question_count" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_practice_days_pkey" PRIMARY KEY ("student_id", "activity_date"),
  CONSTRAINT "student_practice_days_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "student_practice_days_counts_check" CHECK (
    "qualifying_attempt_count" > 0 AND
    "answered_question_count" >= 5 * "qualifying_attempt_count"
  )
);
-- Backfill eligible historical practice days from immutable finalized results.
INSERT INTO "student_practice_days" (
  "student_id", "activity_date", "qualifying_attempt_count", "answered_question_count"
)
SELECT a."student_id",
  (r."finalized_at" AT TIME ZONE 'Asia/Karachi')::date,
  COUNT(*)::integer,
  SUM(r."correct_count" + r."incorrect_count")::integer
FROM "attempts" a
INNER JOIN "attempt_results" r ON r."attempt_id" = a."id"
WHERE a."kind" = 'PRACTICE'
  AND a."status" IN ('SUBMITTED', 'INTEGRITY_ENDED')
  AND r."correct_count" + r."incorrect_count" >= 5
GROUP BY a."student_id", (r."finalized_at" AT TIME ZONE 'Asia/Karachi')::date;
