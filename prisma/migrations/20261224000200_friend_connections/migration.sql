CREATE TYPE "FriendConnectionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
CREATE TABLE "friend_connections" (
  "id" UUID NOT NULL,
  "requester_id" UUID NOT NULL,
  "addressee_id" UUID NOT NULL,
  "status" "FriendConnectionStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "friend_connections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "friend_connections_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "friend_connections_addressee_id_fkey" FOREIGN KEY ("addressee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "friend_connections_requester_id_addressee_id_key" ON "friend_connections"("requester_id", "addressee_id");
CREATE INDEX "friend_connections_addressee_id_status_idx" ON "friend_connections"("addressee_id", "status");
CREATE INDEX "friend_connections_requester_id_status_idx" ON "friend_connections"("requester_id", "status");
