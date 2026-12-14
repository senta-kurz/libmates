import { db } from "@/lib/db";
import { minutesBetween } from "@/lib/dates";
import { recordStudyDay } from "@/lib/streaks";

/** No heartbeat for this long -> the session ends at its last heartbeat (SPECS.md §5.1). */
export const HEARTBEAT_TIMEOUT_MS = 5 * 60 * 1000;
/** How often the client sends a heartbeat while studying. */
export const HEARTBEAT_INTERVAL_MS = 60 * 1000;

type OpenSession = { id: string; userId: string; startedAt: Date };

/** End one session at `endedAt`, free the user's seat and update the streak. Sessions under 1 minute are discarded. */
export async function finishSession(session: OpenSession, endedAt: Date) {
  const duration = minutesBetween(session.startedAt, endedAt);
  await db.$transaction([
    duration < 1
      ? db.studySession.deleteMany({ where: { id: session.id, endedAt: null } })
      : db.studySession.updateMany({
          where: { id: session.id, endedAt: null },
          data: { endedAt, durationMinutes: duration },
        }),
    db.seat.updateMany({ where: { occupiedBy: session.userId }, data: { occupiedBy: null } }),
  ]);
  if (duration >= 1) await recordStudyDay(session.userId, endedAt);
}

/** Close every session whose client stopped sending heartbeats. Runs lazily on library requests (no cron needed). */
export async function endStaleSessions(now = new Date()) {
  const stale = await db.studySession.findMany({
    where: { endedAt: null, lastHeartbeatAt: { lt: new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS) } },
    select: { id: true, userId: true, startedAt: true, lastHeartbeatAt: true },
  });
  for (const s of stale) await finishSession(s, s.lastHeartbeatAt);
}

/** The user's live session with its seat, or null. */
export async function getOpenSession(userId: string) {
  return db.studySession.findFirst({
    where: { userId, endedAt: null },
    orderBy: { startedAt: "desc" },
    select: { id: true, userId: true, startedAt: true, seatId: true },
  });
}
