-- Reversible rollback for 20261221000200_arena_xp_streaks
DROP TABLE IF EXISTS "arena_daily_progress";
DROP TABLE IF EXISTS "arena_xp_awards";
DROP TABLE IF EXISTS "arena_student_states";
DROP TYPE IF EXISTS "ArenaXpEventType";
