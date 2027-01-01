BEGIN;

CREATE TABLE "practice_exercises" (
  "id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "topic_id" UUID,
  "number" INTEGER NOT NULL,
  "question_ids" UUID[] NOT NULL,
  CONSTRAINT "practice_exercises_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "practice_exercises_number_check" CHECK ("number" > 0),
  CONSTRAINT "practice_exercises_ten_questions_check"
    CHECK (cardinality("question_ids") = 10 AND array_position("question_ids", NULL) IS NULL),
  CONSTRAINT "practice_exercises_subject_id_fkey" FOREIGN KEY ("subject_id")
    REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "practice_exercises_topic_subject_fk" FOREIGN KEY ("topic_id", "subject_id")
    REFERENCES "topics"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "practice_exercises_topic_number_key"
  ON "practice_exercises" ("subject_id", "topic_id", "number");

CREATE UNIQUE INDEX "practice_exercises_subject_number_key"
  ON "practice_exercises" ("subject_id", "number") WHERE "topic_id" IS NULL;

WITH eligible AS (
  SELECT q.id, q.subject_id, q.topic_id, q.practice_sequence
  FROM questions q
  JOIN subjects s ON s.id = q.subject_id AND s.lifecycle = 'ACTIVE'
  JOIN question_versions v ON v.id = q.current_published_version_id AND v.review_status = 'APPROVED'
  LEFT JOIN topics t ON t.id = q.topic_id
  WHERE q.status = 'PUBLISHED' AND q.visibility = 'PRACTICE'
    AND (q.topic_id IS NULL OR t.lifecycle = 'ACTIVE')
), scoped AS (
  SELECT id, subject_id, NULL::uuid AS topic_id, practice_sequence FROM eligible
  UNION ALL
  SELECT id, subject_id, topic_id, practice_sequence FROM eligible WHERE topic_id IS NOT NULL
), numbered AS (
  SELECT id, subject_id, topic_id, row_number() OVER (
    PARTITION BY subject_id, topic_id ORDER BY practice_sequence ASC NULLS LAST, id
  ) AS position
  FROM scoped
)
INSERT INTO practice_exercises (id, subject_id, topic_id, number, question_ids)
SELECT gen_random_uuid(), subject_id, topic_id, ((position - 1) / 10 + 1)::int,
  array_agg(id ORDER BY position)
FROM numbered
GROUP BY subject_id, topic_id, (position - 1) / 10
HAVING count(*) = 10;

CREATE TRIGGER "practice_exercises_immutable"
  BEFORE UPDATE OR DELETE ON "practice_exercises"
  FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();

ALTER TABLE "attempts" ADD COLUMN "practice_exercise_id" UUID;
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_practice_exercise_id_fkey"
  FOREIGN KEY ("practice_exercise_id") REFERENCES "practice_exercises"("id")
  ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_practice_exercise_check"
  CHECK ("practice_exercise_id" IS NULL OR ("kind" = 'PRACTICE' AND "assigned_count" = 10));

CREATE INDEX "attempts_exercise_student_finalized_idx"
  ON "attempts" ("practice_exercise_id", "student_id", "finalized_at" DESC, "id" DESC);

COMMIT;
