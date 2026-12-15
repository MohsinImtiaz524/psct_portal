BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "Lifecycle" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SubjectKind" AS ENUM ('CORE', 'DOMAIN');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('PRACTICE', 'MOCK_ONLY');

-- CreateEnum
CREATE TYPE "Option" AS ENUM ('A', 'B', 'C', 'D');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('DRAFT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MockLifecycle" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EligibilityMode" AS ENUM ('ALL', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "DraftSetStatus" AS ENUM ('STAGING', 'READY', 'RETIRED');

-- CreateEnum
CREATE TYPE "AttemptKind" AS ENUM ('PRACTICE', 'MOCK');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('ACTIVE', 'SUBMITTED', 'EXPIRED', 'ABANDONED', 'INTEGRITY_ENDED');

-- CreateEnum
CREATE TYPE "PracticeMode" AS ENUM ('SEQUENTIAL', 'RANDOM', 'REVISION');

-- CreateEnum
CREATE TYPE "Outcome" AS ENUM ('CORRECT', 'INCORRECT', 'SKIPPED');

-- CreateEnum
CREATE TYPE "TokenPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- CreateEnum
CREATE TYPE "Dataset" AS ENUM ('PRACTICE_QUESTIONS', 'MOCK_PAPER', 'STUDENT_REPORT', 'COHORT_REPORT');

-- CreateEnum
CREATE TYPE "FileFormat" AS ENUM ('EXCEL', 'JSON');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PREVIEW', 'READY', 'COMMITTING', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ImportPolicy" AS ENUM ('REJECT', 'SKIP', 'VERSION_UPDATE', 'PARTIAL_VALID');

-- CreateEnum
CREATE TYPE "RowStatus" AS ENUM ('VALID', 'INVALID', 'DUPLICATE', 'PENDING', 'COMMITTED', 'SKIPPED', 'FAILED');

-- CreateEnum
CREATE TYPE "SignalType" AS ENUM ('HIDDEN', 'FULLSCREEN_EXIT', 'FOCUS_LOSS', 'PAGE_HIDE');

-- CreateEnum
CREATE TYPE "IncidentOutcome" AS ENUM ('RECORDED', 'DISMISSED', 'TERMINATED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMPTZ(3),
    "image" TEXT,
    "password_hash" TEXT,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "auth_version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "session_token" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "expires" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("identifier","token")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "purpose" "TokenPurpose" NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lifecycle" "Lifecycle" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "user_id" UUID NOT NULL,
    "university" TEXT NOT NULL,
    "programme_id" UUID NOT NULL,
    "semester" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "lifecycle" "Lifecycle" NOT NULL DEFAULT 'ACTIVE',
    "practice_enabled" BOOLEAN NOT NULL DEFAULT false,
    "config_revision" INTEGER NOT NULL DEFAULT 0,
    "next_sequence" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programme_subjects" (
    "programme_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "kind" "SubjectKind" NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "programme_subjects_pkey" PRIMARY KEY ("programme_id","subject_id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lifecycle" "Lifecycle" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "topic_id" UUID,
    "source_namespace" TEXT NOT NULL,
    "external_id" TEXT,
    "practice_sequence" INTEGER,
    "visibility" "Visibility" NOT NULL DEFAULT 'PRACTICE',
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "current_published_version_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_versions" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "stem" TEXT NOT NULL,
    "option_a" TEXT NOT NULL,
    "option_b" TEXT NOT NULL,
    "option_c" TEXT NOT NULL,
    "option_d" TEXT NOT NULL,
    "correct_option" "Option" NOT NULL,
    "explanation" TEXT NOT NULL,
    "rationale_a" TEXT,
    "rationale_b" TEXT,
    "rationale_c" TEXT,
    "rationale_d" TEXT,
    "difficulty" "Difficulty" NOT NULL,
    "cognitive_level" TEXT,
    "graduate_attribute" TEXT,
    "competency" TEXT,
    "source_label" TEXT NOT NULL,
    "code_language" TEXT,
    "code_text" TEXT,
    "content_hash" TEXT NOT NULL,
    "review_status" "ReviewStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "question_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_tests" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "lifecycle" "MockLifecycle" NOT NULL DEFAULT 'DRAFT',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "open_at" TIMESTAMPTZ(3),
    "close_at" TIMESTAMPTZ(3),
    "current_published_version_id" UUID,
    "score_release" BOOLEAN NOT NULL DEFAULT true,
    "answer_release" BOOLEAN NOT NULL DEFAULT false,
    "config_revision" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMPTZ(3),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_drafts" (
    "id" UUID NOT NULL,
    "mock_test_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT NOT NULL,
    "duration_seconds" INTEGER NOT NULL,
    "attempt_limit" INTEGER NOT NULL DEFAULT 1,
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT false,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT false,
    "eligibility_mode" "EligibilityMode" NOT NULL DEFAULT 'ALL',
    "blueprint_label" TEXT NOT NULL DEFAULT 'CUSTOM',
    "integrity_policy_version" TEXT NOT NULL,
    "integrity_policy" JSONB NOT NULL,
    "active_draft_set_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_draft_sets" (
    "id" UUID NOT NULL,
    "draft_id" UUID NOT NULL,
    "import_job_id" UUID,
    "status" "DraftSetStatus" NOT NULL DEFAULT 'STAGING',
    "expected_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_draft_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_draft_items" (
    "draft_set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "question_version_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,

    CONSTRAINT "mock_draft_items_pkey" PRIMARY KEY ("draft_set_id","position")
);

-- CreateTable
CREATE TABLE "mock_draft_programmes" (
    "draft_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,

    CONSTRAINT "mock_draft_programmes_pkey" PRIMARY KEY ("draft_id","programme_id")
);

-- CreateTable
CREATE TABLE "mock_test_versions" (
    "id" UUID NOT NULL,
    "mock_test_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT NOT NULL,
    "duration_seconds" INTEGER NOT NULL,
    "attempt_limit" INTEGER NOT NULL DEFAULT 1,
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT false,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT false,
    "eligibility_mode" "EligibilityMode" NOT NULL DEFAULT 'ALL',
    "blueprint_label" TEXT NOT NULL DEFAULT 'CUSTOM',
    "integrity_policy_version" TEXT NOT NULL,
    "integrity_policy" JSONB NOT NULL,
    "question_count" INTEGER NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_by" UUID NOT NULL,

    CONSTRAINT "mock_test_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_version_programmes" (
    "mock_version_id" UUID NOT NULL,
    "programme_id" UUID NOT NULL,

    CONSTRAINT "mock_version_programmes_pkey" PRIMARY KEY ("mock_version_id","programme_id")
);

-- CreateTable
CREATE TABLE "mock_version_questions" (
    "mock_version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "question_version_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,

    CONSTRAINT "mock_version_questions_pkey" PRIMARY KEY ("mock_version_id","position")
);

-- CreateTable
CREATE TABLE "mock_student_counters" (
    "student_id" UUID NOT NULL,
    "mock_test_id" UUID NOT NULL,
    "starts_count" INTEGER NOT NULL DEFAULT 0,
    "extra_attempts" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_student_counters_pkey" PRIMARY KEY ("student_id","mock_test_id")
);

-- CreateTable
CREATE TABLE "attempts" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "kind" "AttemptKind" NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'ACTIVE',
    "practice_subject_id" UUID,
    "topic_id" UUID,
    "mode" "PracticeMode",
    "mock_test_id" UUID,
    "mock_version_id" UUID,
    "programme_id_at_start" UUID NOT NULL,
    "university_at_start" TEXT NOT NULL,
    "semester_at_start" INTEGER NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3),
    "finalized_at" TIMESTAMPTZ(3),
    "answer_revision" INTEGER NOT NULL DEFAULT 0,
    "assigned_count" INTEGER NOT NULL,
    "policy_version" TEXT NOT NULL,
    "policy_snapshot" JSONB NOT NULL,
    "termination_reason" TEXT,
    "last_activity_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attempt_items" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "question_version_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "subject_id_at_start" UUID NOT NULL,
    "topic_id_at_start" UUID,
    "option_order" "Option"[] DEFAULT ARRAY['A', 'B', 'C', 'D']::"Option"[],
    "selected_option" "Option",
    "answer_updated_at" TIMESTAMPTZ(3),
    "flagged" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "attempt_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attempt_results" (
    "attempt_id" UUID NOT NULL,
    "correct_count" INTEGER NOT NULL,
    "incorrect_count" INTEGER NOT NULL,
    "skipped_count" INTEGER NOT NULL,
    "assigned_count" INTEGER NOT NULL,
    "finalized_at" TIMESTAMPTZ(3) NOT NULL,
    "reason" "AttemptStatus" NOT NULL,
    "duration_seconds" INTEGER NOT NULL,

    CONSTRAINT "attempt_results_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateTable
CREATE TABLE "attempt_item_results" (
    "attempt_item_id" UUID NOT NULL,
    "outcome" "Outcome" NOT NULL,
    "selected_option_snapshot" "Option",
    "awarded_marks" INTEGER NOT NULL,

    CONSTRAINT "attempt_item_results_pkey" PRIMARY KEY ("attempt_item_id")
);

-- CreateTable
CREATE TABLE "student_question_progress" (
    "student_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "covered" BOOLEAN NOT NULL DEFAULT false,
    "last_practice_attempt_id" UUID NOT NULL,
    "last_outcome" "Outcome" NOT NULL,
    "times_answered" INTEGER NOT NULL DEFAULT 0,
    "times_correct" INTEGER NOT NULL DEFAULT 0,
    "last_finalized_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "student_question_progress_pkey" PRIMARY KEY ("student_id","question_id")
);

-- CreateTable
CREATE TABLE "bookmarks" (
    "student_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("student_id","question_id")
);

-- CreateTable
CREATE TABLE "assessment_leases" (
    "attempt_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "generation" INTEGER NOT NULL DEFAULT 1,
    "owner_instance_id" TEXT NOT NULL,
    "session_binding_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "assessment_leases_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateTable
CREATE TABLE "integrity_events" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "lease_generation" INTEGER NOT NULL,
    "incident_id" TEXT NOT NULL,
    "signal_type" "SignalType" NOT NULL,
    "client_observed_at" TIMESTAMPTZ(3),
    "server_received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "IncidentOutcome" NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "integrity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "operation" TEXT NOT NULL,
    "scope_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "outcome_reference" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_jobs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "dataset" "Dataset" NOT NULL,
    "target_subject_id" UUID,
    "target_mock_draft_id" UUID,
    "target_revision" INTEGER,
    "file_format" "FileFormat" NOT NULL,
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "content_digest" TEXT NOT NULL,
    "policy" "ImportPolicy" NOT NULL DEFAULT 'REJECT',
    "status" "JobStatus" NOT NULL DEFAULT 'PREVIEW',
    "total_count" INTEGER NOT NULL DEFAULT 0,
    "valid_count" INTEGER NOT NULL DEFAULT 0,
    "invalid_count" INTEGER NOT NULL DEFAULT 0,
    "committed_count" INTEGER NOT NULL DEFAULT 0,
    "skipped_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3),
    "lease_owner" TEXT,
    "lease_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_rows" (
    "job_id" UUID NOT NULL,
    "row_no" INTEGER NOT NULL,
    "canonical_json" JSONB NOT NULL,
    "normalized_hash" TEXT NOT NULL,
    "state" "RowStatus" NOT NULL,
    "errors_json" JSONB NOT NULL DEFAULT '[]',
    "target_question_version_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_rows_pkey" PRIMARY KEY ("job_id","row_no")
);

-- CreateTable
CREATE TABLE "export_jobs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "dataset" "Dataset" NOT NULL,
    "file_format" "FileFormat" NOT NULL,
    "canonical_filters" JSONB NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'READY',
    "processed_count" INTEGER NOT NULL DEFAULT 0,
    "cursor" TEXT,
    "private_object_key" TEXT,
    "lease_owner" TEXT,
    "lease_until" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_provider_account_id_key" ON "accounts"("provider", "provider_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_token_key" ON "verification_tokens"("token");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_tokens_user_id_purpose_idx" ON "auth_tokens"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "auth_tokens_expires_at_idx" ON "auth_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_code_key" ON "programmes"("code");

-- CreateIndex
CREATE INDEX "student_profiles_programme_id_user_id_idx" ON "student_profiles"("programme_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_code_key" ON "subjects"("code");

-- CreateIndex
CREATE INDEX "programme_subjects_subject_id_idx" ON "programme_subjects"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "topics_subject_id_code_key" ON "topics"("subject_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "topics_id_subject_id_key" ON "topics"("id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "questions_current_published_version_id_key" ON "questions"("current_published_version_id");

-- CreateIndex
CREATE INDEX "questions_subject_id_status_visibility_id_idx" ON "questions"("subject_id", "status", "visibility", "id");

-- CreateIndex
CREATE INDEX "questions_topic_id_idx" ON "questions"("topic_id");

-- CreateIndex
CREATE INDEX "questions_created_by_idx" ON "questions"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "questions_source_namespace_external_id_key" ON "questions"("source_namespace", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "questions_subject_id_practice_sequence_key" ON "questions"("subject_id", "practice_sequence");

-- CreateIndex
CREATE UNIQUE INDEX "questions_id_subject_id_key" ON "questions"("id", "subject_id");

-- CreateIndex
CREATE INDEX "question_versions_created_by_idx" ON "question_versions"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "question_versions_question_id_version_no_key" ON "question_versions"("question_id", "version_no");

-- CreateIndex
CREATE UNIQUE INDEX "question_versions_id_question_id_key" ON "question_versions"("id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_tests_code_key" ON "mock_tests"("code");

-- CreateIndex
CREATE UNIQUE INDEX "mock_tests_current_published_version_id_key" ON "mock_tests"("current_published_version_id");

-- CreateIndex
CREATE INDEX "mock_tests_lifecycle_enabled_open_at_idx" ON "mock_tests"("lifecycle", "enabled", "open_at");

-- CreateIndex
CREATE INDEX "mock_tests_created_by_idx" ON "mock_tests"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "mock_drafts_mock_test_id_key" ON "mock_drafts"("mock_test_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_drafts_active_draft_set_id_key" ON "mock_drafts"("active_draft_set_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_draft_sets_import_job_id_key" ON "mock_draft_sets"("import_job_id");

-- CreateIndex
CREATE INDEX "mock_draft_sets_draft_id_status_idx" ON "mock_draft_sets"("draft_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "mock_draft_sets_id_draft_id_key" ON "mock_draft_sets"("id", "draft_id");

-- CreateIndex
CREATE INDEX "mock_draft_items_question_version_id_idx" ON "mock_draft_items"("question_version_id");

-- CreateIndex
CREATE INDEX "mock_draft_items_question_id_idx" ON "mock_draft_items"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_draft_items_draft_set_id_question_id_key" ON "mock_draft_items"("draft_set_id", "question_id");

-- CreateIndex
CREATE INDEX "mock_draft_programmes_programme_id_idx" ON "mock_draft_programmes"("programme_id");

-- CreateIndex
CREATE INDEX "mock_test_versions_published_by_idx" ON "mock_test_versions"("published_by");

-- CreateIndex
CREATE UNIQUE INDEX "mock_test_versions_mock_test_id_version_no_key" ON "mock_test_versions"("mock_test_id", "version_no");

-- CreateIndex
CREATE UNIQUE INDEX "mock_test_versions_id_mock_test_id_key" ON "mock_test_versions"("id", "mock_test_id");

-- CreateIndex
CREATE INDEX "mock_version_programmes_programme_id_idx" ON "mock_version_programmes"("programme_id");

-- CreateIndex
CREATE INDEX "mock_version_questions_question_version_id_idx" ON "mock_version_questions"("question_version_id");

-- CreateIndex
CREATE INDEX "mock_version_questions_question_id_idx" ON "mock_version_questions"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_version_questions_mock_version_id_question_id_key" ON "mock_version_questions"("mock_version_id", "question_id");

-- CreateIndex
CREATE INDEX "mock_student_counters_mock_test_id_idx" ON "mock_student_counters"("mock_test_id");

-- CreateIndex
CREATE INDEX "attempts_student_id_started_at_id_idx" ON "attempts"("student_id", "started_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "attempts_mock_test_id_status_started_at_id_idx" ON "attempts"("mock_test_id", "status", "started_at", "id");

-- CreateIndex
CREATE INDEX "attempts_mock_version_id_idx" ON "attempts"("mock_version_id");

-- CreateIndex
CREATE INDEX "attempts_practice_subject_id_idx" ON "attempts"("practice_subject_id");

-- CreateIndex
CREATE INDEX "attempts_topic_id_idx" ON "attempts"("topic_id");

-- CreateIndex
CREATE INDEX "attempts_programme_id_at_start_finalized_at_id_idx" ON "attempts"("programme_id_at_start", "finalized_at", "id");

-- CreateIndex
CREATE INDEX "attempts_finalized_at_id_idx" ON "attempts"("finalized_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "attempts_id_student_id_key" ON "attempts"("id", "student_id");

-- CreateIndex
CREATE INDEX "attempt_items_question_version_id_attempt_id_idx" ON "attempt_items"("question_version_id", "attempt_id");

-- CreateIndex
CREATE INDEX "attempt_items_question_id_idx" ON "attempt_items"("question_id");

-- CreateIndex
CREATE INDEX "attempt_items_subject_id_at_start_idx" ON "attempt_items"("subject_id_at_start");

-- CreateIndex
CREATE INDEX "attempt_items_topic_id_at_start_idx" ON "attempt_items"("topic_id_at_start");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_items_attempt_id_position_key" ON "attempt_items"("attempt_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_items_attempt_id_question_id_key" ON "attempt_items"("attempt_id", "question_id");

-- CreateIndex
CREATE INDEX "student_question_progress_student_id_subject_id_last_outcom_idx" ON "student_question_progress"("student_id", "subject_id", "last_outcome", "last_finalized_at", "question_id");

-- CreateIndex
CREATE INDEX "student_question_progress_question_id_idx" ON "student_question_progress"("question_id");

-- CreateIndex
CREATE INDEX "student_question_progress_subject_id_idx" ON "student_question_progress"("subject_id");

-- CreateIndex
CREATE INDEX "student_question_progress_last_practice_attempt_id_idx" ON "student_question_progress"("last_practice_attempt_id");

-- CreateIndex
CREATE INDEX "bookmarks_question_id_idx" ON "bookmarks"("question_id");

-- CreateIndex
CREATE INDEX "assessment_leases_student_id_idx" ON "assessment_leases"("student_id");

-- CreateIndex
CREATE INDEX "integrity_events_attempt_id_server_received_at_id_idx" ON "integrity_events"("attempt_id", "server_received_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "integrity_events_attempt_id_lease_generation_incident_id_key" ON "integrity_events"("attempt_id", "lease_generation", "incident_id");

-- CreateIndex
CREATE INDEX "idempotency_records_expires_at_idx" ON "idempotency_records"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_records_actor_id_operation_scope_id_idempotency_key" ON "idempotency_records"("actor_id", "operation", "scope_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "import_jobs_status_lease_until_id_idx" ON "import_jobs"("status", "lease_until", "id");

-- CreateIndex
CREATE INDEX "import_jobs_actor_id_created_at_id_idx" ON "import_jobs"("actor_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "import_jobs_target_subject_id_idx" ON "import_jobs"("target_subject_id");

-- CreateIndex
CREATE INDEX "import_jobs_target_mock_draft_id_idx" ON "import_jobs"("target_mock_draft_id");

-- CreateIndex
CREATE INDEX "import_rows_job_id_state_row_no_idx" ON "import_rows"("job_id", "state", "row_no");

-- CreateIndex
CREATE INDEX "import_rows_target_question_version_id_idx" ON "import_rows"("target_question_version_id");

-- CreateIndex
CREATE INDEX "export_jobs_status_lease_until_id_idx" ON "export_jobs"("status", "lease_until", "id");

-- CreateIndex
CREATE INDEX "export_jobs_actor_id_created_at_id_idx" ON "export_jobs"("actor_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "audit_logs_occurred_at_id_idx" ON "audit_logs"("occurred_at" DESC, "id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_occurred_at_idx" ON "audit_logs"("actor_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_occurred_at_idx" ON "audit_logs"("entity_type", "entity_id", "occurred_at");

-- CreateIndex
CREATE INDEX "app_settings_updated_by_idx" ON "app_settings"("updated_by");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "programme_subjects" ADD CONSTRAINT "programme_subjects_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "programme_subjects" ADD CONSTRAINT "programme_subjects_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_topic_subject_fk" FOREIGN KEY ("topic_id", "subject_id") REFERENCES "topics"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_current_version_parent_fk" FOREIGN KEY ("current_published_version_id", "id") REFERENCES "question_versions"("id", "question_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "question_versions" ADD CONSTRAINT "question_versions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "question_versions" ADD CONSTRAINT "question_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_tests" ADD CONSTRAINT "mock_tests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_tests" ADD CONSTRAINT "mock_tests_current_version_parent_fk" FOREIGN KEY ("current_published_version_id", "id") REFERENCES "mock_test_versions"("id", "mock_test_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_drafts" ADD CONSTRAINT "mock_drafts_mock_test_id_fkey" FOREIGN KEY ("mock_test_id") REFERENCES "mock_tests"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_drafts" ADD CONSTRAINT "mock_drafts_active_set_parent_fk" FOREIGN KEY ("active_draft_set_id", "id") REFERENCES "mock_draft_sets"("id", "draft_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_sets" ADD CONSTRAINT "mock_draft_sets_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "mock_drafts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_sets" ADD CONSTRAINT "mock_draft_sets_import_job_id_fkey" FOREIGN KEY ("import_job_id") REFERENCES "import_jobs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_items" ADD CONSTRAINT "mock_draft_items_draft_set_id_fkey" FOREIGN KEY ("draft_set_id") REFERENCES "mock_draft_sets"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_items" ADD CONSTRAINT "mock_draft_items_version_identity_fk" FOREIGN KEY ("question_version_id", "question_id") REFERENCES "question_versions"("id", "question_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_items" ADD CONSTRAINT "mock_draft_items_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_programmes" ADD CONSTRAINT "mock_draft_programmes_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "mock_drafts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_draft_programmes" ADD CONSTRAINT "mock_draft_programmes_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_test_versions" ADD CONSTRAINT "mock_test_versions_mock_test_id_fkey" FOREIGN KEY ("mock_test_id") REFERENCES "mock_tests"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_test_versions" ADD CONSTRAINT "mock_test_versions_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_version_programmes" ADD CONSTRAINT "mock_version_programmes_mock_version_id_fkey" FOREIGN KEY ("mock_version_id") REFERENCES "mock_test_versions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_version_programmes" ADD CONSTRAINT "mock_version_programmes_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_version_questions" ADD CONSTRAINT "mock_version_questions_mock_version_id_fkey" FOREIGN KEY ("mock_version_id") REFERENCES "mock_test_versions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_version_questions" ADD CONSTRAINT "mock_version_questions_identity_fk" FOREIGN KEY ("question_version_id", "question_id") REFERENCES "question_versions"("id", "question_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_version_questions" ADD CONSTRAINT "mock_version_questions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_student_counters" ADD CONSTRAINT "mock_student_counters_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mock_student_counters" ADD CONSTRAINT "mock_student_counters_mock_test_id_fkey" FOREIGN KEY ("mock_test_id") REFERENCES "mock_tests"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_practice_subject_id_fkey" FOREIGN KEY ("practice_subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_topic_subject_fk" FOREIGN KEY ("topic_id", "practice_subject_id") REFERENCES "topics"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_mock_test_id_fkey" FOREIGN KEY ("mock_test_id") REFERENCES "mock_tests"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_mock_version_parent_fk" FOREIGN KEY ("mock_version_id", "mock_test_id") REFERENCES "mock_test_versions"("id", "mock_test_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_programme_id_at_start_fkey" FOREIGN KEY ("programme_id_at_start") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_version_identity_fk" FOREIGN KEY ("question_version_id", "question_id") REFERENCES "question_versions"("id", "question_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_question_subject_fk" FOREIGN KEY ("question_id", "subject_id_at_start") REFERENCES "questions"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_subject_id_at_start_fkey" FOREIGN KEY ("subject_id_at_start") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_items" ADD CONSTRAINT "attempt_items_topic_subject_fk" FOREIGN KEY ("topic_id_at_start", "subject_id_at_start") REFERENCES "topics"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_results" ADD CONSTRAINT "attempt_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "attempt_item_results" ADD CONSTRAINT "attempt_item_results_attempt_item_id_fkey" FOREIGN KEY ("attempt_item_id") REFERENCES "attempt_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_question_progress" ADD CONSTRAINT "student_question_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_question_progress" ADD CONSTRAINT "progress_question_subject_fk" FOREIGN KEY ("question_id", "subject_id") REFERENCES "questions"("id", "subject_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_question_progress" ADD CONSTRAINT "student_question_progress_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "student_question_progress" ADD CONSTRAINT "progress_attempt_owner_fk" FOREIGN KEY ("last_practice_attempt_id", "student_id") REFERENCES "attempts"("id", "student_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "assessment_leases" ADD CONSTRAINT "leases_attempt_owner_fk" FOREIGN KEY ("attempt_id", "student_id") REFERENCES "attempts"("id", "student_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "assessment_leases" ADD CONSTRAINT "assessment_leases_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "integrity_events" ADD CONSTRAINT "integrity_events_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "idempotency_records" ADD CONSTRAINT "idempotency_records_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_target_subject_id_fkey" FOREIGN KEY ("target_subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_target_mock_draft_id_fkey" FOREIGN KEY ("target_mock_draft_id") REFERENCES "mock_drafts"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_rows" ADD CONSTRAINT "import_rows_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "import_jobs"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_rows" ADD CONSTRAINT "import_rows_target_question_version_id_fkey" FOREIGN KEY ("target_question_version_id") REFERENCES "question_versions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Hand-reviewed database invariants beyond Prisma Schema Language.
-- Keep these additions in future migrations; Prisma diff does not model triggers/CHECKs.
CREATE UNIQUE INDEX attempts_one_active_per_student ON attempts(student_id) WHERE status = 'ACTIVE';
CREATE INDEX attempts_expiry_due_idx ON attempts(expires_at, id) WHERE status = 'ACTIVE' AND kind = 'MOCK';
CREATE INDEX questions_sequential_eligible_idx ON questions(subject_id, practice_sequence, id)
  WHERE status = 'PUBLISHED' AND visibility = 'PRACTICE';

ALTER TABLE users ADD CONSTRAINT users_normalized_email CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 320),
  ADD CONSTRAINT users_auth_version_nonnegative CHECK (auth_version >= 0);
ALTER TABLE student_profiles ADD CONSTRAINT student_profiles_semester CHECK (semester BETWEEN 1 AND 20);
ALTER TABLE subjects ADD CONSTRAINT subjects_availability CHECK (lifecycle <> 'ARCHIVED' OR NOT practice_enabled),
  ADD CONSTRAINT subjects_revision_sequence CHECK (config_revision >= 0 AND next_sequence > 0),
  ADD CONSTRAINT subjects_archive_time CHECK ((lifecycle = 'ARCHIVED') = (archived_at IS NOT NULL));
ALTER TABLE programme_subjects ADD CONSTRAINT programme_subject_order CHECK (display_order >= 0);
ALTER TABLE questions ADD CONSTRAINT questions_sequence CHECK (practice_sequence IS NULL OR (practice_sequence > 0 AND visibility = 'PRACTICE')),
  ADD CONSTRAINT questions_published_pointer CHECK (status <> 'PUBLISHED' OR current_published_version_id IS NOT NULL);
ALTER TABLE question_versions ADD CONSTRAINT question_versions_number CHECK (version_no > 0),
  ADD CONSTRAINT question_versions_limits CHECK (length(stem) BETWEEN 1 AND 8000 AND length(explanation) BETWEEN 1 AND 8000
    AND length(option_a) BETWEEN 1 AND 2000 AND length(option_b) BETWEEN 1 AND 2000
    AND length(option_c) BETWEEN 1 AND 2000 AND length(option_d) BETWEEN 1 AND 2000),
  ADD CONSTRAINT question_versions_distinct_options CHECK (btrim(option_a) <> '' AND btrim(option_b) <> '' AND btrim(option_c) <> '' AND btrim(option_d) <> ''
    AND lower(btrim(option_a)) <> lower(btrim(option_b)) AND lower(btrim(option_a)) <> lower(btrim(option_c))
    AND lower(btrim(option_a)) <> lower(btrim(option_d)) AND lower(btrim(option_b)) <> lower(btrim(option_c))
    AND lower(btrim(option_b)) <> lower(btrim(option_d)) AND lower(btrim(option_c)) <> lower(btrim(option_d)));
ALTER TABLE mock_tests ADD CONSTRAINT mock_tests_enabled CHECK (NOT enabled OR (lifecycle = 'PUBLISHED' AND current_published_version_id IS NOT NULL)),
  ADD CONSTRAINT mock_tests_pointer CHECK (lifecycle <> 'PUBLISHED' OR current_published_version_id IS NOT NULL),
  ADD CONSTRAINT mock_tests_window CHECK (open_at IS NULL OR close_at IS NULL OR open_at < close_at),
  ADD CONSTRAINT mock_tests_revision CHECK (config_revision >= 0),
  ADD CONSTRAINT mock_tests_archive_time CHECK ((lifecycle = 'ARCHIVED') = (archived_at IS NOT NULL));
ALTER TABLE mock_drafts ADD CONSTRAINT mock_drafts_settings CHECK (duration_seconds > 0 AND attempt_limit > 0 AND revision >= 0),
  ADD CONSTRAINT mock_drafts_policy CHECK (jsonb_typeof(integrity_policy) = 'object' AND octet_length(integrity_policy::text) <= 16384);
ALTER TABLE mock_draft_sets ADD CONSTRAINT mock_draft_sets_count CHECK (expected_count > 0);
ALTER TABLE mock_test_versions ADD CONSTRAINT mock_versions_settings CHECK (version_no > 0 AND duration_seconds > 0 AND attempt_limit > 0 AND question_count > 0),
  ADD CONSTRAINT mock_versions_policy CHECK (jsonb_typeof(integrity_policy) = 'object' AND octet_length(integrity_policy::text) <= 16384);
ALTER TABLE mock_draft_items ADD CONSTRAINT mock_draft_items_position CHECK (position > 0);
ALTER TABLE mock_version_questions ADD CONSTRAINT mock_version_questions_position CHECK (position > 0);
ALTER TABLE mock_student_counters ADD CONSTRAINT mock_student_counters_nonnegative CHECK (starts_count >= 0 AND extra_attempts >= 0);
ALTER TABLE attempts ADD CONSTRAINT attempts_kind CHECK (
  (kind = 'PRACTICE' AND practice_subject_id IS NOT NULL AND mode IS NOT NULL AND mock_test_id IS NULL AND mock_version_id IS NULL AND expires_at IS NULL AND assigned_count BETWEEN 1 AND 10 AND status <> 'EXPIRED')
  OR (kind = 'MOCK' AND practice_subject_id IS NULL AND topic_id IS NULL AND mode IS NULL AND mock_test_id IS NOT NULL AND mock_version_id IS NOT NULL AND expires_at IS NOT NULL AND expires_at > started_at AND status <> 'ABANDONED')),
  ADD CONSTRAINT attempts_counts CHECK (assigned_count > 0 AND answer_revision >= 0 AND semester_at_start BETWEEN 1 AND 20),
  ADD CONSTRAINT attempts_final_time CHECK ((status = 'ACTIVE' AND finalized_at IS NULL) OR (status <> 'ACTIVE' AND finalized_at IS NOT NULL AND finalized_at >= started_at)),
  ADD CONSTRAINT attempts_policy CHECK (jsonb_typeof(policy_snapshot) = 'object' AND octet_length(policy_snapshot::text) <= 16384);
ALTER TABLE attempt_items ADD CONSTRAINT attempt_items_position CHECK (position > 0),
  ADD CONSTRAINT attempt_items_option_permutation CHECK (cardinality(option_order) = 4 AND option_order @> ARRAY['A','B','C','D']::"Option"[]);
ALTER TABLE attempt_results ADD CONSTRAINT attempt_results_counts CHECK (correct_count >= 0 AND incorrect_count >= 0 AND skipped_count >= 0 AND assigned_count > 0
  AND correct_count + incorrect_count + skipped_count = assigned_count AND duration_seconds >= 0 AND reason IN ('SUBMITTED','EXPIRED','INTEGRITY_ENDED'));
ALTER TABLE attempt_item_results ADD CONSTRAINT attempt_item_results_marks CHECK (
  (outcome = 'CORRECT' AND awarded_marks = 1 AND selected_option_snapshot IS NOT NULL) OR
  (outcome = 'INCORRECT' AND awarded_marks = 0 AND selected_option_snapshot IS NOT NULL) OR
  (outcome = 'SKIPPED' AND awarded_marks = 0 AND selected_option_snapshot IS NULL));
ALTER TABLE student_question_progress ADD CONSTRAINT progress_counts CHECK (times_answered >= 0 AND times_correct >= 0 AND times_correct <= times_answered);
ALTER TABLE assessment_leases ADD CONSTRAINT leases_generation CHECK (generation > 0),
  ADD CONSTRAINT leases_hash CHECK (length(token_hash) = 64 AND token_hash ~ '^[0-9a-f]+$');
ALTER TABLE integrity_events ADD CONSTRAINT integrity_events_limits CHECK (lease_generation > 0 AND length(incident_id) BETWEEN 1 AND 128
  AND jsonb_typeof(metadata) = 'object' AND octet_length(metadata::text) <= 4096);
ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_hash CHECK (length(token_hash) = 64 AND token_hash ~ '^[0-9a-f]+$'),
  ADD CONSTRAINT auth_tokens_expiry CHECK (expires_at > created_at AND (consumed_at IS NULL OR consumed_at >= created_at));
ALTER TABLE idempotency_records ADD CONSTRAINT idempotency_limits CHECK (length(idempotency_key) BETWEEN 1 AND 128 AND length(request_hash) = 64 AND expires_at > created_at);
ALTER TABLE import_jobs ADD CONSTRAINT import_jobs_target CHECK (
  (dataset = 'PRACTICE_QUESTIONS' AND target_subject_id IS NOT NULL AND target_mock_draft_id IS NULL) OR
  (dataset = 'MOCK_PAPER' AND target_subject_id IS NULL AND target_mock_draft_id IS NOT NULL AND policy = 'REJECT')),
  ADD CONSTRAINT import_jobs_counts CHECK (schema_version > 0 AND coalesce(target_revision,0) >= 0 AND total_count >= 0 AND valid_count >= 0 AND invalid_count >= 0
    AND committed_count >= 0 AND skipped_count >= 0 AND failed_count >= 0 AND valid_count + invalid_count <= total_count
    AND committed_count + skipped_count + failed_count <= total_count),
  ADD CONSTRAINT import_jobs_lease CHECK ((lease_owner IS NULL) = (lease_until IS NULL));
ALTER TABLE import_rows ADD CONSTRAINT import_rows_limits CHECK (row_no > 0 AND jsonb_typeof(canonical_json) = 'object' AND octet_length(canonical_json::text) <= 65536
  AND jsonb_typeof(errors_json) = 'array' AND octet_length(errors_json::text) <= 16384);
ALTER TABLE export_jobs ADD CONSTRAINT export_jobs_limits CHECK (processed_count >= 0 AND jsonb_typeof(canonical_filters) = 'object' AND octet_length(canonical_filters::text) <= 16384),
  ADD CONSTRAINT export_jobs_lease CHECK ((lease_owner IS NULL) = (lease_until IS NULL));
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_metadata CHECK (jsonb_typeof(metadata) = 'object' AND octet_length(metadata::text) <= 16384);
ALTER TABLE app_settings ADD CONSTRAINT settings_revision CHECK (revision >= 0 AND octet_length(value::text) <= 16384);

-- Stable public codes are identities; lifecycle operations change names/availability.
CREATE FUNCTION protect_stable_code() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF NEW.code IS DISTINCT FROM OLD.code THEN RAISE EXCEPTION 'stable code cannot change' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER subjects_stable_code BEFORE UPDATE ON subjects FOR EACH ROW EXECUTE FUNCTION protect_stable_code();
CREATE TRIGGER programmes_stable_code BEFORE UPDATE ON programmes FOR EACH ROW EXECUTE FUNCTION protect_stable_code();
CREATE TRIGGER mocks_stable_code BEFORE UPDATE ON mock_tests FOR EACH ROW EXECUTE FUNCTION protect_stable_code();

CREATE FUNCTION reject_history_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN RAISE EXCEPTION 'immutable history cannot change' USING ERRCODE = '23514'; END; $$;
CREATE TRIGGER mock_versions_immutable BEFORE UPDATE OR DELETE ON mock_test_versions FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();
CREATE TRIGGER results_immutable BEFORE UPDATE OR DELETE ON attempt_results FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();
CREATE TRIGGER item_results_immutable BEFORE UPDATE OR DELETE ON attempt_item_results FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();
CREATE TRIGGER integrity_events_append_only BEFORE UPDATE OR DELETE ON integrity_events FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();

CREATE FUNCTION protect_question_version() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF OLD.review_status = 'APPROVED' OR
    EXISTS (SELECT 1 FROM questions WHERE current_published_version_id = OLD.id) OR
    EXISTS (SELECT 1 FROM mock_version_questions WHERE question_version_id = OLD.id) OR
    EXISTS (SELECT 1 FROM attempt_items WHERE question_version_id = OLD.id) THEN
    RAISE EXCEPTION 'referenced or approved question version cannot change' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER question_versions_immutable BEFORE UPDATE OR DELETE ON question_versions FOR EACH ROW EXECUTE FUNCTION protect_question_version();

-- Do not permit published-paper membership changes after pointer publication or use.
CREATE FUNCTION protect_paper_membership() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE version_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN version_id := NEW.mock_version_id; ELSE version_id := OLD.mock_version_id; END IF;
  PERFORM 1 FROM mock_test_versions WHERE id = version_id FOR UPDATE;
  IF TG_OP <> 'INSERT' OR EXISTS (SELECT 1 FROM mock_tests WHERE current_published_version_id = version_id)
     OR EXISTS (SELECT 1 FROM attempts WHERE mock_version_id = version_id) THEN
    RAISE EXCEPTION 'published paper membership cannot change' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER mock_questions_immutable BEFORE INSERT OR UPDATE OR DELETE ON mock_version_questions FOR EACH ROW EXECUTE FUNCTION protect_paper_membership();
CREATE TRIGGER mock_programmes_immutable BEFORE INSERT OR UPDATE OR DELETE ON mock_version_programmes FOR EACH ROW EXECUTE FUNCTION protect_paper_membership();

CREATE FUNCTION protect_attempt() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
  IF OLD.status <> 'ACTIVE' THEN RAISE EXCEPTION 'terminal attempt cannot change' USING ERRCODE = '23514'; END IF;
  IF ROW(NEW.id,NEW.student_id,NEW.kind,NEW.practice_subject_id,NEW.topic_id,NEW.mode,NEW.mock_test_id,NEW.mock_version_id,
     NEW.programme_id_at_start,NEW.university_at_start,NEW.semester_at_start,NEW.started_at,NEW.expires_at,NEW.assigned_count,NEW.policy_version,NEW.policy_snapshot)
     IS DISTINCT FROM ROW(OLD.id,OLD.student_id,OLD.kind,OLD.practice_subject_id,OLD.topic_id,OLD.mode,OLD.mock_test_id,OLD.mock_version_id,
     OLD.programme_id_at_start,OLD.university_at_start,OLD.semester_at_start,OLD.started_at,OLD.expires_at,OLD.assigned_count,OLD.policy_version,OLD.policy_snapshot)
  THEN RAISE EXCEPTION 'attempt assignment and rules cannot change' USING ERRCODE = '23514'; END IF;
  IF NEW.answer_revision < OLD.answer_revision THEN RAISE EXCEPTION 'answer revision cannot decrease' USING ERRCODE = '23514'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER attempts_frozen_rules BEFORE UPDATE ON attempts FOR EACH ROW EXECUTE FUNCTION protect_attempt();
CREATE TRIGGER attempts_no_delete BEFORE DELETE ON attempts FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();

CREATE FUNCTION protect_attempt_item() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE a attempts%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'assignment cannot be deleted' USING ERRCODE = '23514'; END IF;
  SELECT * INTO a FROM attempts WHERE id = NEW.attempt_id FOR UPDATE;
  IF a.status <> 'ACTIVE' OR (TG_OP = 'UPDATE' AND a.expires_at IS NOT NULL AND clock_timestamp() >= a.expires_at) THEN
    RAISE EXCEPTION 'attempt is final or expired' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND ROW(NEW.id,NEW.attempt_id,NEW.position,NEW.question_version_id,NEW.question_id,NEW.subject_id_at_start,NEW.topic_id_at_start,NEW.option_order)
     IS DISTINCT FROM ROW(OLD.id,OLD.attempt_id,OLD.position,OLD.question_version_id,OLD.question_id,OLD.subject_id_at_start,OLD.topic_id_at_start,OLD.option_order)
  THEN RAISE EXCEPTION 'assignment cannot change' USING ERRCODE = '23514'; END IF;
  IF NEW.position > a.assigned_count OR (a.kind = 'PRACTICE' AND NEW.subject_id_at_start <> a.practice_subject_id) THEN
    RAISE EXCEPTION 'assignment outside attempt' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM question_versions WHERE id=NEW.question_version_id AND review_status='APPROVED') THEN
    RAISE EXCEPTION 'assignment requires approved version' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER attempt_items_guard BEFORE INSERT OR UPDATE OR DELETE ON attempt_items FOR EACH ROW EXECUTE FUNCTION protect_attempt_item();

-- Deferred checks permit atomic assign/start and finalization in a single transaction.
CREATE FUNCTION verify_attempt_consistency() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE a attempts%ROWTYPE; result_row attempt_results%ROWTYPE; item_count integer;
BEGIN
  SELECT * INTO a FROM attempts WHERE id=NEW.id;
  SELECT count(*) INTO item_count FROM attempt_items WHERE attempt_id=a.id;
  IF item_count <> a.assigned_count THEN RAISE EXCEPTION 'assigned count mismatch' USING ERRCODE='23514'; END IF;
  SELECT * INTO result_row FROM attempt_results WHERE attempt_id=a.id;
  IF a.status IN ('ACTIVE','ABANDONED') THEN
    IF FOUND THEN RAISE EXCEPTION 'active or abandoned attempt cannot have result' USING ERRCODE='23514'; END IF;
  ELSE
    IF NOT FOUND OR result_row.reason <> a.status OR result_row.assigned_count <> a.assigned_count OR result_row.finalized_at <> a.finalized_at THEN
      RAISE EXCEPTION 'final attempt requires matching result' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER attempts_consistent AFTER INSERT OR UPDATE ON attempts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_attempt_consistency();

CREATE FUNCTION verify_result_consistency() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE a attempts%ROWTYPE; c integer; i integer; s integer;
BEGIN
 SELECT * INTO a FROM attempts WHERE id=NEW.attempt_id;
 IF a.status <> NEW.reason OR a.assigned_count <> NEW.assigned_count OR a.finalized_at <> NEW.finalized_at THEN
   RAISE EXCEPTION 'result does not match final attempt' USING ERRCODE='23514'; END IF;
 SELECT count(*) FILTER (WHERE r.outcome='CORRECT'), count(*) FILTER (WHERE r.outcome='INCORRECT'), count(*) FILTER (WHERE r.outcome='SKIPPED')
 INTO c,i,s FROM attempt_items item JOIN attempt_item_results r ON r.attempt_item_id=item.id WHERE item.attempt_id=a.id;
 IF ROW(c,i,s) IS DISTINCT FROM ROW(NEW.correct_count,NEW.incorrect_count,NEW.skipped_count) THEN
   RAISE EXCEPTION 'result does not match item outcomes' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER results_consistent AFTER INSERT ON attempt_results DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_result_consistency();

CREATE FUNCTION verify_item_result() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE selected "Option"; correct "Option"; attempt_status "AttemptStatus";
BEGIN
 SELECT item.selected_option, version.correct_option, a.status INTO selected,correct,attempt_status
 FROM attempt_items item JOIN question_versions version ON version.id=item.question_version_id JOIN attempts a ON a.id=item.attempt_id
 WHERE item.id=NEW.attempt_item_id;
 IF attempt_status NOT IN ('SUBMITTED','EXPIRED','INTEGRITY_ENDED') OR selected IS DISTINCT FROM NEW.selected_option_snapshot OR
   NEW.outcome::text <> (CASE WHEN selected IS NULL THEN 'SKIPPED' WHEN selected=correct THEN 'CORRECT' ELSE 'INCORRECT' END) THEN
   RAISE EXCEPTION 'item result does not match accepted answer' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER item_results_consistent AFTER INSERT ON attempt_item_results DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_item_result();

-- Publication pointers cannot activate incomplete/unapproved content.
CREATE FUNCTION verify_question_publication() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
 IF NEW.current_published_version_id IS NOT NULL AND (NEW.current_published_version_id IS DISTINCT FROM OLD.current_published_version_id OR NEW.status='PUBLISHED') THEN
   IF NOT EXISTS (SELECT 1 FROM question_versions v WHERE v.id=NEW.current_published_version_id AND v.question_id=NEW.id AND v.review_status='APPROVED') THEN
     RAISE EXCEPTION 'publication requires approved version' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER question_publication_valid BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION verify_question_publication();

CREATE FUNCTION verify_mock_paper() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE v mock_test_versions%ROWTYPE; item_count integer;
BEGIN
 SELECT * INTO v FROM mock_test_versions WHERE id=NEW.id;
 SELECT count(*) INTO item_count FROM mock_version_questions WHERE mock_version_id=v.id;
 IF item_count <> v.question_count OR EXISTS (
   SELECT 1 FROM mock_version_questions item JOIN question_versions q ON q.id=item.question_version_id
   WHERE item.mock_version_id=v.id AND q.review_status <> 'APPROVED'
 ) THEN RAISE EXCEPTION 'published mock requires complete approved paper' USING ERRCODE='23514'; END IF;
 IF v.eligibility_mode='RESTRICTED' AND NOT EXISTS (SELECT 1 FROM mock_version_programmes WHERE mock_version_id=v.id) THEN
   RAISE EXCEPTION 'restricted mock requires programme mapping' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER mock_paper_complete AFTER INSERT ON mock_test_versions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_mock_paper();

CREATE FUNCTION verify_active_draft_set() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE expected integer; actual integer; set_state "DraftSetStatus";
BEGIN
 IF NEW.active_draft_set_id IS NOT NULL AND NEW.active_draft_set_id IS DISTINCT FROM OLD.active_draft_set_id THEN
   SELECT expected_count,status INTO expected,set_state FROM mock_draft_sets WHERE id=NEW.active_draft_set_id AND draft_id=NEW.id FOR UPDATE;
   SELECT count(*) INTO actual FROM mock_draft_items WHERE draft_set_id=NEW.active_draft_set_id;
   IF set_state IS DISTINCT FROM 'READY' OR expected IS DISTINCT FROM actual THEN
     RAISE EXCEPTION 'draft activation requires complete ready set' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER mock_draft_activation BEFORE UPDATE ON mock_drafts FOR EACH ROW EXECUTE FUNCTION verify_active_draft_set();

-- A complete draft set is replaced as a unit; editing it creates a new staging set.
CREATE FUNCTION protect_draft_set_membership() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE set_id uuid; state "DraftSetStatus";
BEGIN
 IF TG_OP='INSERT' THEN set_id:=NEW.draft_set_id; ELSE set_id:=OLD.draft_set_id; END IF;
 SELECT status INTO state FROM mock_draft_sets WHERE id=set_id FOR UPDATE;
 IF state <> 'STAGING' OR (TG_OP='UPDATE' AND NEW.draft_set_id <> OLD.draft_set_id) THEN
   RAISE EXCEPTION 'ready draft set membership is immutable' USING ERRCODE='23514'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER mock_draft_items_guard BEFORE INSERT OR UPDATE OR DELETE ON mock_draft_items FOR EACH ROW EXECUTE FUNCTION protect_draft_set_membership();

COMMIT;
