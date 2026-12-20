-- Supports topic-scoped random practice's sequence pivot without scanning the
-- rest of a subject's published practice questions.
CREATE INDEX questions_topic_practice_sequence_idx
  ON questions(subject_id, topic_id, practice_sequence, id)
  WHERE status = 'PUBLISHED' AND visibility = 'PRACTICE';
