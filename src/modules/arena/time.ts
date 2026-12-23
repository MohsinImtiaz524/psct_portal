import { ARENA_CONFIG } from "./config";

const KARACHI_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: ARENA_CONFIG.timezone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Returns `YYYY-MM-DD` in Pakistan time (`Asia/Karachi`). */
export function karachiDateKey(date: Date = new Date()): string {
  return KARACHI_FORMATTER.format(date);
}

/** Adds `days` to a `YYYY-MM-DD` date key and returns `YYYY-MM-DD`. */
export function addKarachiDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/** Returns ISO day of week for a `YYYY-MM-DD` key: 1 = Monday ... 7 = Sunday. */
export function karachiIsoWeekday(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Returns the Monday `YYYY-MM-DD` of the `Asia/Karachi` week containing `date`. */
export function karachiWeekStart(date: Date = new Date()): string {
  const key = karachiDateKey(date);
  const weekday = karachiIsoWeekday(key); // 1 (Mon) .. 7 (Sun)
  return addKarachiDays(key, -(weekday - ARENA_CONFIG.weekStartsOn));
}

/** Returns the Monday `YYYY-MM-DD` of the next `Asia/Karachi` week. */
export function nextKarachiWeekStart(date: Date = new Date()): string {
  return addKarachiDays(karachiWeekStart(date), 7);
}

/** Checks whether at least `hours` have elapsed between `from` and `to`. */
export function hasElapsedHours(from: Date, to: Date, hours: number): boolean {
  return to.getTime() - from.getTime() >= hours * 60 * 60 * 1000;
}
