import { db } from "@/lib/db";
import { addDays, dayToDate, localDay } from "@/lib/dates";

/** Minutes of study per local day needed for a streak day (SPECS.md §5.5). */
export const STREAK_DAY_MINUTES = 25;

type StreakRow = { currentStreak: number; lastStudyDate: Date | null } | null | undefined;

/**
 * The streak to display. The stored value only changes when someone studies, so a streak whose
 * last study day is before yesterday (in the owner's time zone) is already broken -> 0.
 */
export function effectiveStreak(streak: StreakRow, timeZone: string, now = new Date()): number {
  if (!streak?.lastStudyDate) return 0;
  const last = streak.lastStudyDate.toISOString().slice(0, 10);
  const today = localDay(now, timeZone);
  return last === today || last === addDays(today, -1) ? streak.currentStreak : 0;
}

/**
 * After a session ends: if the user's study minutes on that local day reach the threshold,
 * count the day once (+1 if yesterday counted, otherwise restart at 1).
 * Minutes are attributed to the day the session ended.
 */
export async function recordStudyDay(userId: string, endedAt: Date) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timeZone: true } });
  if (!user) return;

  const day = localDay(endedAt, user.timeZone);
  const recent = await db.studySession.findMany({
    where: { userId, endedAt: { gte: new Date(endedAt.getTime() - 48 * 3600_000) }, durationMinutes: { not: null } },
    select: { endedAt: true, durationMinutes: true },
  });
  const minutesThatDay = recent
    .filter((s) => s.endedAt && localDay(s.endedAt, user.timeZone) === day)
    .reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0);
  if (minutesThatDay < STREAK_DAY_MINUTES) return;

  const streak = await db.streak.findUnique({ where: { userId } });
  const last = streak?.lastStudyDate?.toISOString().slice(0, 10);
  if (last && last >= day) return; // already counted (or a later day already counted)

  const current = last === addDays(day, -1) ? (streak?.currentStreak ?? 0) + 1 : 1;
  await db.streak.upsert({
    where: { userId },
    update: { currentStreak: current, longestStreak: Math.max(current, streak?.longestStreak ?? 0), lastStudyDate: dayToDate(day) },
    create: { userId, currentStreak: current, longestStreak: current, lastStudyDate: dayToDate(day) },
  });
}
