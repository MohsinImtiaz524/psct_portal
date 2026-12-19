BEGIN;

CREATE TYPE "AiProviderKeySource" AS ENUM ('PLATFORM', 'STUDENT');
CREATE TYPE "AiTrialReservationStatus" AS ENUM ('RESERVED', 'COMPLETED', 'RELEASED');

CREATE TABLE "ai_provider_keys" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "owner_id" UUID, "source" "AiProviderKeySource" NOT NULL,
  "label" TEXT NOT NULL, "encrypted_key" TEXT NOT NULL, "key_digest" CHAR(64) NOT NULL, "key_version" INTEGER NOT NULL DEFAULT 1,
  "key_suffix" VARCHAR(8) NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "verified_at" TIMESTAMPTZ(3) NOT NULL,
  "last_used_at" TIMESTAMPTZ(3), "cooldown_until" TIMESTAMPTZ(3), "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_provider_keys_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_provider_keys_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ai_provider_keys_source_owner_check" CHECK (("source" = 'PLATFORM' AND "owner_id" IS NULL) OR ("source" = 'STUDENT' AND "owner_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "ai_provider_keys_key_digest_key" ON "ai_provider_keys"("key_digest");
CREATE INDEX "ai_provider_keys_source_enabled_cooldown_until_created_at_idx" ON "ai_provider_keys"("source", "enabled", "cooldown_until", "created_at");
CREATE INDEX "ai_provider_keys_owner_id_source_idx" ON "ai_provider_keys"("owner_id", "source");
CREATE UNIQUE INDEX "ai_provider_keys_one_active_student_key" ON "ai_provider_keys"("owner_id") WHERE "source" = 'STUDENT' AND "enabled" = true;

CREATE TABLE "ai_conversations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "student_id" UUID NOT NULL, "title" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_conversations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ai_conversations_student_id_updated_at_id_idx" ON "ai_conversations"("student_id", "updated_at" DESC, "id");
CREATE UNIQUE INDEX "ai_conversations_student_id_key" ON "ai_conversations"("student_id");

CREATE TABLE "ai_messages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "conversation_id" UUID NOT NULL, "role" VARCHAR(12) NOT NULL,
  "content" TEXT NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ai_messages_role_check" CHECK ("role" IN ('user','assistant')),
  CONSTRAINT "ai_messages_content_size_check" CHECK (octet_length("content") <= 20000)
);
CREATE INDEX "ai_messages_conversation_id_created_at_id_idx" ON "ai_messages"("conversation_id", "created_at", "id");

CREATE TABLE "ai_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "provider_key_id" UUID, "assistant_message_id" UUID,
  "model" VARCHAR(120) NOT NULL, "prompt_tokens" INTEGER NOT NULL DEFAULT 0, "completion_tokens" INTEGER NOT NULL DEFAULT 0,
  "outcome" VARCHAR(24) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_requests_provider_key_id_fkey" FOREIGN KEY ("provider_key_id") REFERENCES "ai_provider_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ai_requests_assistant_message_id_fkey" FOREIGN KEY ("assistant_message_id") REFERENCES "ai_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ai_requests_assistant_message_id_key" ON "ai_requests"("assistant_message_id");
CREATE INDEX "ai_requests_provider_key_id_created_at_idx" ON "ai_requests"("provider_key_id", "created_at");

CREATE TABLE "ai_trial_reservations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(), "student_id" UUID NOT NULL, "request_id" UUID NOT NULL,
  "status" "AiTrialReservationStatus" NOT NULL DEFAULT 'RESERVED', "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3), CONSTRAINT "ai_trial_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_trial_reservations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ai_trial_reservations_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ai_trial_reservations_request_id_key" ON "ai_trial_reservations"("request_id");
CREATE INDEX "ai_trial_reservations_student_id_status_idx" ON "ai_trial_reservations"("student_id", "status");

COMMIT;
