CREATE INDEX question_versions_content_hash_question_id_idx
  ON question_versions(content_hash, question_id);
