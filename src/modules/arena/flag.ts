/**
 * On/off switch for Learning Arena features.
 * Defaults to false when unset so production stays safe until enabled.
 */
export function isArenaEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.ARENA_ENABLED ?? env.NEXT_PUBLIC_ARENA_ENABLED;
  return raw === "true" || raw === "1";
}
