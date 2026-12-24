ALTER TABLE "users"
  ADD COLUMN "terms_accepted_at" TIMESTAMPTZ(3),
  ADD COLUMN "privacy_accepted_at" TIMESTAMPTZ(3),
  ADD COLUMN "analytics_consent" BOOLEAN NOT NULL DEFAULT false;
